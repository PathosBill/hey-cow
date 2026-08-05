import { tagColorConfig } from '@/constants/tag-colors';
import { daysSince, getLastCheckIn, getMostRecentNoteTimestamp } from '@/lib/check-in';
import type { Cow } from '@/types/cattle';

export type SortOption = 'name-asc' | 'name-desc' | 'days-since-checkin' | 'recent-note';

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'name-asc', label: 'Name (A → Z)' },
  { value: 'name-desc', label: 'Name (Z → A)' },
  { value: 'days-since-checkin', label: 'Days since check-in' },
  { value: 'recent-note', label: 'Most recent note' },
];

/** Compares by tag color letter, then numerically by tag number, so R2 sorts before R10. */
function compareTagAscending(a: Cow, b: Cow): number {
  const letterA = tagColorConfig(a.tagColor).letter;
  const letterB = tagColorConfig(b.tagColor).letter;
  if (letterA !== letterB) return letterA.localeCompare(letterB);
  return Number(a.tagNumber) - Number(b.tagNumber);
}

export function sortCattle(cattle: Cow[], sort: SortOption): Cow[] {
  const sorted = [...cattle];
  switch (sort) {
    case 'name-asc':
      return sorted.sort(compareTagAscending);
    case 'name-desc':
      return sorted.sort((a, b) => compareTagAscending(b, a));
    case 'days-since-checkin':
      // Cows that have never checked in need attention most, so they sort first.
      return sorted.sort((a, b) => {
        const lastA = getLastCheckIn(a);
        const lastB = getLastCheckIn(b);
        const daysA = lastA ? daysSince(lastA.createdAt) : Number.POSITIVE_INFINITY;
        const daysB = lastB ? daysSince(lastB.createdAt) : Number.POSITIVE_INFINITY;
        return daysB - daysA;
      });
    case 'recent-note':
      return sorted.sort((a, b) => {
        const noteA = getMostRecentNoteTimestamp(a) ?? Number.NEGATIVE_INFINITY;
        const noteB = getMostRecentNoteTimestamp(b) ?? Number.NEGATIVE_INFINITY;
        return noteB - noteA;
      });
    default:
      return sorted;
  }
}
