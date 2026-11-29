-- Private Storage bucket for cow photos. The app uploads to <user_id>/<cow_id>/<photo_id>.<ext>
-- (src/lib/sync/push.ts) and reads back through signed URLs (src/lib/sync/pull.ts), so the bucket
-- is never public and each user can only touch objects under their own user-id folder.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('cow-photos', 'cow-photos', false, array['image/*'])
on conflict (id) do update
  set public = excluded.public,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "cow-photos: owner can read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'cow-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "cow-photos: owner can upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'cow-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Uploads use upsert: true, which needs update (and select) on an existing object.
create policy "cow-photos: owner can replace"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'cow-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'cow-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "cow-photos: owner can delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'cow-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
