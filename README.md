# Hey Cow

A small [Expo](https://expo.dev) / React Native app for tracking cattle by ear tag: a color and a number, like **Y17** for Yellow 17 or **R9** for Red 9. Each cow gets a page of its own where you can attach photos and keep timestamped notes over time.

## Features

- **Herd list** — every cow at a glance, with its tag badge, photo/note counts, and date added.
- **Add a cow** — pick an ear-tag color from a swatch grid and enter a number; duplicate tags are rejected.
- **Photos** — attach pictures from the camera or photo library; stored locally so they survive app restarts.
- **Notes** — free-text notes on a cow, each stamped with the date and time it was added.

Data is stored on-device only (no backend, no accounts) — this is a demo app, not a production herd-management tool.

## Tech stack

- [Expo SDK 54](https://docs.expo.dev/versions/v54.0.0/) / React Native 0.81
- [Expo Router](https://docs.expo.dev/router/introduction/) for file-based navigation (`src/app`)
- [`expo-image-picker`](https://docs.expo.dev/versions/v54.0.0/sdk/imagepicker/) for camera/library access
- [`expo-file-system`](https://docs.expo.dev/versions/v54.0.0/sdk/filesystem/) to persist photos in the app's documents directory
- `@react-native-async-storage/async-storage` to persist cow/note data
- TypeScript throughout

> **Note:** the Expo SDK version is intentionally pinned to **54**, not the latest, to stay compatible with the currently published iOS build. Don't run `expo install --fix` against a newer SDK without a reason to move the published app forward too.

## Setup

Requires [Node.js](https://nodejs.org/) and npm.

```bash
npm install
```

### Supabase (sync and accounts)

Sign-in and sync run on [Supabase](https://supabase.com). The database tables, row-level security rules and the private `cow-photos` Storage bucket are defined in `supabase/migrations/`:

- `20261129000000_sync_schema.sql`: `cows`, `photos` and `notes` tables. Each row belongs to one user, and RLS lets a signed-in user read and change only their own rows. `updated_at` is stamped by the server so other devices never miss a change.
- `20261129000100_cow_photos_bucket.sql`: the private `cow-photos` bucket. Each user can only read or write files under their own `<user_id>/` folder.

Apply them with the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) (`supabase link --project-ref <ref>` then `supabase db push`), or paste each file, in order, into the dashboard's SQL editor.

Then copy `.env.example` to `.env` and fill in the project URL and anon key (Project Settings → API). Without them the app opens to a "Sync isn't set up" notice instead of crashing.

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
    index.tsx        Herd list
    new-cow.tsx       Add-cow form
    cow/[id].tsx      Cow detail: photos + notes
  components/       Reusable UI (tag badges, list rows, themed text/view)
  constants/        Tag color palette, theme tokens
  lib/              Cattle data store, photo persistence, formatting helpers
  types/            Shared TypeScript types
```

## Linting & type-checking

```bash
npm run lint
npx tsc --noEmit
```
