create or replace function public.configkit_drive_get_shared_document(p_token_hash text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_share private.drive_public_shares%rowtype; v_doc record; v_comments jsonb;
begin
 if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'This share link is invalid or unavailable'; end if;
 select * into v_share from private.drive_public_shares s where s.token_hash=p_token_hash and s.revoked_at is null and (s.expires_at is null or s.expires_at>now());
 if not found then raise exception 'This share link is invalid, expired or has been revoked'; end if;
 select d.title,d.document_type,d.content,d.updated_at into v_doc from public.drive_documents d where d.id=v_share.document_id;
 if not found then raise exception 'The shared document is unavailable'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'parent_id',c.parent_id,'body',c.body,'anchor_text',c.anchor_text,'is_resolved',c.is_resolved,'created_at',c.created_at,'updated_at',c.updated_at,'is_mine',(auth.uid()=c.user_id),'author_label',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),'ConfigKit member')) order by c.created_at asc),'[]'::jsonb) into v_comments
 from private.drive_public_share_comments c join auth.users u on u.id=c.user_id where c.share_id=v_share.id;
 return jsonb_build_object('share_id',v_share.id,'title',v_doc.title,'document_type',v_doc.document_type,'content',v_doc.content,'updated_at',v_doc.updated_at,'allow_comments',v_share.allow_comments,'is_owner',(auth.uid()=v_share.owner_id),'comments',v_comments);
end; $$;
revoke all on function public.configkit_drive_get_shared_document(text) from public;
grant execute on function public.configkit_drive_get_shared_document(text) to anon,authenticated;
