-- Hey Cow sync schema: cows, photos and notes, each owned by one signed-in user.
--
-- Shape follows src/lib/sync/types.ts (CowRow / PhotoRow / NoteRow). Ids are client-generated UUIDs
-- (src/lib/id.ts), so rows can be created offline and upserted later. Deletes are soft: the app sets
-- deleted_at and never removes rows, so other devices can pull the deletion.

-- updated_at is always stamped by the server. The pull side (src/lib/sync/pull.ts) fetches rows with
-- updated_at greater than its last watermark, so a client clock that runs behind, or a mutation that
-- doesn't send updated_at at all (soft deletes, photo rows), would otherwise be missed by other devices.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- cows
-- ---------------------------------------------------------------------------
create table public.cows (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tag_color text not null,
  tag_number text not null,
  -- No foreign key on purpose: the cow row can sync before (or without) the photo row it points at.
  profile_photo_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- One live cow per tag per user. A deleted cow frees its tag for reuse. A clash from another device
-- surfaces in the app's sync error banner.
create unique index cows_user_tag_unique
  on public.cows (user_id, tag_color, tag_number)
  where deleted_at is null;

create index cows_user_updated_at_idx on public.cows (user_id, updated_at);

create trigger cows_set_updated_at
  before insert or update on public.cows
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- photos
-- ---------------------------------------------------------------------------
create table public.photos (
  id uuid primary key,
  cow_id uuid not null references public.cows (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Object path in the cow-photos bucket: <user_id>/<cow_id>/<photo_id>.<ext>
  storage_path text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index photos_user_updated_at_idx on public.photos (user_id, updated_at);
create index photos_cow_id_idx on public.photos (cow_id);

create trigger photos_set_updated_at
  before insert or update on public.photos
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- notes (check-ins are notes with is_check_in = true and an optional location)
-- ---------------------------------------------------------------------------
create table public.notes (
  id uuid primary key,
  cow_id uuid not null references public.cows (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null,
  is_check_in boolean not null default false,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint notes_location_pair check ((latitude is null) = (longitude is null)),
  constraint notes_latitude_range check (latitude is null or latitude between -90 and 90),
  constraint notes_longitude_range check (longitude is null or longitude between -180 and 180)
);

create index notes_user_updated_at_idx on public.notes (user_id, updated_at);
create index notes_cow_id_idx on public.notes (cow_id);

create trigger notes_set_updated_at
  before insert or update on public.notes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security: each user sees and changes only their own rows.
-- `(select auth.uid())` is evaluated once per statement rather than once per row.
-- ---------------------------------------------------------------------------
alter table public.cows enable row level security;
alter table public.photos enable row level security;
alter table public.notes enable row level security;

revoke all on public.cows, public.photos, public.notes from anon;
grant select, insert, update, delete on public.cows, public.photos, public.notes to authenticated;

-- cows
create policy "cows: owner can read"
  on public.cows for select to authenticated
  using (user_id = (select auth.uid()));

create policy "cows: owner can insert"
  on public.cows for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "cows: owner can update"
  on public.cows for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "cows: owner can delete"
  on public.cows for delete to authenticated
  using (user_id = (select auth.uid()));

-- photos and notes must also hang off a cow the same user owns, so nobody can attach rows to
-- someone else's cow by guessing its id.
create policy "photos: owner can read"
  on public.photos for select to authenticated
  using (user_id = (select auth.uid()));

create policy "photos: owner can insert"
  on public.photos for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.cows c where c.id = cow_id and c.user_id = (select auth.uid()))
  );

create policy "photos: owner can update"
  on public.photos for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.cows c where c.id = cow_id and c.user_id = (select auth.uid()))
  );

create policy "photos: owner can delete"
  on public.photos for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "notes: owner can read"
  on public.notes for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notes: owner can insert"
  on public.notes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.cows c where c.id = cow_id and c.user_id = (select auth.uid()))
  );

create policy "notes: owner can update"
  on public.notes for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.cows c where c.id = cow_id and c.user_id = (select auth.uid()))
  );

create policy "notes: owner can delete"
  on public.notes for delete to authenticated
  using (user_id = (select auth.uid()));
