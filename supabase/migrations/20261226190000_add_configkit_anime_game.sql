create table if not exists public.configkit_anime_game_levels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  description text not null default '' check (char_length(description) <= 140),
  definition jsonb not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists configkit_anime_game_levels_public_created_idx on public.configkit_anime_game_levels (created_at desc) where is_published = true;
create index if not exists configkit_anime_game_levels_owner_created_idx on public.configkit_anime_game_levels (user_id, created_at desc);
create table if not exists public.configkit_anime_game_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.configkit_anime_game_levels enable row level security;
alter table public.configkit_anime_game_profiles enable row level security;
create policy "Anime maps public read published" on public.configkit_anime_game_levels for select to anon, authenticated using (is_published = true);
create policy "Anime maps owner read all" on public.configkit_anime_game_levels for select to authenticated using ((select auth.uid()) = user_id);
create policy "Anime maps owner insert" on public.configkit_anime_game_levels for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Anime maps owner update" on public.configkit_anime_game_levels for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Anime maps owner delete" on public.configkit_anime_game_levels for delete to authenticated using ((select auth.uid()) = user_id);
create policy "Anime profiles owner read" on public.configkit_anime_game_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "Anime profiles owner insert" on public.configkit_anime_game_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Anime profiles owner update" on public.configkit_anime_game_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.configkit_anime_game_levels from anon, authenticated;
revoke all on public.configkit_anime_game_profiles from anon, authenticated;
grant select on public.configkit_anime_game_levels to anon;
grant select, insert, update, delete on public.configkit_anime_game_levels to authenticated;
grant select, insert, update on public.configkit_anime_game_profiles to authenticated;