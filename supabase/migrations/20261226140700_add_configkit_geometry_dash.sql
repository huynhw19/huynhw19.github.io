create table if not exists public.configkit_geometry_dash_levels (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 80),
 definition jsonb not null check (jsonb_typeof(definition) = 'object' and pg_column_size(definition) <= 65536),
 is_published boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists configkit_geometry_dash_levels_public_idx on public.configkit_geometry_dash_levels (created_at desc) where is_published = true;
create index if not exists configkit_geometry_dash_levels_owner_idx on public.configkit_geometry_dash_levels (user_id, created_at desc);
alter table public.configkit_geometry_dash_levels enable row level security;
revoke all privileges on table public.configkit_geometry_dash_levels from anon, authenticated;
grant select on table public.configkit_geometry_dash_levels to anon;
grant select, insert, update, delete on table public.configkit_geometry_dash_levels to authenticated;
drop policy if exists "Public can browse published Geometry Dash levels" on public.configkit_geometry_dash_levels;
create policy "Public can browse published Geometry Dash levels" on public.configkit_geometry_dash_levels for select to anon, authenticated using (is_published = true or (select auth.uid()) = user_id);
drop policy if exists "Creators can add their Geometry Dash levels" on public.configkit_geometry_dash_levels;
create policy "Creators can add their Geometry Dash levels" on public.configkit_geometry_dash_levels for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Creators can update their Geometry Dash levels" on public.configkit_geometry_dash_levels;
create policy "Creators can update their Geometry Dash levels" on public.configkit_geometry_dash_levels for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Creators can delete their Geometry Dash levels" on public.configkit_geometry_dash_levels;
create policy "Creators can delete their Geometry Dash levels" on public.configkit_geometry_dash_levels for delete to authenticated using ((select auth.uid()) = user_id);
create table if not exists public.configkit_geometry_dash_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 progress jsonb not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object' and pg_column_size(progress) <= 65536),
 updated_at timestamptz not null default now()
);
alter table public.configkit_geometry_dash_profiles enable row level security;
revoke all privileges on table public.configkit_geometry_dash_profiles from anon, authenticated;
grant select, insert, update, delete on table public.configkit_geometry_dash_profiles to authenticated;
drop policy if exists "Players can read their Geometry Dash progress" on public.configkit_geometry_dash_profiles;
create policy "Players can read their Geometry Dash progress" on public.configkit_geometry_dash_profiles for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Players can create their Geometry Dash progress" on public.configkit_geometry_dash_profiles;
create policy "Players can create their Geometry Dash progress" on public.configkit_geometry_dash_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Players can update their Geometry Dash progress" on public.configkit_geometry_dash_profiles;
create policy "Players can update their Geometry Dash progress" on public.configkit_geometry_dash_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Players can delete their Geometry Dash progress" on public.configkit_geometry_dash_profiles;
create policy "Players can delete their Geometry Dash progress" on public.configkit_geometry_dash_profiles for delete to authenticated using ((select auth.uid()) = user_id);