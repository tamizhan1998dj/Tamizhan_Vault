-- ============================================================================
-- OBSIDIAN VAULT — Initial Relational Schema, Indexes, Triggers & RLS Policies
-- Target: Supabase PostgreSQL (Free Tier Compatible)
-- ============================================================================

-- Enable UUID generation helper
create extension if not exists "pgcrypto";

-- ============================================================================
-- HELPER FUNCTION: Automatic updated_at timestamp
-- ============================================================================
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES TABLE (1:1 with auth.users)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 100),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  storage_quota_bytes bigint not null default 1073741824 check (storage_quota_bytes > 0), -- 1 GB default per user (Supabase Free project storage limit)
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 2. USER PREFERENCES TABLE (1:1 with auth.users)
-- ============================================================================
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'dark', 'light')),
  default_file_view text not null default 'grid' check (default_file_view in ('grid', 'list')),
  presenter_timer_minutes integer not null default 15 check (presenter_timer_minutes between 1 and 240),
  show_storage_widget boolean not null default true,
  compact_sidebar boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 3. FOLDERS TABLE
-- ============================================================================
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  parent_id uuid references public.folders (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  color text not null default '#F97316' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint folders_no_self_parent check (parent_id is null or parent_id <> id)
);

create unique index if not exists folders_user_parent_name_unique
  on public.folders (user_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

create index if not exists folders_user_id_idx on public.folders (user_id);
create index if not exists folders_parent_id_idx on public.folders (parent_id);

create trigger folders_updated_at
  before update on public.folders
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 4. FILES TABLE
-- ============================================================================
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  folder_id uuid references public.folders (id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 200),
  original_name text not null check (char_length(trim(original_name)) between 1 and 200),
  storage_path text not null unique check (char_length(storage_path) between 1 and 500),
  bucket_id text not null default 'vault-files' check (bucket_id in ('vault-files', 'vault-presentations')),
  mime_type text not null check (char_length(mime_type) between 1 and 120),
  extension text not null check (char_length(extension) between 1 and 16),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800), -- 50 MB max
  category text not null check (category in ('document', 'presentation', 'image', 'spreadsheet', 'archive', 'other')),
  is_starred boolean not null default false,
  description text not null default '' check (char_length(description) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists files_user_created_idx on public.files (user_id, created_at desc);
create index if not exists files_user_folder_idx on public.files (user_id, folder_id);
create index if not exists files_user_category_idx on public.files (user_id, category);
create index if not exists files_user_starred_idx on public.files (user_id, is_starred) where is_starred = true;

create trigger files_updated_at
  before update on public.files
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 5. PRESENTATIONS TABLE
-- ============================================================================
create table if not exists public.presentations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  file_id uuid references public.files (id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  target_duration_minutes integer not null default 15 check (target_duration_minutes between 1 and 240),
  slide_count integer not null default 1 check (slide_count between 1 and 500),
  speaker_notes jsonb not null default '[]'::jsonb check (jsonb_typeof(speaker_notes) = 'array'),
  slides_outline jsonb not null default '[]'::jsonb check (jsonb_typeof(slides_outline) = 'array'),
  is_starred boolean not null default false,
  last_presented_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists presentations_user_updated_idx on public.presentations (user_id, updated_at desc);
create index if not exists presentations_file_id_idx on public.presentations (file_id);

create trigger presentations_updated_at
  before update on public.presentations
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. TASKS TABLE (To-Do & Reminders — inspired by DeckVault reference)
-- ============================================================================
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  list_name text not null default 'Today' check (char_length(trim(list_name)) between 1 and 40),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_at timestamptz,
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists tasks_user_completed_due_idx on public.tasks (user_id, is_completed, due_at nulls last);
create index if not exists tasks_user_list_idx on public.tasks (user_id, list_name);

create trigger tasks_updated_at
  before update on public.tasks
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 7. ACTIVITY LOGS TABLE
-- ============================================================================
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null check (char_length(trim(action)) between 1 and 64),
  resource_type text not null check (resource_type in ('file', 'folder', 'presentation', 'task', 'account', 'security')),
  resource_id uuid,
  resource_name text check (resource_name is null or char_length(resource_name) <= 200),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists activity_logs_user_created_idx on public.activity_logs (user_id, created_at desc);

-- ============================================================================
-- OWNERSHIP INTEGRITY TRIGGERS (Prevent cross-account FK linking / IDOR)
-- ============================================================================
create or replace function public.enforce_folder_parent_ownership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.parent_id is not null then
    if not exists (
      select 1 from public.folders f
      where f.id = new.parent_id and f.user_id = new.user_id
    ) then
      raise exception 'Parent folder does not belong to this account';
    end if;
  end if;
  return new;
end;
$$;

create trigger folders_check_parent_ownership
  before insert or update on public.folders
  for each row execute function public.enforce_folder_parent_ownership();

create or replace function public.enforce_file_folder_ownership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.folder_id is not null then
    if not exists (
      select 1 from public.folders f
      where f.id = new.folder_id and f.user_id = new.user_id
    ) then
      raise exception 'Target folder does not belong to this account';
    end if;
  end if;
  return new;
end;
$$;

create trigger files_check_folder_ownership
  before insert or update on public.files
  for each row execute function public.enforce_file_folder_ownership();

create or replace function public.enforce_presentation_file_ownership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.file_id is not null then
    if not exists (
      select 1 from public.files f
      where f.id = new.file_id and f.user_id = new.user_id
    ) then
      raise exception 'Linked file does not belong to this account';
    end if;
  end if;
  return new;
end;
$$;

create trigger presentations_check_file_ownership
  before insert or update on public.presentations
  for each row execute function public.enforce_presentation_file_ownership();

-- ============================================================================
-- AUTO-PROVISION PROFILE & PREFERENCES ON SIGNUP
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  default_name text;
begin
  default_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'User'), '@', 1)
  );

  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), left(default_name, 100))
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — STRICT PER-USER ISOLATION
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.folders enable row level security;
alter table public.files enable row level security;
alter table public.presentations enable row level security;
alter table public.tasks enable row level security;
alter table public.activity_logs enable row level security;

