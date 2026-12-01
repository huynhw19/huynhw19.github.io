create table if not exists public.disability_workspace_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature_key text not null check (feature_key in (
    'communication_cards','visual_schedules','task_steps','routine_checklists',
    'sensory_plans','support_notes','meeting_prep','accommodation_drafts',
    'resource_bookmarks','barrier_tracker'
  )),
  title text not null check (char_length(title) between 1 and 120),
  content jsonb not null default '{}'::jsonb,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint disability_workspace_content_size check (pg_column_size(content) <= 20000)
);
create index if not exists disability_workspace_items_owner_feature_idx
  on public.disability_workspace_items (user_id, feature_key, updated_at desc);
create table if not exists public.disability_accessibility_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint disability_accessibility_settings_size check (pg_column_size(settings) <= 8000)
);
create table if not exists public.disability_barrier_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  area text not null check (area in ('ConfigKit','website','learning','communication','other')),
  description text not null check (char_length(description) between 5 and 3000),
  status text not null default 'received' check (status in ('received','reviewing','resolved','closed')),
  created_at timestamptz not null default now()
);
create index if not exists disability_barrier_reports_owner_created_idx
  on public.disability_barrier_reports (user_id, created_at desc);
create table if not exists public.disability_resource_library (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  category text not null check (char_length(category) between 1 and 60),
  summary text not null check (char_length(summary) between 1 and 800),
  url text not null check (url ~ '^https://'),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.disability_workspace_items enable row level security;
alter table public.disability_accessibility_preferences enable row level security;
alter table public.disability_barrier_reports enable row level security;
alter table public.disability_resource_library enable row level security;
drop policy if exists disability_workspace_select_own on public.disability_workspace_items;
create policy disability_workspace_select_own on public.disability_workspace_items for select to authenticated
using (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_workspace_insert_own on public.disability_workspace_items;
create policy disability_workspace_insert_own on public.disability_workspace_items for insert to authenticated
with check (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_workspace_update_own on public.disability_workspace_items;
create policy disability_workspace_update_own on public.disability_workspace_items for update to authenticated
using (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()))
with check (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_workspace_delete_own on public.disability_workspace_items;
create policy disability_workspace_delete_own on public.disability_workspace_items for delete to authenticated
using (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_preferences_select_own on public.disability_accessibility_preferences;
create policy disability_preferences_select_own on public.disability_accessibility_preferences for select to authenticated
using (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_preferences_insert_own on public.disability_accessibility_preferences;
create policy disability_preferences_insert_own on public.disability_accessibility_preferences for insert to authenticated
with check (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_preferences_update_own on public.disability_accessibility_preferences;
create policy disability_preferences_update_own on public.disability_accessibility_preferences for update to authenticated
using (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()))
with check (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_reports_select_own on public.disability_barrier_reports;
create policy disability_reports_select_own on public.disability_barrier_reports for select to authenticated
using (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_reports_insert_own on public.disability_barrier_reports;
create policy disability_reports_insert_own on public.disability_barrier_reports for insert to authenticated
with check (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_reports_delete_own on public.disability_barrier_reports;
create policy disability_reports_delete_own on public.disability_barrier_reports for delete to authenticated
using (user_id = (select auth.uid()) and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists disability_resources_published_read on public.disability_resource_library;
create policy disability_resources_published_read on public.disability_resource_library for select to anon, authenticated
using (is_published = true);
revoke all on public.disability_workspace_items from public, anon, authenticated;
revoke all on public.disability_accessibility_preferences from public, anon, authenticated;
revoke all on public.disability_barrier_reports from public, anon, authenticated;
revoke all on public.disability_resource_library from public, anon, authenticated;
grant select, insert, update, delete on public.disability_workspace_items to authenticated;
grant select, insert, update on public.disability_accessibility_preferences to authenticated;
grant select, insert, delete on public.disability_barrier_reports to authenticated;
grant select on public.disability_resource_library to anon, authenticated;
