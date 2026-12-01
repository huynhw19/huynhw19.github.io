-- ConfigKit Drive: live collaboration, individual sharing, AI analysis and verified-session enforcement.
alter table public.drive_documents add column if not exists revision bigint not null default 1;
alter table public.drive_item_shares add column if not exists shared_with_email text not null default '';
create index if not exists drive_item_shares_document_recipient_idx on public.drive_item_shares(drive_item_id,shared_with_user_id);

drop policy if exists drive_documents_select_shared on public.drive_documents;
create policy drive_documents_select_shared on public.drive_documents for select to authenticated using (
 exists(select 1 from public.drive_items i join public.drive_item_shares s on s.drive_item_id=i.id
  where i.document_id=drive_documents.id and s.shared_with_user_id=(select auth.uid())
  and (s.expires_at is null or s.expires_at>now()))
);
drop policy if exists drive_documents_update_shared_editor on public.drive_documents;
create policy drive_documents_update_shared_editor on public.drive_documents for update to authenticated
 using (exists(select 1 from public.drive_items i join public.drive_item_shares s on s.drive_item_id=i.id
  where i.document_id=drive_documents.id and s.shared_with_user_id=(select auth.uid()) and s.permission='editor'
  and (s.expires_at is null or s.expires_at>now())))
 with check (exists(select 1 from public.drive_items i join public.drive_item_shares s on s.drive_item_id=i.id
  where i.document_id=drive_documents.id and s.shared_with_user_id=(select auth.uid()) and s.permission='editor'
  and (s.expires_at is null or s.expires_at>now())));
drop policy if exists drive_items_select_shared on public.drive_items;
create policy drive_items_select_shared on public.drive_items for select to authenticated using (
 exists(select 1 from public.drive_item_shares s where s.drive_item_id=drive_items.id
  and s.shared_with_user_id=(select auth.uid()) and (s.expires_at is null or s.expires_at>now()))
);
drop policy if exists drive_items_update_shared_editor on public.drive_items;
create policy drive_items_update_shared_editor on public.drive_items for update to authenticated
 using (exists(select 1 from public.drive_item_shares s where s.drive_item_id=drive_items.id
  and s.shared_with_user_id=(select auth.uid()) and s.permission='editor' and (s.expires_at is null or s.expires_at>now())))
 with check (exists(select 1 from public.drive_item_shares s where s.drive_item_id=drive_items.id
  and s.shared_with_user_id=(select auth.uid()) and s.permission='editor' and (s.expires_at is null or s.expires_at>now())));

create or replace function private.configkit_drive_share_document(p_document_id uuid,p_email text,p_permission text default 'viewer')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner uuid; v_item uuid; v_recipient uuid; v_email text; v_workspace uuid;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit session is required'; end if;
 if p_permission not in ('viewer','editor') then raise exception 'Permission must be viewer or editor'; end if;
 v_email:=lower(trim(p_email));
 if v_email is null or length(v_email)<5 or length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid account email'; end if;
 select owner_id,workspace_id into v_owner,v_workspace from public.drive_documents where id=p_document_id;
 if v_owner is null or v_owner<>auth.uid() then raise exception 'Only the document owner can manage individual shares'; end if;
 if v_workspace is not null then raise exception 'Use workspace membership to share workspace documents'; end if;
 select id into v_item from public.drive_items where document_id=p_document_id and user_id=auth.uid() limit 1;
 if v_item is null then raise exception 'Drive file record not found'; end if;
 select id into v_recipient from auth.users where lower(email)=v_email and id<>auth.uid() limit 1;
 if v_recipient is null then raise exception 'No ConfigKit account was found for that email'; end if;
 insert into public.drive_item_shares(drive_item_id,owner_id,shared_with_user_id,shared_with_email,permission)
 values(v_item,auth.uid(),v_recipient,v_email,p_permission)
 on conflict(drive_item_id,shared_with_user_id) do update set permission=excluded.permission,shared_with_email=excluded.shared_with_email,expires_at=null;
 return jsonb_build_object('shared',true,'permission',p_permission,'email',v_email);
