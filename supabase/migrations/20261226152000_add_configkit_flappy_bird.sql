create table if not exists public.configkit_flappy_bird_levels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  definition jsonb not null check (pg_column_size(definition) <= 65536),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists configkit_flappy_bird_levels_public_created_idx
  on public.configkit_flappy_bird_levels (created_at desc) where is_published = true;
create index if not exists configkit_flappy_bird_levels_owner_created_idx
  on public.configkit_flappy_bird_levels (user_id, created_at desc);
alter table public.configkit_flappy_bird_levels enable row level security;
drop policy if exists "Anyone can read published Flappy Bird courses" on public.configkit_flappy_bird_levels;
create policy "Anyone can read published Flappy Bird courses"
  on public.configkit_flappy_bird_levels for select to anon
  using (is_published = true);
drop policy if exists "Signed-in users can read published or own Flappy Bird courses" on public.configkit_flappy_bird_levels;
create policy "Signed-in users can read published or own Flappy Bird courses"
  on public.configkit_flappy_bird_levels for select to authenticated
  using (is_published = true or (select auth.uid()) = user_id);
drop policy if exists "Users can create own Flappy Bird courses" on public.configkit_flappy_bird_levels;
create policy "Users can create own Flappy Bird courses"
  on public.configkit_flappy_bird_levels for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update own Flappy Bird courses" on public.configkit_flappy_bird_levels;
create policy "Users can update own Flappy Bird courses"
  on public.configkit_flappy_bird_levels for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can delete own Flappy Bird courses" on public.configkit_flappy_bird_levels;
create policy "Users can delete own Flappy Bird courses"
  on public.configkit_flappy_bird_levels for delete to authenticated
  using ((select auth.uid()) = user_id);
grant select on public.configkit_flappy_bird_levels to anon;
grant select, insert, update, delete on public.configkit_flappy_bird_levels to authenticated;

create table if not exists public.configkit_flappy_bird_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  progress jsonb not null default '{}'::jsonb check (pg_column_size(progress) <= 8192),
  updated_at timestamptz not null default now()
);
alter table public.configkit_flappy_bird_profiles enable row level security;
drop policy if exists "Users can read own Flappy Bird progress" on public.configkit_flappy_bird_profiles;
create policy "Users can read own Flappy Bird progress"
  on public.configkit_flappy_bird_profiles for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Users can create own Flappy Bird progress" on public.configkit_flappy_bird_profiles;
create policy "Users can create own Flappy Bird progress"
  on public.configkit_flappy_bird_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update own Flappy Bird progress" on public.configkit_flappy_bird_profiles;
create policy "Users can update own Flappy Bird progress"
  on public.configkit_flappy_bird_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update on public.configkit_flappy_bird_profiles to authenticated;
revoke all on public.configkit_flappy_bird_profiles from anon;
