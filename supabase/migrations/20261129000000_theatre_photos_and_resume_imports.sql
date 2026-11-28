-- Theatre photos and résumé imports.
--
-- Photos live in a public Storage bucket, one folder per user: city-media/<user id>/<random>.jpg
-- The bucket is public so published cities can show them; file names are random UUIDs.
-- Only the folder's owner can upload, replace, list or delete files in it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('city-media', 'city-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "city-media: owners upload to their folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'city-media' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "city-media: owners list their folder" on storage.objects
  for select to authenticated
  using (bucket_id = 'city-media' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "city-media: owners replace their files" on storage.objects
  for update to authenticated
  using (bucket_id = 'city-media' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'city-media' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "city-media: owners delete their files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'city-media' and (storage.foldername(name))[1] = (select auth.uid()::text));

-- ---------- résumé imports ----------
-- One row per "Fill up using my résumé" run, so the server can cap how often each user calls the
-- Claude API. The résumé itself is never stored.
create table public.resume_imports (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index resume_imports_user_time on public.resume_imports (user_id, created_at desc);

alter table public.resume_imports enable row level security;

create policy "users log their own imports" on public.resume_imports
  for insert to authenticated with check (user_id = auth.uid());
create policy "users see their own imports" on public.resume_imports
  for select to authenticated using (user_id = auth.uid());

revoke all on public.resume_imports from anon, authenticated;
grant select on public.resume_imports to authenticated;
grant insert (user_id) on public.resume_imports to authenticated;
