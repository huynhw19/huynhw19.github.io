create table if not exists public.scratch_studio_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  bio text not null default '' check (char_length(bio) <= 500),
  updated_at timestamptz not null default now()
);
alter table public.scratch_studio_profiles enable row level security;
drop policy if exists "Scratch creator profiles are public" on public.scratch_studio_profiles;
create policy "Scratch creator profiles are public" on public.scratch_studio_profiles for select to anon,authenticated using (true);
drop policy if exists "Creators manage their own Scratch profile" on public.scratch_studio_profiles;
create policy "Creators manage their own Scratch profile" on public.scratch_studio_profiles for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Creators update their own Scratch profile" on public.scratch_studio_profiles;
create policy "Creators update their own Scratch profile" on public.scratch_studio_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.scratch_studio_profiles from public;
grant select on public.scratch_studio_profiles to anon,authenticated;
grant insert,update on public.scratch_studio_profiles to authenticated;