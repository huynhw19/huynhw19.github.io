-- Matterport Studio cloud projects, role-based collaboration and private user notes.
create table if not exists public.matterport_projects (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 1 and 100),
 model_id text not null check (char_length(model_id) between 6 and 80 and model_id ~ '^[A-Za-z0-9_-]+$'),
 category text not null default 'Other' check (category in ('Homes','Commercial','Hospitality','Education','Other')),
 tags text[] not null default '{}'::text[] check (cardinality(tags)<=10),
 description text not null default '' check (char_length(description)<=500),
 visibility text not null default 'private' check (visibility in ('private','public')),
 featured boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists matterport_projects_owner_updated_idx on public.matterport_projects(owner_id,updated_at desc);
create index if not exists matterport_projects_public_updated_idx on public.matterport_projects(updated_at desc) where visibility='public';
create index if not exists matterport_projects_model_id_idx on public.matterport_projects(model_id);
create table if not exists public.matterport_project_members (
 project_id uuid not null references public.matterport_projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('viewer','editor')),
 invited_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 primary key(project_id,user_id)
);
create index if not exists matterport_project_members_user_idx on public.matterport_project_members(user_id,project_id);
create table if not exists public.matterport_project_comments (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.matterport_projects(id) on delete cascade,
 author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists matterport_project_comments_project_idx on public.matterport_project_comments(project_id,created_at);
create table if not exists public.matterport_project_notes (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.matterport_projects(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 body text not null default '' check(char_length(body)<=3000),
 updated_at timestamptz not null default now(),
 unique(project_id,user_id)
);
create index if not exists matterport_project_notes_user_idx on public.matterport_project_notes(user_id,project_id);
create table if not exists public.matterport_project_favourites (
 project_id uuid not null references public.matterport_projects(id) on delete cascade,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(project_id,user_id)
);
create table if not exists public.matterport_project_activity (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.matterport_projects(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 event_type text not null check(event_type in ('created','updated','shared','commented','favourited')),
 summary text not null check(char_length(summary) between 1 and 180),
 created_at timestamptz not null default now()
);
create index if not exists matterport_project_activity_project_idx on public.matterport_project_activity(project_id,created_at desc);

create or replace function private.matterport_project_is_owner(p_project_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and exists(select 1 from public.matterport_projects p where p.id=p_project_id and p.owner_id=auth.uid()) $$;
create or replace function private.matterport_project_can_access(p_project_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and (exists(select 1 from public.matterport_projects p where p.id=p_project_id and p.owner_id=auth.uid()) or exists(select 1 from public.matterport_project_members m where m.project_id=p_project_id and m.user_id=auth.uid())) $$;
create or replace function private.matterport_project_can_edit(p_project_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and (exists(select 1 from public.matterport_projects p where p.id=p_project_id and p.owner_id=auth.uid()) or exists(select 1 from public.matterport_project_members m where m.project_id=p_project_id and m.user_id=auth.uid() and m.role='editor')) $$;
revoke all on function private.matterport_project_is_owner(uuid) from public,anon;
revoke all on function private.matterport_project_can_access(uuid) from public,anon;
revoke all on function private.matterport_project_can_edit(uuid) from public,anon;
grant execute on function private.matterport_project_is_owner(uuid) to authenticated;
grant execute on function private.matterport_project_can_access(uuid) to authenticated;
grant execute on function private.matterport_project_can_edit(uuid) to authenticated;

alter table public.matterport_projects enable row level security;
alter table public.matterport_project_members enable row level security;
alter table public.matterport_project_comments enable row level security;
alter table public.matterport_project_notes enable row level security;
alter table public.matterport_project_favourites enable row level security;
alter table public.matterport_project_activity enable row level security;

drop policy if exists matterport_projects_read on public.matterport_projects;
create policy matterport_projects_read on public.matterport_projects for select to anon,authenticated using (visibility='public' or (select private.matterport_project_can_access(id)));
drop policy if exists matterport_projects_insert on public.matterport_projects;
create policy matterport_projects_insert on public.matterport_projects for insert to authenticated with check (owner_id=(select auth.uid()) and (auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists matterport_projects_update on public.matterport_projects;
create policy matterport_projects_update on public.matterport_projects for update to authenticated using ((select private.matterport_project_can_edit(id)) and (auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed())) with check ((select private.matterport_project_can_edit(id)) and (auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists matterport_projects_delete on public.matterport_projects;
create policy matterport_projects_delete on public.matterport_projects for delete to authenticated using ((select private.matterport_project_is_owner(id)) and (auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists matterport_members_read on public.matterport_project_members;
create policy matterport_members_read on public.matterport_project_members for select to authenticated using (user_id=(select auth.uid()) or (select private.matterport_project_is_owner(project_id)));
drop policy if exists matterport_members_delete on public.matterport_project_members;
create policy matterport_members_delete on public.matterport_project_members for delete to authenticated using ((select private.matterport_project_is_owner(project_id)) and (auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists matterport_comments_read on public.matterport_project_comments;
create policy matterport_comments_read on public.matterport_project_comments for select to authenticated using ((select private.matterport_project_can_access(project_id)));
drop policy if exists matterport_comments_insert on public.matterport_project_comments;
create policy matterport_comments_insert on public.matterport_project_comments for insert to authenticated with check (author_id=(select auth.uid()) and (select private.matterport_project_can_access(project_id)) and (auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists matterport_comments_update on public.matterport_project_comments;
create policy matterport_comments_update on public.matterport_project_comments for update to authenticated using (author_id=(select auth.uid()) and (select private.matterport_project_can_access(project_id))) with check (author_id=(select auth.uid()) and (select private.matterport_project_can_access(project_id)));
drop policy if exists matterport_comments_delete on public.matterport_project_comments;
create policy matterport_comments_delete on public.matterport_project_comments for delete to authenticated using (author_id=(select auth.uid()) or (select private.matterport_project_is_owner(project_id)));
drop policy if exists matterport_notes_owner on public.matterport_project_notes;
create policy matterport_notes_owner on public.matterport_project_notes for all to authenticated using (user_id=(select auth.uid()) and (select private.matterport_project_can_access(project_id))) with check (user_id=(select auth.uid()) and (select private.matterport_project_can_access(project_id)) and (auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists matterport_favourites_owner on public.matterport_project_favourites;
create policy matterport_favourites_owner on public.matterport_project_favourites for all to authenticated using (user_id=(select auth.uid()) and (select private.matterport_project_can_access(project_id))) with check (user_id=(select auth.uid()) and (select private.matterport_project_can_access(project_id)) and (auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists matterport_activity_read on public.matterport_project_activity;
create policy matterport_activity_read on public.matterport_project_activity for select to authenticated using ((select private.matterport_project_can_access(project_id)));
drop policy if exists matterport_activity_insert on public.matterport_project_activity;
create policy matterport_activity_insert on public.matterport_project_activity for insert to authenticated with check (actor_id=(select auth.uid()) and (select private.matterport_project_can_access(project_id)));

create or replace function private.matterport_share_project(p_project_id uuid,p_email text,p_role text default 'viewer')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_recipient uuid; v_email text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit session is required'; end if;
 if p_role not in ('viewer','editor') then raise exception 'Role must be viewer or editor'; end if;
 if not private.matterport_project_is_owner(p_project_id) then raise exception 'Only the project owner can manage collaborators'; end if;
 v_email:=lower(trim(p_email));
 if v_email is null or length(v_email)<5 or length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid ConfigKit account email'; end if;
 select id into v_recipient from auth.users where lower(email)=v_email and id<>auth.uid() limit 1;
 if v_recipient is null then raise exception 'No existing ConfigKit account was found for that email'; end if;
 insert into public.matterport_project_members(project_id,user_id,role,invited_by) values(p_project_id,v_recipient,p_role,auth.uid())
 on conflict(project_id,user_id) do update set role=excluded.role,invited_by=excluded.invited_by;
 insert into public.matterport_project_activity(project_id,actor_id,event_type,summary) values(p_project_id,auth.uid(),'shared','Updated project access for a collaborator');
 return jsonb_build_object('shared',true,'role',p_role);
end $$;
revoke all on function private.matterport_share_project(uuid,text,text) from public,anon;
grant execute on function private.matterport_share_project(uuid,text,text) to authenticated;
create or replace function public.matterport_share_project(p_project_id uuid,p_email text,p_role text default 'viewer')
returns jsonb language sql security invoker set search_path=''
as $$ select private.matterport_share_project(p_project_id,p_email,p_role) $$;
revoke all on function public.matterport_share_project(uuid,text,text) from public,anon;
grant execute on function public.matterport_share_project(uuid,text,text) to authenticated;

grant select on public.matterport_projects to anon,authenticated;
grant insert(name,model_id,category,tags,description,visibility,featured) on public.matterport_projects to authenticated;
grant update(name,model_id,category,tags,description,visibility,featured) on public.matterport_projects to authenticated;
grant delete on public.matterport_projects to authenticated;
grant select,delete on public.matterport_project_members to authenticated;
grant select,insert,update,delete on public.matterport_project_comments to authenticated;
grant select,insert,update,delete on public.matterport_project_notes to authenticated;
grant select,insert,delete on public.matterport_project_favourites to authenticated;
grant select,insert on public.matterport_project_activity to authenticated;

do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='matterport_projects') then alter publication supabase_realtime add table public.matterport_projects; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='matterport_project_comments') then alter publication supabase_realtime add table public.matterport_project_comments; end if;
end $$;