import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { generateId } from '@/lib/id';
import type { OutboxMutation } from '@/lib/sync/types';
import type { Cow, Note, Photo, TagColor } from '@/types/cattle';

/** Where every build before accounts/sync kept the whole herd, unscoped by user. */
export const LEGACY_STORAGE_KEY = 'hey-cow/cattle';
/** The legacy blob is moved here (not deleted) once migrated, so a bad migration can still be recovered by hand. */
const LEGACY_BACKUP_KEY = 'hey-cow/cattle-legacy-backup';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Shapes as written by pre-sync builds: no updatedAt/deletedAt/storagePath, and ids like `lx3k9a-4f8s2q1`. */
interface LegacyPhoto {
  id: string;
  uri: string;
  createdAt: number;
}
interface LegacyNote {
  id: string;
  text: string;
  createdAt: number;
  isCheckIn?: boolean;
  location?: { latitude: number; longitude: number } | null;
}
interface LegacyCow {
  id: string;
  tagColor: TagColor;
  tagNumber: string;
  createdAt: number;
  photos?: LegacyPhoto[];
  profilePhotoId?: string | null;
  notes?: LegacyNote[];
}

export interface PayloadBuilders {
  cow: (cow: Cow, userId: string) => Record<string, unknown>;
  note: (cowId: string, note: Note, userId: string) => Record<string, unknown>;
}

export interface LegacyMigrationResult {
  cattle: Cow[];
  mutations: OutboxMutation[];
}

/** Supabase primary keys are uuids; the old `Date.now()`+random ids would be rejected, so remap them. */
function toUuid(id: string): string {
  return UUID_RE.test(id) ? id : generateId();
}

/**
 * Resolves a legacy photo to a file that still exists, or null.
 * iOS can move the app container on update, which breaks the absolute file:// URIs older builds stored,
 * so fall back to the same filename under the current documents directory.
 * A photo whose file is gone must not be queued: push.ts treats a read failure as transient and would
 * retry it forever, stalling the rest of the outbox.
 */
function resolveLocalPhotoUri(uri: string): string | null {
  if (!uri) return null;
  if (Platform.OS === 'web') {
    // Object URLs (blob:) die with the page that created them; data: and http(s) URLs are still fetchable.
    return /^(data:|https?:)/.test(uri) ? uri : null;
  }
  try {
    if (new File(uri).exists) return uri;
    const fileName = uri.split('/').pop();
    if (fileName) {
      const relocated = new File(Paths.document, 'cattle-photos', fileName);
      if (relocated.exists) return relocated.uri;
    }
  } catch {
    // Malformed URI — treat as missing.
  }
  return null;
}

function migrateCow(legacy: LegacyCow, userId: string, payloads: PayloadBuilders): { cow: Cow; mutations: OutboxMutation[] } {
  const now = Date.now();
  const cowId = toUuid(legacy.id);
  const photoIdMap = new Map<string, string>();

  const photos: Photo[] = [];
  for (const photo of legacy.photos ?? []) {
    const uri = resolveLocalPhotoUri(photo.uri);
    if (!uri) continue;
    const id = toUuid(photo.id);
    photoIdMap.set(photo.id, id);
    photos.push({ id, uri, createdAt: photo.createdAt, storagePath: null, updatedAt: now, deletedAt: null });
  }

  const notes: Note[] = (legacy.notes ?? []).map((note) => ({
    id: toUuid(note.id),
    text: note.text,
    createdAt: note.createdAt,
    ...(note.isCheckIn ? { isCheckIn: true, location: note.location ?? null } : {}),
    updatedAt: now,
    deletedAt: null,
  }));

  const profilePhotoId = (legacy.profilePhotoId && photoIdMap.get(legacy.profilePhotoId)) ?? photos[0]?.id ?? null;

  const cow: Cow = {
    id: cowId,
    tagColor: legacy.tagColor,
    tagNumber: legacy.tagNumber,
    createdAt: legacy.createdAt,
    photos,
    profilePhotoId,
    notes,
    updatedAt: now,
    deletedAt: null,
  };

  // Same ordering a brand-new cow gets from the live store: the cow row first, then the rows that reference it.
  const mutations: OutboxMutation[] = [
    { id: generateId(), kind: 'upsert', table: 'cows', entityId: cow.id, payload: payloads.cow(cow, userId), enqueuedAt: now, attempts: 0 },
    ...notes.map<OutboxMutation>((note) => ({
      id: generateId(),
      kind: 'upsert',
      table: 'notes',
      entityId: note.id,
      payload: payloads.note(cow.id, note, userId),
      enqueuedAt: now,
      attempts: 0,
    })),
    ...photos.map<OutboxMutation>((photo) => ({
      id: generateId(),
      kind: 'photo.upload',
      entityId: photo.id,
      cowId: cow.id,
      localUri: photo.uri,
      createdAt: photo.createdAt,
      enqueuedAt: now,
      attempts: 0,
    })),
  ];

  return { cow, mutations };
}

/**
 * One-time move of the pre-accounts herd into the first account that signs in on this device.
 * Returns null when there is nothing to migrate. Call `finishLegacyMigration` only after the
 * migrated herd and its outbox entries are durably saved, so a crash mid-way just retries next launch
 * (with the same ids — see below).
 */
export async function readLegacyHerd(userId: string, payloads: PayloadBuilders): Promise<LegacyMigrationResult | null> {
  const raw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return null;

  let legacy: unknown;
  try {
    legacy = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(legacy) || legacy.length === 0) return null;

  const cattle: Cow[] = [];
  const mutations: OutboxMutation[] = [];
  for (const entry of legacy as LegacyCow[]) {
    if (!entry || typeof entry.id !== 'string' || typeof entry.tagNumber !== 'string') continue;
    const migrated = migrateCow(entry, userId, payloads);
    cattle.push(migrated.cow);
    mutations.push(...migrated.mutations);
  }

  // Keep an untouched copy of the original, then write the remapped (uuid) herd back under the legacy key.
  // If the migration is interrupted after this point, the rerun reuses these ids, so the caller's id-based
  // merge dedupes instead of adding a second copy of every cow.
  if (!(await AsyncStorage.getItem(LEGACY_BACKUP_KEY))) {
    await AsyncStorage.setItem(LEGACY_BACKUP_KEY, JSON.stringify({ migratedTo: userId, migratedAt: Date.now(), data: raw }));
  }
  await AsyncStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(cattle));

  return { cattle, mutations };
}

export async function finishLegacyMigration(): Promise<void> {
  await AsyncStorage.removeItem(LEGACY_STORAGE_KEY);
}
