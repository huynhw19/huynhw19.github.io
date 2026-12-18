-- ConfigKit Dream Home: private per-user project storage
-- Apply this migration in the Supabase SQL Editor for the connected project.
create table if not exists public.dream_home_projects (
  user_id uuid primary key references auth.users(id) on delete cascade,
  project_name text not null default 'My Dream Home' check (char_length(project_name) <= 120),
  project_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.dream_home_projects enable row level security;
revoke all on public.dream_home_projects from anon;
grant select, insert, update, delete on public.dream_home_projects to authenticated;
drop policy if exists "Users can read their Dream Home project" on public.dream_home_projects;
create policy "Users can read their Dream Home project" on public.dream_home_projects
for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can create their Dream Home project" on public.dream_home_projects;
create policy "Users can create their Dream Home project" on public.dream_home_projects
for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their Dream Home project" on public.dream_home_projects;
create policy "Users can update their Dream Home project" on public.dream_home_projects
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their Dream Home project" on public.dream_home_projects;
create policy "Users can delete their Dream Home project" on public.dream_home_projects
for delete to authenticated using (auth.uid() = user_id);
