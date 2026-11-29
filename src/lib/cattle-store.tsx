import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/lib/auth-store';
import { generateId } from '@/lib/id';
import { finishLegacyMigration, readLegacyHerd } from '@/lib/legacy-migration';
import { deletePhotoFile } from '@/lib/photo-storage';
import * as outbox from '@/lib/sync/outbox';
import { requestSync, SyncEngineProvider } from '@/lib/sync/engine';
import type { OutboxMutation } from '@/lib/sync/types';
import type { Cow, GeoPoint, Note, Photo, TagColor } from '@/types/cattle';

function storageKey(userId: string) {
  return `hey-cow/cattle/${userId}`;
}

interface CattleContextValue {
  cattle: Cow[];
  isLoaded: boolean;
  addCow: (tagColor: TagColor, tagNumber: string) => Cow;
  removeCow: (cowId: string) => void;
  addPhoto: (cowId: string, uri: string) => void;
  removePhoto: (cowId: string, photoId: string) => void;
  setProfilePhoto: (cowId: string, photoId: string | null) => void;
  addNote: (cowId: string, text: string) => void;
  addCheckIn: (cowId: string, location: GeoPoint | null) => void;
  updateNoteTimestamp: (cowId: string, noteId: string, createdAt: number) => void;
  removeNote: (cowId: string, noteId: string) => void;
}

const CattleContext = createContext<CattleContextValue | null>(null);

function cowPayload(cow: Cow, userId: string) {
  return {
    id: cow.id,
    user_id: userId,
    tag_color: cow.tagColor,
    tag_number: cow.tagNumber,
    profile_photo_id: cow.profilePhotoId,
    created_at: new Date(cow.createdAt).toISOString(),
    updated_at: new Date(cow.updatedAt).toISOString(),
    deleted_at: cow.deletedAt ? new Date(cow.deletedAt).toISOString() : null,
  };
}

function notePayload(cowId: string, note: Note, userId: string) {
  return {
    id: note.id,
    cow_id: cowId,
    user_id: userId,
    text: note.text,
    is_check_in: note.isCheckIn ?? false,
    latitude: note.location?.latitude ?? null,
    longitude: note.location?.longitude ?? null,
    created_at: new Date(note.createdAt).toISOString(),
    updated_at: new Date(note.updatedAt).toISOString(),
    deleted_at: note.deletedAt ? new Date(note.deletedAt).toISOString() : null,
  };
}

async function loadHerd(userId: string): Promise<Cow[]> {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  let cattle: Cow[] = [];
  try {
    cattle = raw ? (JSON.parse(raw) as Cow[]) : [];
  } catch {
    // Corrupt blob: fall through with an empty herd rather than crash.
  }

  // Pre-accounts builds kept the herd under one unscoped key. Hand it to the first account that signs in here,
  // and queue every row for upload so it reaches the server like any other local change.
  try {
    const legacy = await readLegacyHerd(userId, { cow: cowPayload, note: notePayload });
    if (legacy) {
      const existingIds = new Set(cattle.map((c) => c.id));
      const merged = [...cattle, ...legacy.cattle.filter((c) => !existingIds.has(c.id))];
      // Save herd + outbox before retiring the legacy key, so an interrupted migration just reruns next launch.
      await AsyncStorage.setItem(storageKey(userId), JSON.stringify(merged));
      await outbox.enqueueMany(userId, legacy.mutations);
      await finishLegacyMigration();
      cattle = merged;
    }
  } catch {
    // Leave the legacy key in place and retry on next launch; don't let it take down the account's own herd.
  }
  return cattle;
}

