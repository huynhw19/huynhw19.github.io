create table if not exists public.configkit_platformer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  progress jsonb not null default '{"unlocked":1,"completed":[],"best":{},"coins":0}'::jsonb
    check (jsonb_typeof(progress)='object' and octet_length(progress::text)<=65536),
  settings jsonb not null default '{}'::jsonb
    check (jsonb_typeof(settings)='object' and octet_length(settings::text)<=16384),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.configkit_platformer_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  level_number integer not null check (level_number between 1 and 500),
  score integer not null default 0 check (score between 0 and 1000000),
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 86400),
  coins_collected integer not null default 0 check (coins_collected between 0 and 10000),
  created_at timestamptz not null default now()
);
create table if not exists public.configkit_platformer_levels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  definition jsonb not null check (jsonb_typeof(definition)='object' and octet_length(definition::text)<=65536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.configkit_platformer_profiles enable row level security;
alter table public.configkit_platformer_runs enable row level security;
alter table public.configkit_platformer_levels enable row level security;
revoke all on public.configkit_platformer_profiles, public.configkit_platformer_runs, public.configkit_platformer_levels from anon;
grant select, insert, update, delete on public.configkit_platformer_profiles, public.configkit_platformer_runs, public.configkit_platformer_levels to authenticated;
create policy "platformer profiles select own" on public.configkit_platformer_profiles for select to authenticated using ((select auth.uid())=user_id);
create policy "platformer profiles insert own" on public.configkit_platformer_profiles for insert to authenticated with check ((select auth.uid())=user_id);
create policy "platformer profiles update own" on public.configkit_platformer_profiles for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy "platformer profiles delete own" on public.configkit_platformer_profiles for delete to authenticated using ((select auth.uid())=user_id);
create policy "platformer runs select own" on public.configkit_platformer_runs for select to authenticated using ((select auth.uid())=user_id);
create policy "platformer runs insert own" on public.configkit_platformer_runs for insert to authenticated with check ((select auth.uid())=user_id);
create policy "platformer runs delete own" on public.configkit_platformer_runs for delete to authenticated using ((select auth.uid())=user_id);
create policy "platformer levels select own" on public.configkit_platformer_levels for select to authenticated using ((select auth.uid())=user_id);
create policy "platformer levels insert own" on public.configkit_platformer_levels for insert to authenticated with check ((select auth.uid())=user_id);
create policy "platformer levels update own" on public.configkit_platformer_levels for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy "platformer levels delete own" on public.configkit_platformer_levels for delete to authenticated using ((select auth.uid())=user_id);
