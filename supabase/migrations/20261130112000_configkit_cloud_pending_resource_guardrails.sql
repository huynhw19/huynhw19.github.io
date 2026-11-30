drop policy if exists cloud_deployments_insert_developer on public.configkit_cloud_deployments;
create policy cloud_deployments_insert_developer on public.configkit_cloud_deployments for insert to authenticated with check(created_by=(select auth.uid()) and status='queued' and deployment_url is null and build_log_url is null and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer']));
drop policy if exists cloud_domains_insert_developer on public.configkit_cloud_domains;
create policy cloud_domains_insert_developer on public.configkit_cloud_domains for insert to authenticated with check(created_by=(select auth.uid()) and status='pending' and verified_at is null and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer']));
drop policy if exists cloud_data_insert_developer on public.configkit_cloud_data_instances;
create policy cloud_data_insert_developer on public.configkit_cloud_data_instances for insert to authenticated with check(created_by=(select auth.uid()) and status='planned' and external_instance_id is null and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer']));
