-- Upgrade vault storage to the Supabase Free-tier project limit.
-- Existing profiles are upgraded from the previous 100 MB quota.

alter table public.profiles
  alter column storage_quota_bytes set default 1073741824;

update public.profiles
set storage_quota_bytes = 1073741824,
    updated_at = timezone('utc', now());

update storage.buckets
set
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = (
    case
      when id = 'vault-files' then array[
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
      ]::text[]
      when id = 'vault-presentations' then array[
        'application/pdf',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'image/png',
        'image/jpeg',
        'image/webp'
      ]::text[]
    end
  )
where id in ('vault-files', 'vault-presentations');
