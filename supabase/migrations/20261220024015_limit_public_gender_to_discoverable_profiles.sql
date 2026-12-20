drop policy if exists "Public can view opted-in profile gender" on public.community_profile_details;
create policy "Public can view opted-in profile gender"
  on public.community_profile_details for select
  to anon
  using (
    gender_public = true
    and gender is not null
    and gender <> 'prefer_not_to_say'
    and exists (
      select 1 from public.community_profiles p
      where p.user_id = community_profile_details.user_id
        and p.is_discoverable = true
    )
  );

drop policy if exists "Members can view public gender or their own" on public.community_profile_details;
create policy "Members can view public gender or their own"
  on public.community_profile_details for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (
      gender_public = true
      and gender is not null
      and gender <> 'prefer_not_to_say'
      and exists (
        select 1 from public.community_profiles p
        where p.user_id = community_profile_details.user_id
          and p.is_discoverable = true
      )
    )
  );
