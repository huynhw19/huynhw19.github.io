create or replace function public.configkit_owner_console_store_management_token(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, vault
as $$
declare
  existing_id uuid;
begin
  if p_token is null or length(trim(p_token)) < 30 or trim(p_token) !~ '^sbp_' then
    raise exception 'Enter a valid Supabase personal access token.';
  end if;
  select id into existing_id from vault.decrypted_secrets
  where name = 'configkit_owner_management_api_token' limit 1;
  if existing_id is null then
    perform vault.create_secret(trim(p_token), 'configkit_owner_management_api_token',
      'Scoped ConfigKit owner console access to this Supabase project Management API', null);
  else
    perform vault.update_secret(existing_id, trim(p_token), 'configkit_owner_management_api_token',
      'Scoped ConfigKit owner console access to this Supabase project Management API', null);
  end if;
  return jsonb_build_object('stored', true);
end;
$$;

create or replace function public.configkit_owner_console_get_management_token()
returns text
language sql
security definer
set search_path = pg_catalog, public, vault
as $$
  select decrypted_secret from vault.decrypted_secrets
  where name = 'configkit_owner_management_api_token' limit 1;
$$;

create or replace function public.configkit_owner_console_delete_management_token()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, vault
as $$
declare existing_id uuid;
begin
  select id into existing_id from vault.decrypted_secrets
  where name = 'configkit_owner_management_api_token' limit 1;
  if existing_id is null then return false; end if;
  delete from vault.secrets where id = existing_id;
  return true;
end;
$$;

create or replace function public.configkit_owner_console_get_oauth_secret(p_secret_id uuid)
returns text
language sql
security definer
set search_path = pg_catalog, public, vault
as $$
  select decrypted_secret from vault.decrypted_secrets
  where id = p_secret_id and name like 'oauth-client-%' limit 1;
$$;

revoke all on function public.configkit_owner_console_store_management_token(text) from public, anon, authenticated;
revoke all on function public.configkit_owner_console_get_management_token() from public, anon, authenticated;
revoke all on function public.configkit_owner_console_delete_management_token() from public, anon, authenticated;
revoke all on function public.configkit_owner_console_get_oauth_secret(uuid) from public, anon, authenticated;
grant execute on function public.configkit_owner_console_store_management_token(text) to service_role;
grant execute on function public.configkit_owner_console_get_management_token() to service_role;
grant execute on function public.configkit_owner_console_delete_management_token() to service_role;
grant execute on function public.configkit_owner_console_get_oauth_secret(uuid) to service_role;
