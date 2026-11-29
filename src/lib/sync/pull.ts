import AsyncStorage from '@react-native-async-storage/async-storage';

import * as outbox from '@/lib/sync/outbox';
import type { CowRow, NoteRow, PhotoRow } from '@/lib/sync/types';
import { getSupabase } from '@/lib/supabase';
import type { Cow, Note, Photo, TagColor } from '@/types/cattle';

const PHOTO_BUCKET = 'cow-photos';
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 365 * 10; // 10 years — private bucket, long-lived cached link

function metaKey(userId: string) {
  return `hey-cow/sync-meta/${userId}`;
}

async function getLastPulledAt(userId: string): Promise<number> {
  const raw = await AsyncStorage.getItem(metaKey(userId));
  return raw ? Number(raw) : 0;
}

async function setLastPulledAt(userId: string, ms: number): Promise<void> {
  await AsyncStorage.setItem(metaKey(userId), String(ms));
}

function ms(iso: string | null): number | null {
  return iso ? new Date(iso).getTime() : null;
}

function maxUpdatedAt(rows: { updated_at: string }[], fallback: number): number {
  return rows.reduce((max, row) => Math.max(max, new Date(row.updated_at).getTime()), fallback);
}

/** Pulls rows changed since the last pull and merges them into `currentCattle` using last-write-wins.
 * Rows with a pending, unflushed outbox mutation are skipped — local optimistic state wins until it flushes. */
export async function pullChanges(userId: string, currentCattle: Cow[]): Promise<Cow[]> {
  const since = await getLastPulledAt(userId);
  const sinceIso = new Date(since).toISOString();
  const pending = await outbox.pendingKeys(userId);

  const [cowsRes, photosRes, notesRes] = await Promise.all([
    getSupabase().from('cows').select('*').gt('updated_at', sinceIso).returns<CowRow[]>(),
    getSupabase().from('photos').select('*').gt('updated_at', sinceIso).returns<PhotoRow[]>(),
    getSupabase().from('notes').select('*').gt('updated_at', sinceIso).returns<NoteRow[]>(),
  ]);
  if (cowsRes.error) throw cowsRes.error;
  if (photosRes.error) throw photosRes.error;
  if (notesRes.error) throw notesRes.error;

  const cowRows = cowsRes.data ?? [];
  const photoRows = photosRes.data ?? [];
  const noteRows = notesRes.data ?? [];

  const working = new Map(currentCattle.map((cow) => [cow.id, { ...cow, photos: [...cow.photos], notes: [...cow.notes] }]));

  for (const row of cowRows) {
    if (pending.has(`cows:${row.id}`)) continue;
    const existing = working.get(row.id);
    const updatedAt = new Date(row.updated_at).getTime();
    if (!existing) {
      working.set(row.id, {
        id: row.id,
        tagColor: row.tag_color as TagColor,
        tagNumber: row.tag_number,
        createdAt: new Date(row.created_at).getTime(),
        photos: [],
        notes: [],
        profilePhotoId: row.profile_photo_id,
        updatedAt,
        deletedAt: ms(row.deleted_at),
      });
    } else if (updatedAt > existing.updatedAt) {
      working.set(row.id, {
        ...existing,
        tagColor: row.tag_color as TagColor,
        tagNumber: row.tag_number,
        profilePhotoId: row.profile_photo_id,
        updatedAt,
        deletedAt: ms(row.deleted_at),
      });
    }
  }

  const newPhotos: { cowId: string; photo: Photo }[] = [];
  for (const row of photoRows) {
    if (pending.has(`photos:${row.id}`)) continue;
    const cow = working.get(row.cow_id);
    if (!cow) continue;
    const updatedAt = new Date(row.updated_at).getTime();
    const existingIndex = cow.photos.findIndex((p) => p.id === row.id);
    if (existingIndex === -1) {
      const photo: Photo = {
        id: row.id,
        uri: '',
        createdAt: new Date(row.created_at).getTime(),
        storagePath: row.storage_path,
        updatedAt,
        deletedAt: ms(row.deleted_at),
      };
      cow.photos = [...cow.photos, photo];
      if (!photo.deletedAt) newPhotos.push({ cowId: cow.id, photo });
    } else if (updatedAt > cow.photos[existingIndex].updatedAt) {
      cow.photos = cow.photos.map((p, i) => (i === existingIndex ? { ...p, storagePath: row.storage_path, updatedAt, deletedAt: ms(row.deleted_at) } : p));
    }
  }

  // Resolve a rendering URI for photos newly seen on this device — reuses expo-image's own disk cache from then on.
  await Promise.all(
    newPhotos.map(async ({ cowId, photo }) => {
      const { data } = await getSupabase().storage.from(PHOTO_BUCKET).createSignedUrl(photo.storagePath!, SIGNED_URL_TTL_SECONDS);
      if (!data?.signedUrl) return;
      const cow = working.get(cowId);
      if (!cow) return;
      cow.photos = cow.photos.map((p) => (p.id === photo.id ? { ...p, uri: data.signedUrl } : p));
    }),
  );

  for (const row of noteRows) {
    if (pending.has(`notes:${row.id}`)) continue;
    const cow = working.get(row.cow_id);
    if (!cow) continue;
    const updatedAt = new Date(row.updated_at).getTime();
    const existingIndex = cow.notes.findIndex((n) => n.id === row.id);
    const note: Note = {
      id: row.id,
      text: row.text,
      createdAt: new Date(row.created_at).getTime(),
      isCheckIn: row.is_check_in,
      location: row.latitude != null && row.longitude != null ? { latitude: row.latitude, longitude: row.longitude } : null,
      updatedAt,
      deletedAt: ms(row.deleted_at),
    };
    if (existingIndex === -1) {
      cow.notes = [...cow.notes, note];
    } else if (updatedAt > cow.notes[existingIndex].updatedAt) {
      cow.notes = cow.notes.map((n, i) => (i === existingIndex ? note : n));
    }
  }

  const watermark = Math.max(maxUpdatedAt(cowRows, since), maxUpdatedAt(photoRows, since), maxUpdatedAt(noteRows, since));
  if (watermark > since) await setLastPulledAt(userId, watermark);

  return Array.from(working.values());
}
