interface OutboxMutationBase {
  /** Outbox entry id — distinct from the entity id it targets. */
  id: string;
  enqueuedAt: number;
  attempts: number;
  lastError?: string;
}

export interface UpsertMutation extends OutboxMutationBase {
  kind: 'upsert';
  table: 'cows' | 'notes';
  entityId: string;
  payload: Record<string, unknown>;
}

export interface DeleteMutation extends OutboxMutationBase {
  kind: 'delete';
  table: 'cows' | 'photos' | 'notes';
  entityId: string;
  deletedAt: number;
}

export interface PhotoUploadMutation extends OutboxMutationBase {
  kind: 'photo.upload';
  entityId: string;
  cowId: string;
  localUri: string;
  createdAt: number;
}

export type OutboxMutation = UpsertMutation | DeleteMutation | PhotoUploadMutation;

export type SyncStatus =
  | { state: 'idle' }
  | { state: 'syncing' }
  | { state: 'offline' }
  | { state: 'error'; count: number; message: string };

export interface CowRow {
  id: string;
  user_id: string;
  tag_color: string;
  tag_number: string;
  profile_photo_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PhotoRow {
  id: string;
  cow_id: string;
  user_id: string;
  storage_path: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface NoteRow {
  id: string;
  cow_id: string;
  user_id: string;
  text: string;
  is_check_in: boolean;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
