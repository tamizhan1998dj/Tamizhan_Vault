-- ============================================================================
-- OBSIDIAN VAULT — Private Storage Buckets & Strict Ownership Policies
-- Every object MUST live under "<auth.uid()>/<random-uuid>.<ext>"
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'vault-files',
    'vault-files',
    false,
    52428800, -- 50 MB maximum per object for the Supabase Free tier
    array[
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/csv',
      'text/markdown',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'application/zip'
    ]
  ),
  (
    'vault-presentations',
    'vault-presentations',
    false,
    52428800, -- 50 MB maximum per object for the Supabase Free tier
    array[
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'image/png',
      'image/jpeg',
      'image/webp'
    ]
  )
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Ensure RLS is active (enabled by default in Supabase storage.objects)
drop policy if exists "vault_objects_select_own" on storage.objects;
create policy "vault_objects_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id in ('vault-files', 'vault-presentations')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vault_objects_insert_own" on storage.objects;
create policy "vault_objects_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id in ('vault-files', 'vault-presentations')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vault_objects_update_own" on storage.objects;
create policy "vault_objects_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id in ('vault-files', 'vault-presentations')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('vault-files', 'vault-presentations')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "vault_objects_delete_own" on storage.objects;
create policy "vault_objects_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id in ('vault-files', 'vault-presentations')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
