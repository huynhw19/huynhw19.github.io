drop policy if exists drive_items_delete_workspace_admin on public.drive_items;
create policy drive_items_delete_workspace_owner_or_uploader on public.drive_items for delete to authenticated using(
 workspace_id is not null
 and private.configkit_cloud_is_member(workspace_id)
 and (user_id=(select auth.uid()) or private.configkit_cloud_is_member(workspace_id,array['owner','admin']))
);