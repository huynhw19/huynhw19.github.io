create table if not exists public.configkit_browser_error_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (char_length(event_type) between 1 and 80),
  message text not null check (char_length(message) between 1 and 1200),
  detail text not null default '' check (char_length(detail) <= 1200),
  page_path text not null default '' check (char_length(page_path) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists configkit_browser_error_logs_created_at_idx
  on public.configkit_browser_error_logs (created_at desc);
create index if not exists configkit_browser_error_logs_user_id_idx
  on public.configkit_browser_error_logs (user_id, created_at desc);

alter table public.configkit_browser_error_logs enable row level security;

revoke all on public.configkit_browser_error_logs from anon, public;
grant insert, select on public.configkit_browser_error_logs to authenticated;

drop policy if exists "Users can submit their own browser diagnostics" on public.configkit_browser_error_logs;
create policy "Users can submit their own browser diagnostics"
  on public.configkit_browser_error_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ConfigKit owner can view all browser diagnostics" on public.configkit_browser_error_logs;
create policy "ConfigKit owner can view all browser diagnostics"
  on public.configkit_browser_error_logs
  for select to authenticated
  using ((select auth.uid()) = 'dc7d85d3-e40c-4002-87ea-8df7f904a3ed'::uuid);
