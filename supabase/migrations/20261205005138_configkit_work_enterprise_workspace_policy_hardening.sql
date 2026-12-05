drop policy if exists business_workspaces_insert_owner on public.configkit_business_workspaces;
drop policy if exists business_members_insert_owner_or_admin on public.configkit_business_workspace_members;
drop policy if exists business_members_update_admin on public.configkit_business_workspace_members;
drop policy if exists business_members_delete_admin on public.configkit_business_workspace_members;
drop policy if exists business_tasks_update_creator_or_admin on public.configkit_business_workspace_tasks;

create policy business_members_insert_owner_or_admin on public.configkit_business_workspace_members for insert to authenticated
with check (
  (user_id = (select auth.uid()) and role = 'owner' and exists (
    select 1 from public.configkit_business_workspaces w where w.id = workspace_id and w.owner_id = (select auth.uid())
  ))
  or (private.configkit_business_workspace_role(workspace_id) = 'owner' and role <> 'owner')
  or (private.configkit_business_workspace_role(workspace_id) = 'admin' and role in ('member','viewer'))
);
create policy business_members_update_owner on public.configkit_business_workspace_members for update to authenticated
using (private.configkit_business_workspace_role(workspace_id) = 'owner' and user_id <> (select auth.uid()) and role <> 'owner')
with check (private.configkit_business_workspace_role(workspace_id) = 'owner' and user_id <> (select auth.uid()) and role <> 'owner');
create policy business_members_delete_owner on public.configkit_business_workspace_members for delete to authenticated
using (private.configkit_business_workspace_role(workspace_id) = 'owner' and user_id <> (select auth.uid()) and role <> 'owner');
create policy business_tasks_update_creator_or_admin on public.configkit_business_workspace_tasks for update to authenticated
using (private.configkit_business_is_member(workspace_id) and (created_by = (select auth.uid()) or private.configkit_business_is_admin(workspace_id)))
with check (private.configkit_business_is_member(workspace_id) and (created_by = (select auth.uid()) or private.configkit_business_is_admin(workspace_id)));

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
  if TG_OP = 'DELETE' then return OLD; end if;
  return NEW;
end;
$$;
revoke all on function private.configkit_business_audit_trigger() from public, anon, authenticated;

revoke insert,update,delete on public.configkit_business_workspaces from authenticated;
grant select on public.configkit_business_workspaces to authenticated;
grant update (name,description,settings,updated_at) on public.configkit_business_workspaces to authenticated;
revoke update on public.configkit_business_workspace_members from authenticated;
grant update (role,status,updated_at) on public.configkit_business_workspace_members to authenticated;
revoke update on public.configkit_business_workspace_tasks from authenticated;
grant update (title,description,status,priority,due_at,updated_at) on public.configkit_business_workspace_tasks to authenticated;
revoke update on public.configkit_business_workspace_projects from authenticated;
grant update (name,description,status,updated_at) on public.configkit_business_workspace_projects to authenticated;
revoke update on public.configkit_business_workspace_announcements from authenticated;
grant update (title,body,status,published_at,updated_at) on public.configkit_business_workspace_announcements to authenticated;
