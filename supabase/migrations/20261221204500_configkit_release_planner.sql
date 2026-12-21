create table if not exists public.configkit_release_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 140),
  version text not null default '0.1.0' check (char_length(version) between 1 and 40),
  channel text not null default 'stable' check (channel in ('stable','beta','alpha','preview')),
  status text not null default 'draft' check (status in ('draft','planning','qa','ready','released','paused')),
  summary text not null default '' check (char_length(summary) <= 3000),
  target_date date,
  environment text not null default 'staging' check (environment in ('development','staging','production')),
  release_notes text not null default '' check (char_length(release_notes) <= 30000),
  qa_checklist jsonb not null default '[]'::jsonb check (jsonb_typeof(qa_checklist) = 'array' and jsonb_array_length(qa_checklist) <= 100),
  milestones jsonb not null default '[]'::jsonb check (jsonb_typeof(milestones) = 'array' and jsonb_array_length(milestones) <= 100),
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 30),
  rollback_plan text not null default '' check (char_length(rollback_plan) <= 5000),
  blockers text not null default '' check (char_length(blockers) <= 5000),
  progress smallint not null default 0 check (progress between 0 and 100),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists configkit_release_plans_user_updated_idx on public.configkit_release_plans (user_id, updated_at desc);
create index if not exists configkit_release_plans_user_status_idx on public.configkit_release_plans (user_id, status, target_date);
alter table public.configkit_release_plans enable row level security;
revoke all privileges on table public.configkit_release_plans from anon, public;
grant select, insert, update, delete on public.configkit_release_plans to authenticated;
create policy configkit_release_plans_select_own on public.configkit_release_plans for select to authenticated using ((select auth.uid()) = user_id);
create policy configkit_release_plans_insert_own on public.configkit_release_plans for insert to authenticated with check ((select auth.uid()) = user_id);
create policy configkit_release_plans_update_own on public.configkit_release_plans for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy configkit_release_plans_delete_own on public.configkit_release_plans for delete to authenticated using ((select auth.uid()) = user_id);
create table if not exists public.configkit_release_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  release_id uuid not null references public.configkit_release_plans(id) on delete cascade,
  event_type text not null check (event_type in ('created','updated','status_changed','archived','restored','released','note')),
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists configkit_release_events_user_release_idx on public.configkit_release_events (user_id, release_id, created_at desc);
alter table public.configkit_release_events enable row level security;
revoke all privileges on table public.configkit_release_events from anon, public;
grant select, insert, delete on public.configkit_release_events to authenticated;
create policy configkit_release_events_select_own on public.configkit_release_events for select to authenticated using ((select auth.uid()) = user_id);
create policy configkit_release_events_insert_own on public.configkit_release_events for insert to authenticated with check ((select auth.uid()) = user_id and exists (select 1 from public.configkit_release_plans p where p.id = release_id and p.user_id = (select auth.uid())));
create policy configkit_release_events_delete_own on public.configkit_release_events for delete to authenticated using ((select auth.uid()) = user_id);