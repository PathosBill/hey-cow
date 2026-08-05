import * as Location from 'expo-location';

import type { GeoPoint } from '@/types/cattle';

const TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timed out')), timeoutMs)),
  ]);
}

/**
 * Best-effort current position. Returns null on denied/ignored permission, a slow
 * fix, or any failure — never throws, and never hangs a caller's loading state.
 */
export async function getCurrentLocation(): Promise<GeoPoint | null> {
  try {
    const { status } = await withTimeout(Location.requestForegroundPermissionsAsync(), TIMEOUT_MS);
    if (status !== 'granted') return null;
    const position = await withTimeout(Location.getCurrentPositionAsync({}), TIMEOUT_MS);
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch {
    return null;
  }
}
