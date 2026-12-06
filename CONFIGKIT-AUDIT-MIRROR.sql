-- Mirror existing ConfigKit platform audit and security-alert events into the central audit trail.
create or replace function private.configkit_mirror_platform_audit_event()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, private as $$
declare safe_action text; safe_target uuid;
begin
  safe_action := lower(regexp_replace(coalesce(new.action, 'action'), '[^a-z0-9_.-]+', '_', 'g'));
  if new.entity_type = 'user' and new.entity_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then safe_target := new.entity_key::uuid; else safe_target := null; end if;
  insert into public.configkit_audit_events(actor_user_id,target_user_id,action_key,entity_type,entity_id,outcome,source,details,created_at)
  values(new.actor_id,safe_target,'platform.'||left(safe_action,70),coalesce(nullif(new.entity_type,''),'platform'),new.entity_key,'success','admin','{}'::jsonb,new.created_at);
  return new;
end; $$;
create or replace function private.configkit_mirror_security_alert_event()
returns trigger language plpgsql security definer
set search_path = pg_catalog, public, private as $$
declare safe_event text; known_actor uuid;
begin
  safe_event := lower(regexp_replace(coalesce(new.event_key, 'security_event'), '[^a-z0-9_.-]+', '_', 'g'));
  if safe_event in ('new_device','new_signin','password_changed','email_changed','identity_unlinked','mfa_setup_started','mfa_factor_removed','mfa_settings_changed','recovery_codes_changed','oauth_app_authorized','oauth_app_revoked','extension_app_authorized','extension_app_revoked','extension_token_created','extension_token_revoked') then known_actor := new.user_id; else known_actor := null; end if;
  insert into public.configkit_audit_events(actor_user_id,target_user_id,action_key,entity_type,entity_id,outcome,source,details,created_at)
  values(known_actor,new.user_id,'security.'||left(safe_event,70),'user',new.user_id::text,'success','security','{}'::jsonb,new.created_at);
  return new;
end; $$;
revoke all on function private.configkit_mirror_platform_audit_event() from public, anon, authenticated;
revoke all on function private.configkit_mirror_security_alert_event() from public, anon, authenticated;
drop trigger if exists configkit_platform_audit_to_events on public.configkit_platform_audit_logs;
create trigger configkit_platform_audit_to_events after insert on public.configkit_platform_audit_logs for each row execute function private.configkit_mirror_platform_audit_event();
drop trigger if exists configkit_security_alert_to_events on public.configkit_security_alerts;
create trigger configkit_security_alert_to_events after insert on public.configkit_security_alerts for each row execute function private.configkit_mirror_security_alert_event();
