create table if not exists public.community_profile_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gender text,
  gender_custom text,
  gender_public boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint community_profile_details_gender_check check (gender is null or gender in ('female','male','non_binary','self_described','prefer_not_to_say')),
  constraint community_profile_details_custom_length check (gender_custom is null or char_length(gender_custom) <= 60),
  constraint community_profile_details_custom_required check (gender <> 'self_described' or nullif(btrim(gender_custom), '') is not null)
);
alter table public.community_profile_details enable row level security;
drop policy if exists "Public can view opted-in profile gender" on public.community_profile_details;
create policy "Public can view opted-in profile gender" on public.community_profile_details for select to anon using (gender_public = true and gender is not null and gender <> 'prefer_not_to_say');
drop policy if exists "Members can view public gender or their own" on public.community_profile_details;
create policy "Members can view public gender or their own" on public.community_profile_details for select to authenticated using ((gender_public = true and gender is not null and gender <> 'prefer_not_to_say') or user_id = (select auth.uid()));
drop policy if exists "Members can create their own profile gender" on public.community_profile_details;
create policy "Members can create their own profile gender" on public.community_profile_details for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Members can update their own profile gender" on public.community_profile_details;
create policy "Members can update their own profile gender" on public.community_profile_details for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select on public.community_profile_details to anon, authenticated;
grant insert, update on public.community_profile_details to authenticated;
