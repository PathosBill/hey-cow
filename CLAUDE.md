# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

Hey Cow — an Expo / React Native app for tracking cattle by ear tag (e.g. **Y17** = Yellow 17). Each cow has its own page with photos, timestamped notes, and location-stamped check-ins. Users sign in with email/password via **Supabase**, and each user's herd syncs to Supabase (Postgres tables `cows`/`notes`/`photos`, private Storage bucket `cow-photos`). The app is offline-first: every change lands in local state + AsyncStorage first and is pushed in the background.

## Commands

```bash
npm install              # install deps
cp .env.example .env     # then fill in EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY
npx expo start           # start the dev server (also: npm start); use -c after editing .env
npx expo start --tunnel  # dev server reachable off the local network
npm run ios              # start + open iOS Simulator (macOS only)
npm run android           # start + open Android emulator
npm run web               # start + open in browser
npm run lint              # expo lint
npx tsc --noEmit          # type-check
```

There is no test suite configured in this repo. `src/lib/supabase.ts` throws at import time if the two `EXPO_PUBLIC_SUPABASE_*` env vars are missing, so the app won't boot without a `.env`. The Supabase schema, RLS policies and bucket setup are not checked into the repo.

## SDK version is pinned — read this before touching dependencies

The Expo SDK is intentionally pinned to **54** (see `package.json`), not the latest, to stay compatible with the currently published iOS build. Do not run `expo install --fix` or bump `expo`/`react-native`/related packages to a newer SDK without an explicit reason to move the published app forward too. Consult the versioned docs at https://docs.expo.dev/versions/v54.0.0/ rather than the latest docs — APIs (especially `expo-file-system`, which uses the newer `Directory`/`File` class-based API in SDK 54+) differ from older/newer versions.

## Architecture

- **Routing**: `src/app` uses Expo Router (file-based, typed routes enabled). `_layout.tsx` mounts `AuthProvider` and uses `Stack.Protected` to show either the `(auth)` group (`sign-in.tsx`, `sign-up.tsx`) or the `(app)` group depending on whether there is a session — sign-in/sign-out never navigate explicitly, the guard swaps groups. `(app)/_layout.tsx` mounts `CattleProvider` and `SyncErrorBanner`. Screens in `(app)`: `index.tsx` (herd list; its header has the **Sign out** button), `new-cow.tsx` (modal add-cow form), `cow/[id].tsx` (cow detail — photos + notes, the largest screen in the app).
- **Auth**: `src/lib/auth-store.tsx` exposes `useAuth()` (`session`, `user`, `signUp`, `signIn`, `signOut`) over the Supabase client in `src/lib/supabase.ts`, which persists the session in AsyncStorage (no-op storage during web SSR).
- **State**: `src/lib/cattle-store.tsx` is the single source of truth for the signed-in user's herd — a `CattleProvider` holding all cows in React state, exposing a `useCattle()` hook with CRUD actions (`addCow`, `addPhoto`, `addNote`, `addCheckIn`, `updateNoteTimestamp`, etc.). Every mutation updates local state, is persisted as one JSON blob to AsyncStorage under `hey-cow/cattle/<userId>`, and enqueues an outbox mutation for sync. Rows are soft-deleted via `deletedAt`.
- **Sync** (`src/lib/sync/`): `outbox.ts` stores pending mutations per user (`hey-cow/outbox/<userId>`, coalesced per row); `push.ts` flushes them to Supabase (including photo uploads to the `cow-photos` bucket); `pull.ts` fetches rows changed since the last pull (`hey-cow/sync-meta/<userId>`) and merges last-write-wins, skipping rows with pending local changes; `engine.tsx` (`SyncEngineProvider`, `useSyncStatus`, `requestSync`) runs push-then-pull on mount, on foreground, on reconnect and every 2 minutes. Because everything is keyed by user id, signing out leaves unsynced changes on the device and they push on that user's next sign-in. Note: data saved under the old pre-accounts key `hey-cow/cattle` is not migrated.
- **Data model** (`src/types/cattle.ts`): a `Cow` has `photos: Photo[]`, `notes: Note[]`, and a `profilePhotoId`. `Note` doubles as a check-in record via the `isCheckIn` + `location` fields rather than a separate entity — check-ins are just notes with `isCheckIn: true` and text `'Checked in'`. `Photo.storagePath` is null until the photo has been uploaded.
- **Photos**: `src/lib/photo-storage.ts` copies picker results out of the OS's transient cache into the app's persistent documents directory (`cattle-photos/`) using `expo-file-system`'s `Directory`/`File` API, since cache locations aren't guaranteed to survive restarts. On web, `expo-file-system` has no native backing, so the picked URI is used as-is (no copy).
- **Platform-specific files**: `.web.tsx`/`.web.ts` suffixes (`date-time-input.web.tsx`, `use-color-scheme.web.ts`) override the default implementation on web via Metro's platform extension resolution — check both files when changing that behavior.
- **Check-ins/geo**: `src/lib/geo.ts` wraps `expo-location` permission + fetch; `src/lib/check-in.ts` derives read-model helpers (`getLastCheckIn`, `daysSince`, `getMostRecentNoteTimestamp`) from a cow's notes array rather than storing them separately.
- **Sorting**: herd-list ordering logic lives in `src/lib/sort-cattle.ts`, driven by the `sort-menu.tsx` component.
- **Theming**: `src/constants/theme.ts` + `src/hooks/use-theme.ts` / `use-color-scheme(.web).ts` drive light/dark styling; `themed-text.tsx`/`themed-view.tsx` are the base styled primitives most components build on.
- **Path aliases**: `@/*` → `src/*`, `@/assets/*` → `assets/*` (see `tsconfig.json`).
