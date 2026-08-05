import type { Cow, Note } from '@/types/cattle';

const DAY_MS = 24 * 60 * 60 * 1000;

export function getLastCheckIn(cow: Cow): Note | null {
  let latest: Note | null = null;
  for (const note of cow.notes) {
    if (!note.isCheckIn) continue;
    if (!latest || note.createdAt > latest.createdAt) latest = note;
  }
  return latest;
}

/** Whole days elapsed since `timestamp`, floored (same-day check-in reads as 0). */
export function daysSince(timestamp: number, now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - timestamp) / DAY_MS));
}

export function getMostRecentNoteTimestamp(cow: Cow): number | null {
  let latest: number | null = null;
  for (const note of cow.notes) {
    if (latest === null || note.createdAt > latest) latest = note.createdAt;
  }
  return latest;
}