end $$;
revoke all on function private.configkit_drive_share_document(uuid,text,text) from public,anon;
grant execute on function private.configkit_drive_share_document(uuid,text,text) to authenticated;
create or replace function public.configkit_drive_share_document(p_document_id uuid,p_email text,p_permission text default 'viewer')
returns jsonb language sql security invoker set search_path=''
as $$ select private.configkit_drive_share_document(p_document_id,p_email,p_permission) $$;
revoke all on function public.configkit_drive_share_document(uuid,text,text) from public,anon;
grant execute on function public.configkit_drive_share_document(uuid,text,text) to authenticated;

create or replace function private.configkit_drive_share_item(p_drive_item_id uuid,p_email text,p_permission text default 'viewer')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner uuid; v_workspace uuid; v_recipient uuid; v_email text; v_type text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit session is required'; end if;
 if p_permission not in ('viewer','editor') then raise exception 'Permission must be viewer or editor'; end if;
 v_email:=lower(trim(p_email));
 if v_email is null or length(v_email)<5 or length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid account email'; end if;
 select user_id,workspace_id,item_type into v_owner,v_workspace,v_type from public.drive_items where id=p_drive_item_id;
 if v_owner is null or v_owner<>auth.uid() then raise exception 'Only the file owner can manage individual shares'; end if;
 if v_workspace is not null then raise exception 'Use workspace membership to share workspace files'; end if;
 if v_type<>'file' then raise exception 'Only files can be shared individually'; end if;
 select id into v_recipient from auth.users where lower(email)=v_email and id<>auth.uid() limit 1;
 if v_recipient is null then raise exception 'No ConfigKit account was found for that email'; end if;
 insert into public.drive_item_shares(drive_item_id,owner_id,shared_with_user_id,shared_with_email,permission)
 values(p_drive_item_id,auth.uid(),v_recipient,v_email,p_permission)
 on conflict(drive_item_id,shared_with_user_id) do update set permission=excluded.permission,shared_with_email=excluded.shared_with_email,expires_at=null;
 return jsonb_build_object('shared',true,'permission',p_permission,'email',v_email);
end $$;
revoke all on function private.configkit_drive_share_item(uuid,text,text) from public,anon;
grant execute on function private.configkit_drive_share_item(uuid,text,text) to authenticated;
create or replace function public.configkit_drive_share_item(p_drive_item_id uuid,p_email text,p_permission text default 'viewer')
returns jsonb language sql security invoker set search_path=''
as $$ select private.configkit_drive_share_item(p_drive_item_id,p_email,p_permission) $$;
revoke all on function public.configkit_drive_share_item(uuid,text,text) from public,anon;
grant execute on function public.configkit_drive_share_item(uuid,text,text) to authenticated;

drop policy if exists drive_document_versions_insert_editor on public.drive_document_versions;
create policy drive_document_versions_insert_editor on public.drive_document_versions for insert to authenticated with check (
 owner_id=(select auth.uid()) and exists(select 1 from public.drive_documents d where d.id=document_id and (
  d.owner_id=(select auth.uid()) or (d.workspace_id is not null and private.configkit_cloud_is_member(d.workspace_id,array['owner','admin','developer']))
  or exists(select 1 from public.drive_items i join public.drive_item_shares s on s.drive_item_id=i.id where i.document_id=d.id
   and s.shared_with_user_id=(select auth.uid()) and s.permission='editor' and (s.expires_at is null or s.expires_at>now()))
 ))
);
drop policy if exists drive_doc_versions_delete_owner on public.drive_document_versions;
create policy drive_doc_versions_delete_owner on public.drive_document_versions for delete to authenticated using (
 owner_id=(select auth.uid()) and exists(select 1 from public.drive_documents d where d.id=document_id
  and (d.owner_id=(select auth.uid()) or (d.workspace_id is not null and private.configkit_cloud_is_member(d.workspace_id,array['owner','admin']))))
);

