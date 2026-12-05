drop policy if exists business_workspaces_read_member on public.configkit_business_workspaces;
drop policy if exists business_workspaces_update_admin on public.configkit_business_workspaces;
drop policy if exists business_tasks_insert_member on public.configkit_business_workspace_tasks;
drop policy if exists business_tasks_update_creator_or_admin on public.configkit_business_workspace_tasks;
drop policy if exists business_tasks_delete_creator_or_admin on public.configkit_business_workspace_tasks;

create policy business_workspaces_read_member
on public.configkit_business_workspaces for select to authenticated
using (private.configkit_business_is_member(id));

create policy business_workspaces_update_admin
on public.configkit_business_workspaces for update to authenticated
using (private.configkit_business_is_admin(id))
with check (private.configkit_business_is_admin(id));

create policy business_tasks_insert_contributor
on public.configkit_business_workspace_tasks for insert to authenticated
with check (
  created_by = (select auth.uid())
  and private.configkit_business_workspace_role(workspace_id) in ('owner','admin','manager','member')
);

create policy business_tasks_update_contributor
on public.configkit_business_workspace_tasks for update to authenticated
using (
  private.configkit_business_workspace_role(workspace_id) in ('owner','admin','manager','member')
  and (created_by = (select auth.uid()) or private.configkit_business_is_admin(workspace_id))
)
with check (
  private.configkit_business_workspace_role(workspace_id) in ('owner','admin','manager','member')
  and (created_by = (select auth.uid()) or private.configkit_business_is_admin(workspace_id))
);

create policy business_tasks_delete_contributor
on public.configkit_business_workspace_tasks for delete to authenticated
using (
  private.configkit_business_workspace_role(workspace_id) in ('owner','admin','manager','member')
  and (created_by = (select auth.uid()) or private.configkit_business_is_admin(workspace_id))
);
