import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** False when the build has no Supabase keys. The root layout then shows a setup notice instead of crashing at launch. */
export const isSupabaseConfigured = !!supabaseUrl && !!supabaseAnonKey;

export const MISSING_CONFIG_MESSAGE =
  'Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env and fill in your Supabase project values, then restart with `npx expo start -c`.';

// Expo Router's web build renders once in Node (no `window`) before hydrating in the browser.
// AsyncStorage's web shim touches `window.localStorage` unconditionally, so it can't run there.
const isServer = typeof window === 'undefined';

const noopStorage: SupportedStorage = {
  getItem: async () => null,
  setItem: async () => {},
  removeItem: async () => {},
};

/** Null when the keys are missing. Code that only runs for a signed-in user can use `getSupabase()` instead. */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        storage: isServer ? noopStorage : AsyncStorage,
        autoRefreshToken: !isServer,
        persistSession: !isServer,
        detectSessionInUrl: false,
      },
    })
  : null;

/** The client, for code paths that can't be reached without a session (and so without keys). */
export function getSupabase(): SupabaseClient {
  if (!supabase) throw new Error(MISSING_CONFIG_MESSAGE);
  return supabase;
}

// Supabase's token auto-refresh timer must be paused while the app is backgrounded (not meaningful during SSR).
if (!isServer && supabase) {
  const client = supabase;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      client.auth.startAutoRefresh();
    } else {
      client.auth.stopAutoRefresh();
    }
  });
}
