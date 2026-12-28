alter table public.configkit_user_moderation_actions
  add column if not exists previous_discoverable boolean;

alter table public.community_profile_comments
  add column if not exists is_hidden boolean not null default false;

drop policy if exists "Community profile comments hide moderated authors" on public.community_profile_comments;
create policy "Community profile comments hide moderated authors"
  on public.community_profile_comments
  as restrictive
  for select
  to anon, authenticated
  using (is_hidden = false);

create table if not exists public.configkit_ban_appeals (
  id uuid primary key default gen_random_uuid(),
  account_email text not null check (char_length(account_email) between 5 and 254),
  reason text not null check (char_length(reason) between 30 and 3000),
  status text not null default 'pending'
    check (status in ('pending','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewer_note text not null default '' check (char_length(reviewer_note) <= 2000)
);

create index if not exists configkit_ban_appeals_status_created_idx
  on public.configkit_ban_appeals (status, created_at desc);
create index if not exists configkit_ban_appeals_email_created_idx
  on public.configkit_ban_appeals (lower(account_email), created_at desc);

alter table public.configkit_ban_appeals enable row level security;
revoke all on public.configkit_ban_appeals from anon, authenticated;
grant all on public.configkit_ban_appeals to service_role;

update public.configkit_user_moderation_actions a
set previous_discoverable = cp.is_discoverable
from public.community_profiles cp
where cp.user_id = a.user_id
  and a.action_type = 'suspension'
  and a.previous_discoverable is null
  and exists (
    select 1 from auth.users u
    where u.id = a.user_id and u.banned_until is not null and u.banned_until > now()
  );

update public.community_profiles cp
set is_discoverable = false, updated_at = now()
where exists (
  select 1 from auth.users u
  where u.id = cp.user_id and u.banned_until is not null and u.banned_until > now()
);

update public.community_profile_comments c
set is_hidden = true
where exists (
  select 1 from auth.users u
  where u.id = c.author_user_id and u.banned_until is not null and u.banned_until > now()
);
