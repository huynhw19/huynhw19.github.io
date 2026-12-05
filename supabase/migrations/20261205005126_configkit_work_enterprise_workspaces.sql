create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.configkit_business_workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  workspace_type text not null check (workspace_type in ('work','organization','enterprise')),
  description text not null default '' check (char_length(description) <= 1000),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 16000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.configkit_business_workspace_members (
  workspace_id uuid not null references public.configkit_business_workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','manager','member','viewer')),
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create table public.configkit_business_workspace_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.configkit_business_workspaces(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 3000),
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','done')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  due_at date,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.configkit_business_workspace_projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.configkit_business_workspaces(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 140),
  description text not null default '' check (char_length(description) <= 3000),
  status text not null default 'active' check (status in ('active','on_hold','completed','archived')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.configkit_business_workspace_announcements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.configkit_business_workspaces(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  status text not null default 'published' check (status in ('draft','published')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create table public.configkit_business_workspace_audit (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.configkit_business_workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 4000),
  created_at timestamptz not null default now()
);
create index configkit_business_members_user_idx on public.configkit_business_workspace_members(user_id, status);
create index configkit_business_tasks_workspace_idx on public.configkit_business_workspace_tasks(workspace_id, status, created_at desc);
create index configkit_business_projects_workspace_idx on public.configkit_business_workspace_projects(workspace_id, created_at desc);
create index configkit_business_announcements_workspace_idx on public.configkit_business_workspace_announcements(workspace_id, status, created_at desc);
create index configkit_business_audit_workspace_idx on public.configkit_business_workspace_audit(workspace_id, created_at desc);

alter table public.configkit_business_workspaces enable row level security;
alter table public.configkit_business_workspace_members enable row level security;
alter table public.configkit_business_workspace_tasks enable row level security;
alter table public.configkit_business_workspace_projects enable row level security;
alter table public.configkit_business_workspace_announcements enable row level security;
alter table public.configkit_business_workspace_audit enable row level security;

create or replace function private.configkit_business_workspace_role(p_workspace_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select m.role from public.configkit_business_workspace_members m
  where m.workspace_id = p_workspace_id and m.user_id = (select auth.uid()) and m.status = 'active' limit 1
$$;
create or replace function private.configkit_business_is_member(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.configkit_business_workspace_members m
    where m.workspace_id = p_workspace_id and m.user_id = (select auth.uid()) and m.status = 'active')
$$;
create or replace function private.configkit_business_is_admin(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(private.configkit_business_workspace_role(p_workspace_id) in ('owner','admin'), false)
$$;
revoke all on function private.configkit_business_workspace_role(uuid) from public, anon;
revoke all on function private.configkit_business_is_member(uuid) from public, anon;
revoke all on function private.configkit_business_is_admin(uuid) from public, anon;
grant execute on function private.configkit_business_workspace_role(uuid) to authenticated;
grant execute on function private.configkit_business_is_member(uuid) to authenticated;
grant execute on function private.configkit_business_is_admin(uuid) to authenticated;

create or replace function public.create_configkit_business_workspace(p_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_type text;
  v_name text := btrim(coalesce(p_name, ''));
  v_workspace_id uuid;
begin
  if v_user_id is null then raise exception 'Sign in before creating a workspace.'; end if;
  select u.raw_user_meta_data ->> 'account_type' into v_type from auth.users u where u.id = v_user_id;
  if v_type not in ('work','organization','enterprise') then
    raise exception 'Choose a Work, Organization, or Enterprise account type first.';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Workspace name must be between 2 and 120 characters.';
  end if;
  insert into public.configkit_business_workspaces(owner_id,name,workspace_type)
  values (v_user_id,v_name,v_type) returning id into v_workspace_id;
  insert into public.configkit_business_workspace_members(workspace_id,user_id,role,status)
  values (v_workspace_id,v_user_id,'owner','active');
  return v_workspace_id;
end;
$$;
revoke all on function public.create_configkit_business_workspace(text) from public, anon;
grant execute on function public.create_configkit_business_workspace(text) to authenticated;

create or replace function private.configkit_business_audit_trigger()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_new jsonb := case when TG_OP = 'DELETE' then '{}'::jsonb else to_jsonb(NEW) end;
  v_old jsonb := case when TG_OP = 'INSERT' then '{}'::jsonb else to_jsonb(OLD) end;
  v_workspace_id uuid;
  v_entity_id text;
begin
  v_workspace_id := coalesce(nullif(v_new ->> 'workspace_id','')::uuid,
    nullif(v_old ->> 'workspace_id','')::uuid,
    nullif(v_new ->> 'id','')::uuid,
    nullif(v_old ->> 'id','')::uuid);
  v_entity_id := coalesce(v_new ->> 'id',v_old ->> 'id',v_new ->> 'user_id',v_old ->> 'user_id');
  if v_workspace_id is not null then
    insert into public.configkit_business_workspace_audit(workspace_id,actor_id,action,entity_type,entity_id,details)
    values (v_workspace_id,auth.uid(),lower(TG_OP),TG_TABLE_NAME,v_entity_id,jsonb_build_object('operation',lower(TG_OP)));
  end if;
  return coalesce(NEW,OLD);
end;
$$;
revoke all on function private.configkit_business_audit_trigger() from public, anon, authenticated;

create trigger configkit_business_audit_workspace after insert or update on public.configkit_business_workspaces
for each row execute function private.configkit_business_audit_trigger();
create trigger configkit_business_audit_members after insert or update or delete on public.configkit_business_workspace_members
for each row execute function private.configkit_business_audit_trigger();
create trigger configkit_business_audit_tasks after insert or update or delete on public.configkit_business_workspace_tasks
for each row execute function private.configkit_business_audit_trigger();
create trigger configkit_business_audit_projects after insert or update or delete on public.configkit_business_workspace_projects
for each row execute function private.configkit_business_audit_trigger();
create trigger configkit_business_audit_announcements after insert or update or delete on public.configkit_business_workspace_announcements
for each row execute function private.configkit_business_audit_trigger();

create policy business_workspaces_read_member on public.configkit_business_workspaces for select to authenticated
using (owner_id = (select auth.uid()) or private.configkit_business_is_member(id));
create policy business_workspaces_insert_owner on public.configkit_business_workspaces for insert to authenticated
with check (owner_id = (select auth.uid()));
create policy business_workspaces_update_admin on public.configkit_business_workspaces for update to authenticated
using (owner_id = (select auth.uid()) or private.configkit_business_is_admin(id))
with check (owner_id = (select auth.uid()) or private.configkit_business_is_admin(id));

create policy business_members_read_member on public.configkit_business_workspace_members for select to authenticated
using (private.configkit_business_is_member(workspace_id));
create policy business_members_insert_owner_or_admin on public.configkit_business_workspace_members for insert to authenticated
with check (
  (user_id = (select auth.uid()) and role = 'owner' and exists (
    select 1 from public.configkit_business_workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())
  )) or (private.configkit_business_is_admin(workspace_id) and role <> 'owner')
);
create policy business_members_update_admin on public.configkit_business_workspace_members for update to authenticated
using (private.configkit_business_is_admin(workspace_id) and user_id <> (select auth.uid()) and role <> 'owner')
with check (private.configkit_business_is_admin(workspace_id) and user_id <> (select auth.uid()) and role <> 'owner');
create policy business_members_delete_admin on public.configkit_business_workspace_members for delete to authenticated
using (private.configkit_business_is_admin(workspace_id) and user_id <> (select auth.uid()) and role <> 'owner');

create policy business_tasks_read_member on public.configkit_business_workspace_tasks for select to authenticated
using (private.configkit_business_is_member(workspace_id));
create policy business_tasks_insert_member on public.configkit_business_workspace_tasks for insert to authenticated
with check (created_by = (select auth.uid()) and private.configkit_business_is_member(workspace_id));
create policy business_tasks_update_creator_or_admin on public.configkit_business_workspace_tasks for update to authenticated
using (created_by = (select auth.uid()) or private.configkit_business_is_admin(workspace_id))
with check (created_by = (select auth.uid()) or private.configkit_business_is_admin(workspace_id));
create policy business_tasks_delete_creator_or_admin on public.configkit_business_workspace_tasks for delete to authenticated
using (created_by = (select auth.uid()) or private.configkit_business_is_admin(workspace_id));

create policy business_projects_read_member on public.configkit_business_workspace_projects for select to authenticated
using (private.configkit_business_is_member(workspace_id));
create policy business_projects_insert_manager on public.configkit_business_workspace_projects for insert to authenticated
with check (created_by = (select auth.uid()) and private.configkit_business_workspace_role(workspace_id) in ('owner','admin','manager'));
create policy business_projects_update_manager on public.configkit_business_workspace_projects for update to authenticated
using (private.configkit_business_workspace_role(workspace_id) in ('owner','admin','manager'))
with check (private.configkit_business_workspace_role(workspace_id) in ('owner','admin','manager'));
create policy business_projects_delete_manager on public.configkit_business_workspace_projects for delete to authenticated
using (private.configkit_business_workspace_role(workspace_id) in ('owner','admin','manager'));

create policy business_announcements_read_published on public.configkit_business_workspace_announcements for select to authenticated
using (private.configkit_business_is_member(workspace_id) and (status = 'published' or private.configkit_business_is_admin(workspace_id)));
create policy business_announcements_insert_admin on public.configkit_business_workspace_announcements for insert to authenticated
with check (created_by = (select auth.uid()) and private.configkit_business_is_admin(workspace_id));
create policy business_announcements_update_admin on public.configkit_business_workspace_announcements for update to authenticated
using (private.configkit_business_is_admin(workspace_id)) with check (private.configkit_business_is_admin(workspace_id));
create policy business_announcements_delete_admin on public.configkit_business_workspace_announcements for delete to authenticated
using (private.configkit_business_is_admin(workspace_id));

create policy business_audit_read_admin on public.configkit_business_workspace_audit for select to authenticated
using (private.configkit_business_is_admin(workspace_id));

revoke all on public.configkit_business_workspaces from anon, authenticated;
revoke all on public.configkit_business_workspace_members from anon, authenticated;
revoke all on public.configkit_business_workspace_tasks from anon, authenticated;
revoke all on public.configkit_business_workspace_projects from anon, authenticated;
revoke all on public.configkit_business_workspace_announcements from anon, authenticated;
revoke all on public.configkit_business_workspace_audit from anon, authenticated;
grant select,insert,update on public.configkit_business_workspaces to authenticated;
grant select,insert,update,delete on public.configkit_business_workspace_members to authenticated;
grant select,insert,update,delete on public.configkit_business_workspace_tasks to authenticated;
grant select,insert,update,delete on public.configkit_business_workspace_projects to authenticated;
grant select,insert,update,delete on public.configkit_business_workspace_announcements to authenticated;
grant select on public.configkit_business_workspace_audit to authenticated;
