import { randomUUID } from 'expo-crypto';

/** Client-generated UUIDs double as Postgres primary keys once synced. */
export function generateId(): string {
  return randomUUID();
}
