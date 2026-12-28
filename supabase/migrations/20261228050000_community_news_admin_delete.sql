create or replace function public.configkit_admin_delete_announcement(p_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid := auth.uid(); v_ok boolean := false; v_before jsonb;
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 select (v_uid = 'dc7d85d3-e40c-4002-87ea-8df7f904a3ed'::uuid) or exists(select 1 from public.configkit_admin_roles r where r.user_id=v_uid and r.role='admin') into v_ok;
 if not coalesce(v_ok,false) then raise exception 'Administrator access required'; end if;
 select to_jsonb(a) into v_before from public.configkit_announcements a where a.id=p_id for update;
 if v_before is null then raise exception 'Community news item not found'; end if;
 delete from public.configkit_announcements where id=p_id;
 insert into public.configkit_admin_audit_logs(actor_id,action,entity_type,entity_id,note,before_data,after_data) values(v_uid,'delete_community_news','announcement',p_id,'Community news item permanently deleted',v_before,jsonb_build_object('deleted',true));
 return jsonb_build_object('ok',true,'deleted_id',p_id);
end;
$function$;
revoke all on function public.configkit_admin_delete_announcement(uuid) from public;
revoke all on function public.configkit_admin_delete_announcement(uuid) from anon;
grant execute on function public.configkit_admin_delete_announcement(uuid) to authenticated;