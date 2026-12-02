-- Personal reusable ConfigKit Forms templates and live response inbox.
create table if not exists public.configkit_form_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '',
  fields jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.configkit_form_templates enable row level security;
revoke all on public.configkit_form_templates from anon, public;
grant select, insert, update, delete on public.configkit_form_templates to authenticated;
drop policy if exists "Owners manage their form templates" on public.configkit_form_templates;
create policy "Owners manage their form templates"
on public.configkit_form_templates
for all
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);
create index if not exists configkit_form_templates_owner_updated_idx
on public.configkit_form_templates(owner_id, updated_at desc);
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='configkit_form_submissions'
  ) then
    alter publication supabase_realtime add table public.configkit_form_submissions;
  end if;
end $$;
