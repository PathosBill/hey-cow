import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OutboxMutation } from '@/lib/sync/types';

function storageKey(userId: string) {
  return `hey-cow/outbox/${userId}`;
}

/** Same-entity mutations coalesce onto one key so only the latest pending op for a row survives. */
function keyOf(mutation: OutboxMutation): string {
  const table = mutation.kind === 'photo.upload' ? 'photos' : mutation.table;
  return `${table}:${mutation.entityId}`;
}

export async function loadOutbox(userId: string): Promise<OutboxMutation[]> {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  if (!raw) return [];
  try {
    return JSON.parse(raw) as OutboxMutation[];
  } catch {
    return [];
  }
}

export async function saveOutbox(userId: string, mutations: OutboxMutation[]): Promise<void> {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(mutations));
}

export async function enqueue(userId: string, mutation: OutboxMutation): Promise<void> {
  await enqueueMany(userId, [mutation]);
}

/** Batch form of `enqueue` (one read + one write), preserving the given order and the same coalescing rules. */
export async function enqueueMany(userId: string, incoming: OutboxMutation[]): Promise<void> {
  const mutations = await loadOutbox(userId);
  for (const mutation of incoming) {
    const key = keyOf(mutation);
    const index = mutations.findIndex((existing) => keyOf(existing) === key);
    if (index >= 0) {
      mutations[index] = mutation;
    } else {
      mutations.push(mutation);
    }
  }
  await saveOutbox(userId, mutations);
}

/** Keys (`table:entityId`) with a pending, unflushed mutation — pull.ts skips these so local optimistic state wins. */
export async function pendingKeys(userId: string): Promise<Set<string>> {
  const mutations = await loadOutbox(userId);
  return new Set(mutations.map(keyOf));
}