do $$
declare t text;
begin
 foreach t in array array['drive_documents','drive_document_versions','drive_item_shares','drive_activity','drive_item_versions'] loop
  execute format('drop policy if exists %I on public.%I',t||'_enforce_verified_human_session',t);
  execute format('create policy %I on public.%I as restrictive for all to authenticated using ((auth.jwt()->>''client_id'') is null and (select private.email_2fa_access_allowed())) with check ((auth.jwt()->>''client_id'') is null and (select private.email_2fa_access_allowed()))',t||'_enforce_verified_human_session',t);
 end loop;
end $$;
drop policy if exists drive_items_enforce_verified_human_session on public.drive_items;
create policy drive_items_enforce_verified_human_session on public.drive_items as restrictive for all to authenticated
 using ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()))
 with check ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed()));
drop policy if exists drive_storage_enforce_verified_human_session on storage.objects;
create policy drive_storage_enforce_verified_human_session on storage.objects as restrictive for all to authenticated
 using (bucket_id not in ('configkit-drive-files','configkit-cloud-files') or ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed())))
 with check (bucket_id not in ('configkit-drive-files','configkit-cloud-files') or ((auth.jwt()->>'client_id') is null and (select private.email_2fa_access_allowed())));

do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='drive_documents') then
  alter publication supabase_realtime add table public.drive_documents;
 end if;
