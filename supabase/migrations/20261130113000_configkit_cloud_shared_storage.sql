insert into storage.buckets(id,name,public,file_size_limit) values('configkit-cloud-files','configkit-cloud-files',false,52428800) on conflict(id) do update set public=false,file_size_limit=52428800;
create or replace function private.configkit_cloud_storage_member(p_name text,p_roles text[] default null) returns boolean language plpgsql stable security invoker set search_path='' as $$
declare v_workspace text;
begin
 v_workspace := (storage.foldername(p_name))[1];
 if v_workspace is null or v_workspace !~ '^[0-9a-fA-F-]{36}$' then return false; end if;
 return private.configkit_cloud_is_member(v_workspace::uuid,p_roles);
end;
$$;
revoke all on function private.configkit_cloud_storage_member(text,text[]) from public;
grant execute on function private.configkit_cloud_storage_member(text,text[]) to authenticated;
create policy cloud_files_select_member on storage.objects for select to authenticated using(bucket_id='configkit-cloud-files' and private.configkit_cloud_storage_member(name));
create policy cloud_files_insert_member on storage.objects for insert to authenticated with check(bucket_id='configkit-cloud-files' and (storage.foldername(name))[2]=(select auth.uid())::text and private.configkit_cloud_storage_member(name,array['owner','admin','developer']));
create policy cloud_files_update_owner on storage.objects for update to authenticated using(bucket_id='configkit-cloud-files' and private.configkit_cloud_storage_member(name) and ((storage.foldername(name))[2]=(select auth.uid())::text or private.configkit_cloud_storage_member(name,array['owner','admin']))) with check(bucket_id='configkit-cloud-files' and private.configkit_cloud_storage_member(name) and ((storage.foldername(name))[2]=(select auth.uid())::text or private.configkit_cloud_storage_member(name,array['owner','admin'])));
create policy cloud_files_delete_owner on storage.objects for delete to authenticated using(bucket_id='configkit-cloud-files' and private.configkit_cloud_storage_member(name) and ((storage.foldername(name))[2]=(select auth.uid())::text or private.configkit_cloud_storage_member(name,array['owner','admin'])));
