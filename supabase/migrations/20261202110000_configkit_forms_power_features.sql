-- Additive ConfigKit Forms power features.
alter table public.configkit_forms
  add column if not exists folder_name text not null default 'My forms' check (char_length(folder_name) <= 80),
  add column if not exists tags text[] not null default '{}' check (cardinality(tags) <= 20),
  add column if not exists theme jsonb not null default '{}'::jsonb check (jsonb_typeof(theme) = 'object' and pg_column_size(theme) <= 4096),
  add column if not exists opens_at timestamptz,
  add column if not exists closes_at timestamptz,
  add column if not exists response_limit integer check (response_limit is null or response_limit between 1 and 100000),
  add column if not exists view_count bigint not null default 0 check (view_count >= 0);

alter table public.configkit_form_submissions
  add column if not exists respondent_user_id uuid references auth.users(id) on delete set null;
create unique index if not exists configkit_form_one_response_per_user_idx
  on public.configkit_form_submissions(form_id, respondent_user_id)
  where respondent_user_id is not null;
create index if not exists configkit_forms_folder_updated_idx
  on public.configkit_forms(user_id, folder_name, updated_at desc);

create table if not exists public.configkit_form_versions (
  id uuid primary key default gen_random_uuid(), form_id uuid not null, owner_id uuid not null,
  title text not null, description text not null, fields jsonb not null, settings jsonb not null,
  status text not null, created_at timestamptz not null default now(),
  constraint configkit_form_versions_form_owner_fkey foreign key (form_id, owner_id)
    references public.configkit_forms(id, user_id) on delete cascade
);
create index if not exists configkit_form_versions_history_idx on public.configkit_form_versions(form_id, created_at desc);
alter table public.configkit_form_versions enable row level security;
create policy "Owners read their form version history" on public.configkit_form_versions
  for select to authenticated using (owner_id = (select auth.uid()));
revoke all on public.configkit_form_versions from public, anon, authenticated;
grant select on public.configkit_form_versions to authenticated;

create or replace function public.configkit_capture_form_version()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if old.title is distinct from new.title or old.description is distinct from new.description
    or old.fields is distinct from new.fields or old.settings is distinct from new.settings
    or old.status is distinct from new.status then
    insert into public.configkit_form_versions(form_id, owner_id, title, description, fields, settings, status)
    values (old.id, old.user_id, old.title, old.description, old.fields, old.settings, old.status);
  end if;
  return new;
end; $$;
revoke all on function public.configkit_capture_form_version() from public, anon, authenticated;
drop trigger if exists configkit_form_version_before_update on public.configkit_forms;
create trigger configkit_form_version_before_update before update on public.configkit_forms
  for each row execute function public.configkit_capture_form_version();

create table if not exists public.configkit_form_response_meta (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.configkit_form_submissions(id) on delete cascade,
  form_id uuid not null, owner_id uuid not null,
  status text not null default 'new' check (status in ('new','reviewed','follow_up','archived')),
  starred boolean not null default false,
  internal_note text not null default '' check (char_length(internal_note) <= 3000),
  labels text[] not null default '{}' check (cardinality(labels) <= 20),
  updated_at timestamptz not null default now(),
  constraint configkit_form_response_meta_form_owner_fkey foreign key (form_id, owner_id)
    references public.configkit_forms(id, user_id) on delete cascade
);
create index if not exists configkit_form_response_meta_owner_idx on public.configkit_form_response_meta(owner_id, updated_at desc);
alter table public.configkit_form_response_meta enable row level security;
create policy "Owners manage their response metadata" on public.configkit_form_response_meta
  for all to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
revoke all on public.configkit_form_response_meta from public, anon, authenticated;
grant select, insert, update, delete on public.configkit_form_response_meta to authenticated;

create table if not exists public.configkit_form_events (
  id bigint generated always as identity primary key,
  form_id uuid not null references public.configkit_forms(id) on delete cascade,
  event_type text not null check (event_type in ('view','submit')),
  created_at timestamptz not null default now()
);
create index if not exists configkit_form_events_form_time_idx on public.configkit_form_events(form_id, event_type, created_at desc);
alter table public.configkit_form_events enable row level security;
create policy "Owners view their form analytics" on public.configkit_form_events
  for select to authenticated using (exists (
    select 1 from public.configkit_forms f where f.id = form_id and f.user_id = (select auth.uid())
  ));
revoke all on public.configkit_form_events from public, anon, authenticated;
grant select on public.configkit_form_events to authenticated;
grant insert, select on public.configkit_form_events to service_role;

comment on table public.configkit_form_versions is 'Automatic owner-only snapshots of previous ConfigKit form definitions.';
comment on table public.configkit_form_response_meta is 'Owner-only triage metadata for form submissions; respondent answers remain in the submissions table.';
comment on table public.configkit_form_events is 'Privacy-minimised aggregate form view and submission events; no IP addresses or respondent identifiers are stored.';