end $$;
drop policy if exists drive_realtime_select_document_collaborators on realtime.messages;
create policy drive_realtime_select_document_collaborators on realtime.messages for select to authenticated using (
 extension in ('broadcast','presence') and (auth.jwt()->>'client_id') is null
 and (select private.email_2fa_access_allowed()) and split_part(realtime.topic(),':',1)='drive-doc'
 and split_part(realtime.topic(),':',2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and exists(select 1 from public.drive_documents d where d.id::text=split_part(realtime.topic(),':',2))
);
drop policy if exists drive_realtime_insert_document_collaborators on realtime.messages;
create policy drive_realtime_insert_document_collaborators on realtime.messages for insert to authenticated with check (
 extension='presence' and (auth.jwt()->>'client_id') is null
 and (select private.email_2fa_access_allowed()) and split_part(realtime.topic(),':',1)='drive-doc'
 and split_part(realtime.topic(),':',2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and exists(select 1 from public.drive_documents d where d.id::text=split_part(realtime.topic(),':',2))
);


-- Generic individual file sharing (document sharing remains available through the document wrapper).
create or replace function private.configkit_drive_share_item(p_drive_item_id uuid,p_email text,p_permission text default 'viewer')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner uuid; v_workspace uuid; v_recipient uuid; v_email text; v_type text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit session is required'; end if;
 if p_permission not in ('viewer','editor') then raise exception 'Permission must be viewer or editor'; end if;
 v_email:=lower(trim(p_email));
 if v_email is null or length(v_email)<5 or length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Enter a valid account email'; end if;
 select user_id,workspace_id,item_type into v_owner,v_workspace,v_type from public.drive_items where id=p_drive_item_id;
 if v_owner is null or v_owner<>auth.uid() then raise exception 'Only the file owner can manage individual shares'; end if;
 if v_workspace is not null then raise exception 'Use workspace membership to share workspace files'; end if;
 if v_type<>'file' then raise exception 'Only files can be shared individually'; end if;
 select id into v_recipient from auth.users where lower(email)=v_email and id<>auth.uid() limit 1;
 if v_recipient is null then raise exception 'No ConfigKit account was found for that email'; end if;
 insert into public.drive_item_shares(drive_item_id,owner_id,shared_with_user_id,shared_with_email,permission)
 values(p_drive_item_id,auth.uid(),v_recipient,v_email,p_permission)
 on conflict(drive_item_id,shared_with_user_id) do update set permission=excluded.permission,shared_with_email=excluded.shared_with_email,expires_at=null;
 return jsonb_build_object('shared',true,'permission',p_permission,'email',v_email);
end $$;
revoke all on function private.configkit_drive_share_item(uuid,text,text) from public,anon;
grant execute on function private.configkit_drive_share_item(uuid,text,text) to authenticated;
create or replace function public.configkit_drive_share_item(p_drive_item_id uuid,p_email text,p_permission text default 'viewer')
returns jsonb language sql security invoker set search_path=''
as $$ select private.configkit_drive_share_item(p_drive_item_id,p_email,p_permission) $$;
revoke all on function public.configkit_drive_share_item(uuid,text,text) from public,anon;
grant execute on function public.configkit_drive_share_item(uuid,text,text) to authenticated;

-- Cache JWT and session predicates once per statement in restrictive policies.
drop policy if exists drive_items_enforce_verified_human_session on public.drive_items;
create policy drive_items_enforce_verified_human_session on public.drive_items as restrictive for all to authenticated
 using (((select auth.jwt())->>'client_id') is null and (select private.email_2fa_access_allowed()))
 with check (((select auth.jwt())->>'client_id') is null and (select private.email_2fa_access_allowed()));
do $$ declare t text; begin
 foreach t in array array['drive_documents','drive_document_versions','drive_item_shares','drive_activity','drive_item_versions'] loop
  execute format('drop policy if exists %I on public.%I',t||'_enforce_verified_human_session',t);
  execute format('create policy %I on public.%I as restrictive for all to authenticated using (((select auth.jwt())->>''client_id'') is null and (select private.email_2fa_access_allowed())) with check (((select auth.jwt())->>''client_id'') is null and (select private.email_2fa_access_allowed()))',t||'_enforce_verified_human_session',t);
 end loop;
end $$;
drop policy if exists drive_storage_enforce_verified_human_session on storage.objects;
create policy drive_storage_enforce_verified_human_session on storage.objects as restrictive for all to authenticated
 using (bucket_id not in ('configkit-drive-files','configkit-cloud-files') or (((select auth.jwt())->>'client_id') is null and (select private.email_2fa_access_allowed())))
 with check (bucket_id not in ('configkit-drive-files','configkit-cloud-files') or (((select auth.jwt())->>'client_id') is null and (select private.email_2fa_access_allowed())));
drop policy if exists drive_realtime_select_document_collaborators on realtime.messages;
create policy drive_realtime_select_document_collaborators on realtime.messages for select to authenticated using (
 extension in ('broadcast','presence') and ((select auth.jwt())->>'client_id') is null
 and (select private.email_2fa_access_allowed()) and split_part(realtime.topic(),':',1)='drive-doc'
 and split_part(realtime.topic(),':',2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and exists(select 1 from public.drive_documents d where d.id::text=split_part(realtime.topic(),':',2))
);
drop policy if exists drive_realtime_insert_document_collaborators on realtime.messages;
create policy drive_realtime_insert_document_collaborators on realtime.messages for insert to authenticated with check (
 extension='presence' and ((select auth.jwt())->>'client_id') is null
 and (select private.email_2fa_access_allowed()) and split_part(realtime.topic(),':',1)='drive-doc'
 and split_part(realtime.topic(),':',2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 and exists(select 1 from public.drive_documents d where d.id::text=split_part(realtime.topic(),':',2))
);
create index if not exists drive_activity_document_id_idx on public.drive_activity(document_id);
create index if not exists drive_activity_drive_item_id_idx on public.drive_activity(drive_item_id);
create index if not exists drive_document_versions_owner_id_idx on public.drive_document_versions(owner_id);
create index if not exists drive_item_shares_owner_id_idx on public.drive_item_shares(owner_id);
create index if not exists drive_item_versions_user_id_idx on public.drive_item_versions(user_id);
