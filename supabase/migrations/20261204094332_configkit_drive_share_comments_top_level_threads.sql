create or replace function public.configkit_drive_add_share_comment(p_token_hash text,p_body text,p_parent_id uuid default null,p_anchor_text text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_share private.drive_public_shares%rowtype; v_id uuid; v_recent integer;
begin
 if auth.uid() is null then raise exception 'Sign in to comment'; end if;
 if (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit account session is required to comment'; end if;
 if p_body is null or char_length(trim(p_body))<1 or char_length(p_body)>2000 then raise exception 'Comments must be between 1 and 2000 characters'; end if;
 if p_anchor_text is not null and char_length(p_anchor_text)>300 then raise exception 'Selected text is too long to attach'; end if;
 select * into v_share from private.drive_public_shares s where s.token_hash=p_token_hash and s.revoked_at is null and (s.expires_at is null or s.expires_at>now());
 if not found or not v_share.allow_comments then raise exception 'Comments are unavailable for this link'; end if;
 if p_parent_id is not null and not exists(select 1 from private.drive_public_share_comments c where c.id=p_parent_id and c.share_id=v_share.id and c.parent_id is null) then raise exception 'Reply to a top-level comment thread'; end if;
 select count(*) into v_recent from private.drive_public_share_comments c where c.user_id=auth.uid() and c.created_at>now()-interval '5 minutes';
 if v_recent>=12 then raise exception 'Comment limit reached. Please try again in a few minutes'; end if;
 insert into private.drive_public_share_comments(share_id,user_id,parent_id,body,anchor_text) values(v_share.id,auth.uid(),p_parent_id,trim(p_body),nullif(trim(p_anchor_text),'')) returning id into v_id;
 return jsonb_build_object('created',true,'comment_id',v_id);
end; $$;
revoke all on function public.configkit_drive_add_share_comment(text,text,uuid,text) from public,anon;
grant execute on function public.configkit_drive_add_share_comment(text,text,uuid,text) to authenticated;
