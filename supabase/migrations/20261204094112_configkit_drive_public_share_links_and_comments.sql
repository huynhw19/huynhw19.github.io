create table if not exists private.drive_public_shares (
 id uuid primary key default gen_random_uuid(),
 document_id uuid not null unique references public.drive_documents(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
 allow_comments boolean not null default true,
 expires_at timestamptz,
 revoked_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table private.drive_public_shares enable row level security;
revoke all on private.drive_public_shares from public, anon, authenticated;

create table if not exists private.drive_public_share_comments (
 id uuid primary key default gen_random_uuid(),
 share_id uuid not null references private.drive_public_shares(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 parent_id uuid references private.drive_public_share_comments(id) on delete cascade,
 body text not null check (char_length(body) between 1 and 2000),
 anchor_text text check (anchor_text is null or char_length(anchor_text) <= 300),
 is_resolved boolean not null default false,
 resolved_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table private.drive_public_share_comments enable row level security;
revoke all on private.drive_public_share_comments from public, anon, authenticated;
create index if not exists drive_public_share_comments_share_created_idx on private.drive_public_share_comments(share_id,created_at asc);
create index if not exists drive_public_share_comments_user_created_idx on private.drive_public_share_comments(user_id,created_at desc);

create or replace function public.configkit_drive_create_public_share(p_document_id uuid,p_token_hash text,p_allow_comments boolean default true)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner uuid;
begin
 if auth.uid() is null then raise exception 'Sign in to create a share link'; end if;
 if (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit account session is required'; end if;
 if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid share token'; end if;
 select d.owner_id into v_owner from public.drive_documents d where d.id=p_document_id and d.document_type in ('document','note','presentation','spreadsheet');
 if v_owner is null or v_owner<>auth.uid() then raise exception 'Only the document owner can create a public link'; end if;
 insert into private.drive_public_shares(document_id,owner_id,token_hash,allow_comments,expires_at,revoked_at,updated_at)
 values(p_document_id,auth.uid(),p_token_hash,coalesce(p_allow_comments,true),null,null,now())
 on conflict(document_id) do update set owner_id=excluded.owner_id,token_hash=excluded.token_hash,allow_comments=excluded.allow_comments,expires_at=null,revoked_at=null,updated_at=now();
 return jsonb_build_object('shared',true,'allow_comments',coalesce(p_allow_comments,true));
end; $$;

create or replace function public.configkit_drive_revoke_public_share(p_document_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit account session is required'; end if;
 update private.drive_public_shares set revoked_at=now(),updated_at=now() where document_id=p_document_id and owner_id=auth.uid() and revoked_at is null;
 return jsonb_build_object('revoked',found);
end; $$;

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
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'parent_id',c.parent_id,'body',c.body,'anchor_text',c.anchor_text,'is_resolved',c.is_resolved,'created_at',c.created_at,'updated_at',c.updated_at,'author_label',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),'ConfigKit member')) order by c.created_at asc),'[]'::jsonb)
 into v_comments from private.drive_public_share_comments c join auth.users u on u.id=c.user_id where c.share_id=v_share.id;
 return jsonb_build_object('share_id',v_share.id,'title',v_doc.title,'document_type',v_doc.document_type,'content',v_doc.content,'updated_at',v_doc.updated_at,'allow_comments',v_share.allow_comments,'comments',v_comments);
end; $$;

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
 if p_parent_id is not null and not exists(select 1 from private.drive_public_share_comments c where c.id=p_parent_id and c.share_id=v_share.id) then raise exception 'The comment thread was not found'; end if;
 select count(*) into v_recent from private.drive_public_share_comments c where c.user_id=auth.uid() and c.created_at>now()-interval '5 minutes';
 if v_recent>=12 then raise exception 'Comment limit reached. Please try again in a few minutes'; end if;
 insert into private.drive_public_share_comments(share_id,user_id,parent_id,body,anchor_text) values(v_share.id,auth.uid(),p_parent_id,trim(p_body),nullif(trim(p_anchor_text),'')) returning id into v_id;
 return jsonb_build_object('created',true,'comment_id',v_id);
end; $$;

create or replace function public.configkit_drive_update_share_comment(p_token_hash text,p_comment_id uuid,p_body text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_share private.drive_public_shares%rowtype;
begin
 if auth.uid() is null or (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit account session is required'; end if;
 if p_body is null or char_length(trim(p_body))<1 or char_length(p_body)>2000 then raise exception 'Comments must be between 1 and 2000 characters'; end if;
 select * into v_share from private.drive_public_shares s where s.token_hash=p_token_hash and s.revoked_at is null and (s.expires_at is null or s.expires_at>now());
 if not found then raise exception 'This share link is unavailable'; end if;
 update private.drive_public_share_comments c set body=trim(p_body),updated_at=now() where c.id=p_comment_id and c.share_id=v_share.id and c.user_id=auth.uid() and c.created_at>now()-interval '30 minutes';
 if not found then raise exception 'You can edit your own comments for 30 minutes after posting'; end if;
 return jsonb_build_object('updated',true);
end; $$;

create or replace function public.configkit_drive_delete_share_comment(p_token_hash text,p_comment_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_share private.drive_public_shares%rowtype; v_owner uuid;
begin
 if auth.uid() is null or (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit account session is required'; end if;
 select * into v_share from private.drive_public_shares s where s.token_hash=p_token_hash and s.revoked_at is null and (s.expires_at is null or s.expires_at>now());
 if not found then raise exception 'This share link is unavailable'; end if;
 select d.owner_id into v_owner from public.drive_documents d where d.id=v_share.document_id;
 delete from private.drive_public_share_comments c where c.id=p_comment_id and c.share_id=v_share.id and (c.user_id=auth.uid() or v_owner=auth.uid());
 if not found then raise exception 'You can only remove your own comment'; end if;
 return jsonb_build_object('deleted',true);
end; $$;

create or replace function public.configkit_drive_resolve_share_comment(p_token_hash text,p_comment_id uuid,p_resolved boolean default true)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_share private.drive_public_shares%rowtype; v_owner uuid;
begin
 if auth.uid() is null or (auth.jwt()->>'client_id') is not null or not private.email_2fa_access_allowed() then raise exception 'A verified ConfigKit account session is required'; end if;
 select * into v_share from private.drive_public_shares s where s.token_hash=p_token_hash and s.revoked_at is null and (s.expires_at is null or s.expires_at>now());
 if not found then raise exception 'This share link is unavailable'; end if;
 select d.owner_id into v_owner from public.drive_documents d where d.id=v_share.document_id;
 if v_owner<>auth.uid() then raise exception 'Only the document owner can resolve comment threads'; end if;
 update private.drive_public_share_comments c set is_resolved=coalesce(p_resolved,true),resolved_by=case when coalesce(p_resolved,true) then auth.uid() else null end,updated_at=now() where c.id=p_comment_id and c.share_id=v_share.id;
 if not found then raise exception 'Comment thread not found'; end if;
 return jsonb_build_object('updated',true,'resolved',coalesce(p_resolved,true));
end; $$;

revoke all on function public.configkit_drive_create_public_share(uuid,text,boolean) from public,anon;
revoke all on function public.configkit_drive_revoke_public_share(uuid) from public,anon;
revoke all on function public.configkit_drive_get_shared_document(text) from public;
revoke all on function public.configkit_drive_add_share_comment(text,text,uuid,text) from public,anon;
revoke all on function public.configkit_drive_update_share_comment(text,uuid,text) from public,anon;
revoke all on function public.configkit_drive_delete_share_comment(text,uuid) from public,anon;
revoke all on function public.configkit_drive_resolve_share_comment(text,uuid,boolean) from public,anon;
grant execute on function public.configkit_drive_create_public_share(uuid,text,boolean) to authenticated;
grant execute on function public.configkit_drive_revoke_public_share(uuid) to authenticated;
grant execute on function public.configkit_drive_get_shared_document(text) to anon,authenticated;
grant execute on function public.configkit_drive_add_share_comment(text,text,uuid,text) to authenticated;
grant execute on function public.configkit_drive_update_share_comment(text,uuid,text) to authenticated;
grant execute on function public.configkit_drive_delete_share_comment(text,uuid) to authenticated;
grant execute on function public.configkit_drive_resolve_share_comment(text,uuid,boolean) to authenticated;
