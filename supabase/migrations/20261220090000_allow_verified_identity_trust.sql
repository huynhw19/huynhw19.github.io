-- Permit a device to be trusted only after fresh AAL2, email reauthentication, or recovery-code proof.
create or replace function public.trust_current_device()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_session_id uuid := nullif((select auth.jwt() ->> 'session_id'), '')::uuid;
  v_device_name text;
  v_verified boolean := false;
begin
  if v_user_id is null or v_session_id is null then
    raise exception 'An active sign-in session is required' using errcode = '28000';
  end if;
  v_verified := (select auth.jwt() ->> 'aal') = 'aal2'
    or exists(select 1 from public.email_2fa_verified_sessions e
      where e.user_id=v_user_id and e.session_id=v_session_id and e.expires_at > pg_catalog.now())
    or exists(select 1 from private.recovery_verified_sessions r
      where r.user_id=v_user_id and r.session_id=v_session_id and r.expires_at > pg_catalog.now());
  if not v_verified then
    raise exception 'Complete identity verification before trusting this device' using errcode = '42501';
  end if;
  select coalesce(nullif(d.device_name, ''), 'Trusted device') into v_device_name
  from public.configkit_device_sessions d
  join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id
  where d.user_id=v_user_id and d.session_id=v_session_id;
  if not found then
    raise exception 'This device session could not be verified. Refresh the page and try again' using errcode = '22023';
  end if;
  insert into public.configkit_trusted_devices(session_id,user_id,device_name)
  values(v_session_id,v_user_id,v_device_name)
  on conflict(session_id) do update set device_name=excluded.device_name,trusted_at=pg_catalog.now()
  where public.configkit_trusted_devices.user_id=excluded.user_id;
  return true;
end;
$$;
revoke all on function public.trust_current_device() from public,anon;
grant execute on function public.trust_current_device() to authenticated;