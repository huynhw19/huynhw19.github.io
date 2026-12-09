-- ConfigKit owner-only SQL file workspace and activity log.
-- The website never receives a database administrator credential and does not execute SQL.
create table if not exists public.configkit_owner_sql_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  sql_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, name)
);
alter table public.configkit_owner_sql_files enable row level security;
drop policy if exists "ConfigKit owner manages SQL files" on public.configkit_owner_sql_files;
create policy "ConfigKit owner manages SQL files"
on public.configkit_owner_sql_files
for all to authenticated
using ((select auth.uid()) = 'dc7d85d3-e40c-4002-87ea-8df7f904a3ed'::uuid and owner_id = (select auth.uid()))
with check ((select auth.uid()) = 'dc7d85d3-e40c-4002-87ea-8df7f904a3ed'::uuid and owner_id = (select auth.uid()));
grant select, insert, update, delete on public.configkit_owner_sql_files to authenticated;

create table if not exists public.configkit_owner_sql_activity (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  file_id uuid references public.configkit_owner_sql_files(id) on delete set null,
  file_name text not null default '',
  event_type text not null check (event_type in ('created','saved','renamed','deleted','opened','copied_to_editor','error')),
  detail text not null default '',
  created_at timestamptz not null default now()
);
alter table public.configkit_owner_sql_activity enable row level security;
drop policy if exists "ConfigKit owner reads SQL activity" on public.configkit_owner_sql_activity;
create policy "ConfigKit owner reads SQL activity"
on public.configkit_owner_sql_activity
for select to authenticated
using ((select auth.uid()) = 'dc7d85d3-e40c-4002-87ea-8df7f904a3ed'::uuid and owner_id = (select auth.uid()));
drop policy if exists "ConfigKit owner records SQL activity" on public.configkit_owner_sql_activity;
create policy "ConfigKit owner records SQL activity"
on public.configkit_owner_sql_activity
for insert to authenticated
with check ((select auth.uid()) = 'dc7d85d3-e40c-4002-87ea-8df7f904a3ed'::uuid and owner_id = (select auth.uid()));
grant select, insert on public.configkit_owner_sql_activity to authenticated;
