-- Extend revision snapshots to cover the new organisation and publishing settings.
alter table public.configkit_form_versions
  add column if not exists folder_name text not null default 'My forms',
  add column if not exists tags text[] not null default '{}',
  add column if not exists theme jsonb not null default '{}'::jsonb,
  add column if not exists opens_at timestamptz,
  add column if not exists closes_at timestamptz,
  add column if not exists response_limit integer,
  add column if not exists accepting_responses boolean not null default true;

create or replace function public.configkit_capture_form_version()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if old.title is distinct from new.title
    or old.description is distinct from new.description
    or old.fields is distinct from new.fields
    or old.settings is distinct from new.settings
    or old.status is distinct from new.status
    or old.folder_name is distinct from new.folder_name
    or old.tags is distinct from new.tags
    or old.theme is distinct from new.theme
    or old.opens_at is distinct from new.opens_at
    or old.closes_at is distinct from new.closes_at
    or old.response_limit is distinct from new.response_limit
    or old.accepting_responses is distinct from new.accepting_responses then
    insert into public.configkit_form_versions
      (form_id, owner_id, title, description, fields, settings, status,
       folder_name, tags, theme, opens_at, closes_at, response_limit, accepting_responses)
    values
      (old.id, old.user_id, old.title, old.description, old.fields, old.settings, old.status,
       old.folder_name, old.tags, old.theme, old.opens_at, old.closes_at, old.response_limit, old.accepting_responses);
  end if;
  return new;
end; $$;
revoke all on function public.configkit_capture_form_version() from public, anon, authenticated;
