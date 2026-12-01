create table if not exists public.configkit_account_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint configkit_account_settings_object check (jsonb_typeof(settings) = 'object'),
  constraint configkit_account_settings_size check (pg_column_size(settings) <= 16000)
);
alter table public.configkit_account_settings enable row level security;
drop policy if exists "Users can read their own account settings" on public.configkit_account_settings;
create policy "Users can read their own account settings"
  on public.configkit_account_settings for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Users can create their own account settings" on public.configkit_account_settings;
create policy "Users can create their own account settings"
  on public.configkit_account_settings for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update their own account settings" on public.configkit_account_settings;
create policy "Users can update their own account settings"
  on public.configkit_account_settings for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update on public.configkit_account_settings to authenticated;
