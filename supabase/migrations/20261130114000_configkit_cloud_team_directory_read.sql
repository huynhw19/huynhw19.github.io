drop policy if exists cloud_members_select_self_or_admin on public.configkit_cloud_workspace_members;
create policy cloud_members_select_workspace on public.configkit_cloud_workspace_members for select to authenticated using(user_id=(select auth.uid()) or private.configkit_cloud_is_member(workspace_id));
