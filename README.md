# Hey Cow

A small [Expo](https://expo.dev) / React Native app for tracking cattle by ear tag: a color and a number, like **Y17** for Yellow 17 or **R9** for Red 9. Each cow gets a page of its own where you can attach photos and keep timestamped notes over time.

## Features

- **Herd list** — every cow at a glance, with its tag badge, photo/note counts, and date added.
- **Add a cow** — pick an ear-tag color from a swatch grid and enter a number; duplicate tags are rejected.
- **Photos** — attach pictures from the camera or photo library; stored locally so they survive app restarts.
- **Notes** — free-text notes on a cow, each stamped with the date and time it was added.
- **Check-ins** — record a location-stamped check-in on a cow.
- **Accounts & sync** — sign up / sign in with email and password; your herd syncs to the cloud so it follows you across devices. Sign out from the **Sign out** button at the top right of the Herd screen.

Data lives in [Supabase](https://supabase.com) (Postgres + Storage), with an offline-first local copy on each device: changes save locally first and sync in the background when you're online.

## Tech stack

- [Expo SDK 54](https://docs.expo.dev/versions/v54.0.0/) / React Native 0.81
- [Expo Router](https://docs.expo.dev/router/introduction/) for file-based navigation (`src/app`)
- [`expo-image-picker`](https://docs.expo.dev/versions/v54.0.0/sdk/imagepicker/) for camera/library access
- [`expo-file-system`](https://docs.expo.dev/versions/v54.0.0/sdk/filesystem/) to persist photos in the app's documents directory
- [Supabase](https://supabase.com) (`@supabase/supabase-js`) for email/password auth, the Postgres database, and photo storage
- `@react-native-async-storage/async-storage` for the offline local copy, the pending-changes outbox, and the auth session
- `@react-native-community/netinfo` to sync when the device comes back online
- TypeScript throughout

> **Note:** the Expo SDK version is intentionally pinned to **54**, not the latest, to stay compatible with the currently published iOS build. Don't run `expo install --fix` against a newer SDK without a reason to move the published app forward too.

## Setup

Requires [Node.js](https://nodejs.org/) and npm.

```bash
npm install
```

The app needs a Supabase project and throws at startup without one. Copy `.env.example` to `.env` and fill in your project's URL and anon key (Supabase dashboard → Project Settings → API):

```bash
cp .env.example .env
# EXPO_PUBLIC_SUPABASE_URL=...
# EXPO_PUBLIC_SUPABASE_ANON_KEY=...
```

Restart with `npx expo start -c` after changing `.env`. The Supabase project needs `cows`, `notes` and `photos` tables and a private `cow-photos` Storage bucket; the schema isn't checked into this repo yet.

## Running the app

```bash
npx expo start
```

This prints a QR code and a menu of options. From there you can open the app in:

- **[Expo Go](https://expo.dev/go)** — scan the QR code with your phone (Expo Go must support SDK 54; the public Expo Go app tracks the latest SDK, so this may require a [development build](https://docs.expo.dev/develop/development-builds/introduction/) instead)
- **iOS Simulator** — `npm run ios` (macOS only)
- **Android emulator** — `npm run android`
- **Web browser** — `npm run web`

If your phone isn't on the same network as your computer, add `--tunnel`:

```bash
npx expo start --tunnel
```

## Project structure

```
src/
  app/              Screens (file-based routing via Expo Router)
    _layout.tsx       Root layout: auth gate between (auth) and (app)
    (auth)/           Sign-in and sign-up screens
    (app)/            Signed-in screens
      index.tsx         Herd list (with Sign out)
      new-cow.tsx       Add-cow form
      cow/[id].tsx      Cow detail: photos, notes, check-ins
  components/       Reusable UI (tag badges, list rows, themed text/view)
  constants/        Tag color palette, theme tokens
  lib/              Auth + cattle stores, Supabase client, photo persistence, helpers
    sync/             Offline-first sync engine (outbox, push, pull)
  types/            Shared TypeScript types
```

## Linting & type-checking

```bash
npm run lint
npx tsc --noEmit
```