export function CattleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [cattle, setCattle] = useState<Cow[]>([]);
  // Which user's herd `cattle` currently holds. Tracked as an id rather than a boolean so that on the render where
  // userId changes we don't persist the previous herd under the new user's key, or start a sync against it.
  const [loadedUserId, setLoadedUserId] = useState<string | null | undefined>(undefined);
  const isLoaded = loadedUserId === userId;
  const cattleRef = useRef<Cow[]>(cattle);
  cattleRef.current = cattle;
  const getCattle = useCallback(() => cattleRef.current, []);

  useEffect(() => {
    let cancelled = false;
    if (!userId) {
      setCattle([]);
      setLoadedUserId(null);
      return;
    }
    loadHerd(userId)
      .catch(() => [] as Cow[])
      .then((loaded) => {
        if (cancelled) return;
        setCattle(loaded);
        setLoadedUserId(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!isLoaded || !userId) return;
    AsyncStorage.setItem(storageKey(userId), JSON.stringify(cattle)).catch(() => {});
  }, [cattle, isLoaded, userId]);

  const value = useMemo<CattleContextValue>(() => {
    function enqueue(mutation: OutboxMutation) {
      if (!userId) return;
      outbox
        .enqueue(userId, mutation)
        .then(requestSync)
        .catch(() => {});
    }
    function enqueueCowUpsert(cow: Cow) {
      if (!userId) return;
      enqueue({ id: generateId(), kind: 'upsert', table: 'cows', entityId: cow.id, payload: cowPayload(cow, userId), enqueuedAt: Date.now(), attempts: 0 });
    }
    function enqueueNoteUpsert(cowId: string, note: Note) {
      if (!userId) return;
      enqueue({ id: generateId(), kind: 'upsert', table: 'notes', entityId: note.id, payload: notePayload(cowId, note, userId), enqueuedAt: Date.now(), attempts: 0 });
    }
    function enqueueDelete(table: 'cows' | 'photos' | 'notes', entityId: string, deletedAt: number) {
      enqueue({ id: generateId(), kind: 'delete', table, entityId, deletedAt, enqueuedAt: Date.now(), attempts: 0 });
    }

    return {
      cattle: cattle
        .filter((c) => !c.deletedAt)
        .map((c) => ({ ...c, photos: c.photos.filter((p) => !p.deletedAt), notes: c.notes.filter((n) => !n.deletedAt) })),
      isLoaded,
      addCow(tagColor, tagNumber) {
        const now = Date.now();
        const cow: Cow = {
          id: generateId(),
          tagColor,
          tagNumber,
          createdAt: now,
          photos: [],
          profilePhotoId: null,
          notes: [],
          updatedAt: now,
          deletedAt: null,
        };
        setCattle((prev) => [cow, ...prev]);
        enqueueCowUpsert(cow);
        return cow;
      },
      removeCow(cowId) {
        const cow = cattle.find((c) => c.id === cowId);
        const now = Date.now();
        setCattle((prev) => prev.map((c) => (c.id === cowId ? { ...c, deletedAt: now, updatedAt: now } : c)));
        // Only free local files already durable in Storage; a not-yet-uploaded file is still needed by its pending photo.upload mutation.
        cow?.photos.forEach((photo) => {
          if (photo.storagePath) deletePhotoFile(photo.uri);
        });
        enqueueDelete('cows', cowId, now);
      },
      addPhoto(cowId, uri) {
        const cow = cattle.find((c) => c.id === cowId);
        if (!cow) return;
        const now = Date.now();
        const photo: Photo = { id: generateId(), uri, createdAt: now, storagePath: null, updatedAt: now, deletedAt: null };
        const profilePhotoId = cow.profilePhotoId ?? photo.id;
        setCattle((prev) =>
          prev.map((c) =>
            c.id !== cowId
              ? c
              : { ...c, photos: [photo, ...c.photos], profilePhotoId, updatedAt: profilePhotoId !== c.profilePhotoId ? now : c.updatedAt },
          ),
        );
        enqueue({ id: generateId(), kind: 'photo.upload', entityId: photo.id, cowId, localUri: uri, createdAt: now, enqueuedAt: now, attempts: 0 });
        if (profilePhotoId !== cow.profilePhotoId) {
          enqueueCowUpsert({ ...cow, profilePhotoId, updatedAt: now });
        }
      },
      removePhoto(cowId, photoId) {
        const cow = cattle.find((c) => c.id === cowId);
        const photo = cow?.photos.find((p) => p.id === photoId);
        const now = Date.now();
        const profilePhotoIdCleared = cow?.profilePhotoId === photoId;
        setCattle((prev) =>
          prev.map((c) => {
            if (c.id !== cowId) return c;
            const profilePhotoId = c.profilePhotoId === photoId ? null : c.profilePhotoId;
            return {
              ...c,
              photos: c.photos.map((p) => (p.id === photoId ? { ...p, deletedAt: now, updatedAt: now } : p)),
              profilePhotoId,
              updatedAt: profilePhotoId !== c.profilePhotoId ? now : c.updatedAt,
            };
          }),
        );
        if (photo?.storagePath) deletePhotoFile(photo.uri);
        enqueueDelete('photos', photoId, now);
        if (cow && profilePhotoIdCleared) {
          enqueueCowUpsert({ ...cow, profilePhotoId: null, updatedAt: now });
        }
      },
      setProfilePhoto(cowId, photoId) {
        const cow = cattle.find((c) => c.id === cowId);
        if (!cow) return;
        const now = Date.now();
        setCattle((prev) => prev.map((c) => (c.id === cowId ? { ...c, profilePhotoId: photoId, updatedAt: now } : c)));
        enqueueCowUpsert({ ...cow, profilePhotoId: photoId, updatedAt: now });
      },
      addNote(cowId, text) {
        const now = Date.now();
        const note: Note = { id: generateId(), text, createdAt: now, updatedAt: now, deletedAt: null };
        setCattle((prev) => prev.map((c) => (c.id === cowId ? { ...c, notes: [note, ...c.notes] } : c)));
        enqueueNoteUpsert(cowId, note);
      },
      addCheckIn(cowId, location) {
        const now = Date.now();
        const note: Note = { id: generateId(), text: 'Checked in', createdAt: now, isCheckIn: true, location, updatedAt: now, deletedAt: null };
        setCattle((prev) => prev.map((c) => (c.id === cowId ? { ...c, notes: [note, ...c.notes] } : c)));
        enqueueNoteUpsert(cowId, note);
      },
      updateNoteTimestamp(cowId, noteId, createdAt) {
        const now = Date.now();
        let updatedNote: Note | undefined;
        setCattle((prev) =>
          prev.map((c) => {
            if (c.id !== cowId) return c;
            const notes = c.notes.map((n) => {
              if (n.id !== noteId) return n;
              updatedNote = { ...n, createdAt, updatedAt: now };
              return updatedNote;
            });
            return { ...c, notes };
          }),
        );
        if (updatedNote) enqueueNoteUpsert(cowId, updatedNote);
      },
      removeNote(cowId, noteId) {
        const now = Date.now();
        setCattle((prev) =>
          prev.map((c) =>
            c.id === cowId ? { ...c, notes: c.notes.map((n) => (n.id === noteId ? { ...n, deletedAt: now, updatedAt: now } : n)) } : c,
          ),
        );
        enqueueDelete('notes', noteId, now);
      },
    };
  }, [cattle, isLoaded, userId]);

  return (
    <CattleContext.Provider value={value}>
      <SyncEngineProvider userId={isLoaded ? userId : null} getCattle={getCattle} applyRemoteSnapshot={setCattle}>
        {children}
      </SyncEngineProvider>
    </CattleContext.Provider>
  );
}

export function useCattle() {
  const context = useContext(CattleContext);
  if (!context) throw new Error('useCattle must be used within a CattleProvider');
  return context;
}