-- PROFILES
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

-- USER PREFERENCES
create policy "preferences_select_own" on public.user_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "preferences_insert_own" on public.user_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "preferences_update_own" on public.user_preferences
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "preferences_delete_own" on public.user_preferences
  for delete to authenticated using ((select auth.uid()) = user_id);

-- FOLDERS
create policy "folders_select_own" on public.folders
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "folders_insert_own" on public.folders
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "folders_update_own" on public.folders
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "folders_delete_own" on public.folders
  for delete to authenticated using ((select auth.uid()) = user_id);

-- FILES
create policy "files_select_own" on public.files
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "files_insert_own" on public.files
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "files_update_own" on public.files
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "files_delete_own" on public.files
  for delete to authenticated using ((select auth.uid()) = user_id);

-- PRESENTATIONS
create policy "presentations_select_own" on public.presentations
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "presentations_insert_own" on public.presentations
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "presentations_update_own" on public.presentations
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "presentations_delete_own" on public.presentations
  for delete to authenticated using ((select auth.uid()) = user_id);

-- TASKS
create policy "tasks_select_own" on public.tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "tasks_insert_own" on public.tasks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "tasks_update_own" on public.tasks
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "tasks_delete_own" on public.tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ACTIVITY LOGS (append + read + delete own; no tampering via update)
create policy "activity_logs_select_own" on public.activity_logs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "activity_logs_insert_own" on public.activity_logs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "activity_logs_delete_own" on public.activity_logs
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ============================================================================
-- TABLE PRIVILEGES (Explicit grants for authenticated; revoke anon)
-- RLS policies above enforce strict per-user row isolation.
-- ============================================================================
revoke all on public.profiles, public.user_preferences, public.folders, public.files, public.presentations, public.tasks, public.activity_logs from anon;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
grant select, insert, update, delete on public.folders to authenticated;
grant select, insert, update, delete on public.files to authenticated;
grant select, insert, update, delete on public.presentations to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, delete on public.activity_logs to authenticated;
