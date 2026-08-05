import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { generateId } from '@/lib/id';
import { deletePhotoFile } from '@/lib/photo-storage';
import type { Cow, TagColor } from '@/types/cattle';

const STORAGE_KEY = 'hey-cow/cattle';

interface CattleContextValue {
  cattle: Cow[];
  isLoaded: boolean;
  addCow: (tagColor: TagColor, tagNumber: string) => Cow;
  removeCow: (cowId: string) => void;
  addPhoto: (cowId: string, uri: string) => void;
  removePhoto: (cowId: string, photoId: string) => void;
  addNote: (cowId: string, text: string) => void;
  removeNote: (cowId: string, noteId: string) => void;
}

const CattleContext = createContext<CattleContextValue | null>(null);

export function CattleProvider({ children }: { children: ReactNode }) {
  const [cattle, setCattle] = useState<Cow[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setCattle(JSON.parse(raw) as Cow[]);
      })
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cattle)).catch(() => {});
  }, [cattle, isLoaded]);

  const value = useMemo<CattleContextValue>(
    () => ({
      cattle,
      isLoaded,
      addCow(tagColor, tagNumber) {
        const cow: Cow = {
          id: generateId(),
          tagColor,
          tagNumber,
          createdAt: Date.now(),
          photos: [],
          notes: [],
        };
        setCattle((prev) => [cow, ...prev]);
        return cow;
      },
      removeCow(cowId) {
        setCattle((prev) => {
          const cow = prev.find((c) => c.id === cowId);
          cow?.photos.forEach((photo) => deletePhotoFile(photo.uri));
          return prev.filter((c) => c.id !== cowId);
        });
      },
      addPhoto(cowId, uri) {
        setCattle((prev) =>
          prev.map((c) =>
            c.id === cowId
              ? { ...c, photos: [{ id: generateId(), uri, createdAt: Date.now() }, ...c.photos] }
              : c,
          ),
        );
      },
      removePhoto(cowId, photoId) {
        setCattle((prev) =>
          prev.map((c) => {
            if (c.id !== cowId) return c;
            const photo = c.photos.find((p) => p.id === photoId);
            if (photo) deletePhotoFile(photo.uri);
            return { ...c, photos: c.photos.filter((p) => p.id !== photoId) };
          }),
        );
      },
      addNote(cowId, text) {
        setCattle((prev) =>
          prev.map((c) =>
            c.id === cowId
              ? { ...c, notes: [{ id: generateId(), text, createdAt: Date.now() }, ...c.notes] }
              : c,
          ),
        );
      },
      removeNote(cowId, noteId) {
        setCattle((prev) =>
          prev.map((c) => (c.id === cowId ? { ...c, notes: c.notes.filter((n) => n.id !== noteId) } : c)),
        );
      },
    }),
    [cattle, isLoaded],
  );

  return <CattleContext.Provider value={value}>{children}</CattleContext.Provider>;
}

export function useCattle() {
  const context = useContext(CattleContext);
  if (!context) throw new Error('useCattle must be used within a CattleProvider');
  return context;
}
