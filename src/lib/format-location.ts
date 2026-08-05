import type { GeoPoint } from '@/types/cattle';

export function formatLocation({ latitude, longitude }: GeoPoint): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}
