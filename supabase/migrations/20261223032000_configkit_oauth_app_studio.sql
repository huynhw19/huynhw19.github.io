alter table public.configkit_oauth_apps
  add column if not exists consent_message text not null default 'This application is requesting access to your ConfigKit account. Review the requested permissions before approving. You can cancel at any time.',
  add column if not exists logo_url text,
  add column if not exists privacy_url text,
  add column if not exists terms_url text,
  add column if not exists environment text not null default 'production',
  add column if not exists studio_managed boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname='configkit_oauth_consent_message_length') then
    alter table public.configkit_oauth_apps add constraint configkit_oauth_consent_message_length
      check (char_length(consent_message) between 20 and 1200);
  end if;
  if not exists (select 1 from pg_constraint where conname='configkit_oauth_logo_https') then
    alter table public.configkit_oauth_apps add constraint configkit_oauth_logo_https
      check (logo_url is null or logo_url ~ '^https://[^[:space:]]+$');
  end if;
  if not exists (select 1 from pg_constraint where conname='configkit_oauth_privacy_https') then
    alter table public.configkit_oauth_apps add constraint configkit_oauth_privacy_https
      check (privacy_url is null or privacy_url ~ '^https://[^[:space:]]+$');
  end if;
  if not exists (select 1 from pg_constraint where conname='configkit_oauth_terms_https') then
    alter table public.configkit_oauth_apps add constraint configkit_oauth_terms_https
      check (terms_url is null or terms_url ~ '^https://[^[:space:]]+$');
  end if;
  if not exists (select 1 from pg_constraint where conname='configkit_oauth_environment_check') then
    alter table public.configkit_oauth_apps add constraint configkit_oauth_environment_check
      check (environment = any (array['development','staging','production']));
  end if;
end $$;

drop view if exists public.configkit_oauth_public_metadata;
create view public.configkit_oauth_public_metadata
with (security_invoker = true, security_barrier = true)
as
select
  provider_client_id, name, description, homepage_url, consent_message,
  logo_url, privacy_url, terms_url, scopes, requested_permissions,
  environment
from public.configkit_oauth_apps
where status = 'approved' and provider_client_id is not null;

drop policy if exists "OAuth approved app metadata readable" on public.configkit_oauth_apps;
create policy "OAuth approved app metadata readable"
on public.configkit_oauth_apps
for select
to anon, authenticated
using (status = 'approved' and provider_client_id is not null);

grant select (
  provider_client_id, name, description, homepage_url, consent_message,
  logo_url, privacy_url, terms_url, scopes, requested_permissions,
  environment, status
) on public.configkit_oauth_apps to anon;

revoke all on public.configkit_oauth_public_metadata from public;
grant select on public.configkit_oauth_public_metadata to anon, authenticated;
