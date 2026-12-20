create table if not exists public.configkit_identity_email_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists configkit_identity_email_codes_user_session_created on public.configkit_identity_email_codes(user_id,session_id,created_at desc);
alter table public.configkit_identity_email_codes enable row level security;
revoke all on public.configkit_identity_email_codes from anon,authenticated;
grant all on public.configkit_identity_email_codes to service_role;
create or replace function public.issue_configkit_identity_email_code(p_user_id uuid,p_session_id uuid,p_code_hash text)
returns boolean language plpgsql security definer set search_path='' as $$
declare sent_count integer;
begin
 if p_user_id is null or p_session_id is null or p_code_hash !~ '^[0-9a-f]{64}$' then return false; end if;
 select count(*) into sent_count from public.configkit_identity_email_codes where user_id=p_user_id and session_id=p_session_id and created_at>now()-interval '15 minutes';
 if sent_count>=3 then return false; end if;
 update public.configkit_identity_email_codes set used_at=coalesce(used_at,now()) where user_id=p_user_id and session_id=p_session_id and used_at is null;
 insert into public.configkit_identity_email_codes(user_id,session_id,code_hash,expires_at) values(p_user_id,p_session_id,p_code_hash,now()+interval '10 minutes');
 return true;
end; $$;
revoke all on function public.issue_configkit_identity_email_code(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.issue_configkit_identity_email_code(uuid,uuid,text) to service_role;
create or replace function public.verify_configkit_identity_email_code(p_user_id uuid,p_session_id uuid,p_code_hash text)
returns text language plpgsql security definer set search_path='' as $$
declare rec public.configkit_identity_email_codes%rowtype;
begin
 if p_user_id is null or p_session_id is null or p_code_hash !~ '^[0-9a-f]{64}$' then return 'invalid'; end if;
 select * into rec from public.configkit_identity_email_codes where user_id=p_user_id and session_id=p_session_id and used_at is null and expires_at>now() order by created_at desc limit 1 for update;
 if not found then return 'invalid'; end if;
 if rec.attempts>=5 then return 'rate_limited'; end if;
 update public.configkit_identity_email_codes set attempts=attempts+1 where id=rec.id;
 if rec.code_hash<>p_code_hash then return 'invalid'; end if;
 update public.configkit_identity_email_codes set used_at=now() where id=rec.id and used_at is null;
 return 'success';
end; $$;
revoke all on function public.verify_configkit_identity_email_code(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.verify_configkit_identity_email_code(uuid,uuid,text) to service_role;
create or replace function public.create_email_verified_session(p_user_id uuid,p_session_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if current_user not in ('service_role','postgres') then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_user_id is null or p_session_id is null then return false; end if;
 insert into private.recovery_verified_sessions(session_id,user_id,verified_at,expires_at) values(p_session_id,p_user_id,pg_catalog.now(),pg_catalog.now()+interval '8 hours')
 on conflict(session_id) do update set user_id=excluded.user_id,verified_at=excluded.verified_at,expires_at=excluded.expires_at;
 return true;
end; $$;
revoke all on function public.create_email_verified_session(uuid,uuid) from public,anon,authenticated;
grant execute on function public.create_email_verified_session(uuid,uuid) to service_role;
