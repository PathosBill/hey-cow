import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import * as outbox from '@/lib/sync/outbox';
import type { OutboxMutation } from '@/lib/sync/types';
import { getSupabase } from '@/lib/supabase';

const PHOTO_BUCKET = 'cow-photos';

export interface PushFailure {
  mutation: OutboxMutation;
  error: string;
}

export interface PushResult {
  flushedCount: number;
  failures: PushFailure[];
}

/** Postgres/Storage rejections that will never succeed on retry (constraint violations, 4xx). */
function isPermanentError(error: unknown): boolean {
  if (error && typeof error === 'object') {
    if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
      return /^\d{5}$/.test((error as { code: string }).code);
    }
    if ('status' in error && typeof (error as { status?: unknown }).status === 'number') {
      const status = (error as { status: number }).status;
      return status >= 400 && status < 500;
    }
  }
  return false;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

async function readLocalFileBytes(uri: string): Promise<Uint8Array | Blob> {
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    return response.blob();
  }
  return new File(uri).bytes();
}

async function applyMutation(mutation: OutboxMutation, userId: string): Promise<void> {
  switch (mutation.kind) {
    case 'upsert': {
      const { error } = await getSupabase().from(mutation.table).upsert(mutation.payload);
      if (error) throw error;
      return;
    }
    case 'delete': {
      const { error } = await getSupabase()
        .from(mutation.table)
        .update({ deleted_at: new Date(mutation.deletedAt).toISOString() })
        .eq('id', mutation.entityId);
      if (error) throw error;
      return;
    }
    case 'photo.upload': {
      const extension = mutation.localUri.split('.').pop()?.split('?')[0] || 'jpg';
      const storagePath = `${userId}/${mutation.cowId}/${mutation.entityId}.${extension}`;
      const body = await readLocalFileBytes(mutation.localUri);
      const contentType = `image/${extension === 'jpg' ? 'jpeg' : extension}`;
      const { error: uploadError } = await getSupabase().storage
        .from(PHOTO_BUCKET)
        .upload(storagePath, body, { contentType, upsert: true });
      if (uploadError) throw uploadError;

      const { error: rowError } = await getSupabase().from('photos').upsert({
        id: mutation.entityId,
        cow_id: mutation.cowId,
        user_id: userId,
        storage_path: storagePath,
        created_at: new Date(mutation.createdAt).toISOString(),
      });
      if (rowError) throw rowError;
      return;
    }
  }
}

/** Drains the outbox oldest-first. A transient (network) failure aborts the rest of the flush for a later retry;
 * a permanent rejection is recorded on that single mutation and the flush continues past it. */
export async function flushOutbox(userId: string): Promise<PushResult> {
  const mutations = await outbox.loadOutbox(userId);
  const remaining: OutboxMutation[] = [];
  const failures: PushFailure[] = [];
  let flushedCount = 0;

  for (let i = 0; i < mutations.length; i++) {
    const mutation = mutations[i];
    if (mutation.lastError) {
      remaining.push(mutation);
      continue;
    }
    try {
      await applyMutation(mutation, userId);
      flushedCount++;
    } catch (error) {
      const message = errorMessage(error);
      if (isPermanentError(error)) {
        const failed = { ...mutation, attempts: mutation.attempts + 1, lastError: message };
        remaining.push(failed);
        failures.push({ mutation: failed, error: message });
      } else {
        remaining.push({ ...mutation, attempts: mutation.attempts + 1 });
        remaining.push(...mutations.slice(i + 1));
        await outbox.saveOutbox(userId, remaining);
        return { flushedCount, failures };
      }
    }
  }

  await outbox.saveOutbox(userId, remaining);
  return { flushedCount, failures };
}
