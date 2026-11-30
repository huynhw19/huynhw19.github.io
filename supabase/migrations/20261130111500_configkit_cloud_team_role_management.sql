drop policy if exists cloud_members_select_self_or_owner on public.configkit_cloud_workspace_members;
create policy cloud_members_select_self_or_admin on public.configkit_cloud_workspace_members for select to authenticated using(user_id=(select auth.uid()) or private.configkit_cloud_is_member(workspace_id,array['owner','admin']));
drop policy if exists cloud_members_insert_initial_owner on public.configkit_cloud_workspace_members;
drop policy if exists cloud_members_insert_owner_admin on public.configkit_cloud_workspace_members;
create policy cloud_members_insert_owner_admin on public.configkit_cloud_workspace_members for insert to authenticated with check ((role='owner' and user_id=(select auth.uid()) and private.configkit_cloud_is_owner(workspace_id)) or (role<>'owner' and private.configkit_cloud_is_member(workspace_id,array['owner','admin'])));
create policy cloud_members_update_roles on public.configkit_cloud_workspace_members for update to authenticated using(role<>'owner' and private.configkit_cloud_is_member(workspace_id,array['owner','admin'])) with check(role<>'owner' and private.configkit_cloud_is_member(workspace_id,array['owner','admin']));
drop policy if exists cloud_members_delete_self_or_owner on public.configkit_cloud_workspace_members;
create policy cloud_members_delete_admin on public.configkit_cloud_workspace_members for delete to authenticated using(role<>'owner' and private.configkit_cloud_is_member(workspace_id,array['owner','admin']));
