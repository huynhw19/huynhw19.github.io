create table if not exists public.disability_collaboration_invites (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 invitee_id uuid not null references auth.users(id) on delete cascade,
 permission text not null default 'view' check (permission in ('view','edit')),
 status text not null default 'pending' check (status in ('pending','accepted','declined','revoked')),
 created_at timestamptz not null default now(),
 responded_at timestamptz,
 constraint disability_collab_not_self check (owner_id <> invitee_id),
 constraint disability_collab_pair_unique unique(owner_id,invitee_id)
);
create index if not exists disability_collab_invitee_status_idx on public.disability_collaboration_invites(invitee_id,status);
create table if not exists public.disability_shared_items (
 id uuid primary key default gen_random_uuid(),
 item_id uuid not null references public.disability_workspace_items(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 invite_id uuid not null references public.disability_collaboration_invites(id) on delete cascade,
 created_at timestamptz not null default now(),
 constraint disability_shared_item_unique unique(item_id,invite_id)
);
create index if not exists disability_shared_items_owner_idx on public.disability_shared_items(owner_id);
alter table public.disability_collaboration_invites enable row level security;
alter table public.disability_shared_items enable row level security;
create policy disability_invites_select_participants on public.disability_collaboration_invites for select to authenticated
using ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and (auth.uid()=owner_id or auth.uid()=invitee_id));
create policy disability_invites_insert_owner on public.disability_collaboration_invites for insert to authenticated
with check ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and auth.uid()=owner_id and invitee_id<>auth.uid() and status='pending');
create policy disability_invites_update_owner on public.disability_collaboration_invites for update to authenticated
using ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and auth.uid()=owner_id)
with check ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and auth.uid()=owner_id and status='revoked');
create policy disability_invites_update_invitee on public.disability_collaboration_invites for update to authenticated
using ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and auth.uid()=invitee_id and status='pending')
with check ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and auth.uid()=invitee_id and status in ('accepted','declined'));
create policy disability_shared_select_participants on public.disability_shared_items for select to authenticated
using ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and
 (auth.uid()=owner_id or exists(select 1 from public.disability_collaboration_invites i where i.id=invite_id and i.invitee_id=auth.uid() and i.status='accepted')));
create policy disability_shared_insert_owner on public.disability_shared_items for insert to authenticated
with check ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and auth.uid()=owner_id and exists(select 1 from public.disability_collaboration_invites i where i.id=invite_id and i.owner_id=auth.uid() and i.status='accepted'));
create policy disability_shared_delete_owner on public.disability_shared_items for delete to authenticated
using ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and auth.uid()=owner_id);
create policy disability_workspace_select_shared on public.disability_workspace_items for select to authenticated
using ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and exists(
 select 1 from public.disability_shared_items s join public.disability_collaboration_invites i on i.id=s.invite_id
 where s.item_id=public.disability_workspace_items.id and i.invitee_id=auth.uid() and i.status='accepted'));
create policy disability_workspace_update_shared on public.disability_workspace_items for update to authenticated
using ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()) and exists(
 select 1 from public.disability_shared_items s join public.disability_collaboration_invites i on i.id=s.invite_id
 where s.item_id=public.disability_workspace_items.id and i.invitee_id=auth.uid() and i.status='accepted' and i.permission='edit'))
with check (exists(select 1 from public.disability_shared_items s where s.item_id=public.disability_workspace_items.id and s.owner_id=public.disability_workspace_items.user_id));
revoke all on public.disability_collaboration_invites from public,anon,authenticated;
revoke all on public.disability_shared_items from public,anon,authenticated;
grant select,insert on public.disability_collaboration_invites to authenticated;
grant update(status,responded_at) on public.disability_collaboration_invites to authenticated;
grant select,insert,delete on public.disability_shared_items to authenticated;
grant select,update on public.disability_workspace_items to authenticated;