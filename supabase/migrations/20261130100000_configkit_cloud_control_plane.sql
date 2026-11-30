create schema if not exists private;
create table public.configkit_cloud_workspaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 2 and 80),
 slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
 description text not null default '' check (char_length(description)<=500),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.configkit_cloud_workspace_members (
 workspace_id uuid not null references public.configkit_cloud_workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'owner' check (role in ('owner','admin','developer','viewer')),
 joined_at timestamptz not null default now(), primary key(workspace_id,user_id)
);
create table public.configkit_cloud_projects (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.configkit_cloud_workspaces(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 2 and 100),
 slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
 project_type text not null default 'app' check (project_type in ('website','app','api','data','workspace')),
 status text not null default 'active' check (status in ('active','paused','archived')),
 description text not null default '' check (char_length(description)<=1000),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(workspace_id,slug)
);
create table public.configkit_cloud_project_events (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.configkit_cloud_workspaces(id) on delete cascade,
 project_id uuid references public.configkit_cloud_projects(id) on delete set null,
 actor_id uuid references auth.users(id) on delete set null,
 event_type text not null check (event_type in ('workspace_created','project_created','project_updated','project_paused','project_resumed')),
 summary text not null check (char_length(summary)<=240), created_at timestamptz not null default now()
);
create table public.configkit_cloud_usage (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.configkit_cloud_workspaces(id) on delete cascade,
 metric text not null check (metric in ('storage_bytes','deployments','api_requests','compute_minutes')),
 quantity numeric(20,4) not null default 0 check (quantity>=0),
 period_start date not null, period_end date not null, source text not null default 'system',
 created_at timestamptz not null default now(), check(period_end>=period_start)
);
create index configkit_cloud_members_user_idx on public.configkit_cloud_workspace_members(user_id,workspace_id);
create index configkit_cloud_projects_workspace_idx on public.configkit_cloud_projects(workspace_id,created_at desc);
create index configkit_cloud_events_workspace_idx on public.configkit_cloud_project_events(workspace_id,created_at desc);
create index configkit_cloud_usage_workspace_period_idx on public.configkit_cloud_usage(workspace_id,period_start desc);

alter table public.configkit_cloud_workspaces enable row level security;
alter table public.configkit_cloud_workspace_members enable row level security;
alter table public.configkit_cloud_projects enable row level security;
alter table public.configkit_cloud_project_events enable row level security;
alter table public.configkit_cloud_usage enable row level security;

create or replace function private.configkit_cloud_is_member(p_workspace_id uuid,p_roles text[] default null)
returns boolean language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and exists(select 1 from public.configkit_cloud_workspace_members m where m.workspace_id=p_workspace_id and m.user_id=auth.uid() and (p_roles is null or m.role=any(p_roles))) $$;
create or replace function private.configkit_cloud_is_owner(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and exists(select 1 from public.configkit_cloud_workspaces w where w.id=p_workspace_id and w.owner_id=auth.uid()) $$;
revoke all on function private.configkit_cloud_is_member(uuid,text[]) from public;
revoke all on function private.configkit_cloud_is_owner(uuid) from public;
grant execute on function private.configkit_cloud_is_member(uuid,text[]) to authenticated;
grant execute on function private.configkit_cloud_is_owner(uuid) to authenticated;
grant usage on schema private to authenticated;

create policy cloud_workspaces_select_member on public.configkit_cloud_workspaces for select to authenticated using(owner_id=(select auth.uid()) or private.configkit_cloud_is_member(id));
create policy cloud_workspaces_insert_owner on public.configkit_cloud_workspaces for insert to authenticated with check(owner_id=(select auth.uid()));
create policy cloud_workspaces_update_owner on public.configkit_cloud_workspaces for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy cloud_members_select_self_or_owner on public.configkit_cloud_workspace_members for select to authenticated using(user_id=(select auth.uid()) or private.configkit_cloud_is_owner(workspace_id));
create policy cloud_members_insert_initial_owner on public.configkit_cloud_workspace_members for insert to authenticated with check(user_id=(select auth.uid()) and role='owner' and private.configkit_cloud_is_owner(workspace_id));
create policy cloud_members_delete_self_or_owner on public.configkit_cloud_workspace_members for delete to authenticated using(role<>'owner' and (user_id=(select auth.uid()) or private.configkit_cloud_is_owner(workspace_id)));
create policy cloud_projects_select_member on public.configkit_cloud_projects for select to authenticated using(private.configkit_cloud_is_member(workspace_id));
create policy cloud_projects_insert_editor on public.configkit_cloud_projects for insert to authenticated with check(created_by=(select auth.uid()) and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer']));
create policy cloud_projects_update_editor on public.configkit_cloud_projects for update to authenticated using(private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer'])) with check(private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer']));
create policy cloud_projects_delete_admin on public.configkit_cloud_projects for delete to authenticated using(private.configkit_cloud_is_member(workspace_id,array['owner','admin']));
create policy cloud_events_select_member on public.configkit_cloud_project_events for select to authenticated using(private.configkit_cloud_is_member(workspace_id));
create policy cloud_events_insert_member on public.configkit_cloud_project_events for insert to authenticated with check(actor_id=(select auth.uid()) and private.configkit_cloud_is_member(workspace_id));
create policy cloud_usage_select_owner_admin on public.configkit_cloud_usage for select to authenticated using(private.configkit_cloud_is_member(workspace_id,array['owner','admin']));

grant select,insert,update on public.configkit_cloud_workspaces to authenticated;
grant select,insert,delete on public.configkit_cloud_workspace_members to authenticated;
grant select,insert,update,delete on public.configkit_cloud_projects to authenticated;
grant select,insert on public.configkit_cloud_project_events to authenticated;
grant select on public.configkit_cloud_usage to authenticated;
