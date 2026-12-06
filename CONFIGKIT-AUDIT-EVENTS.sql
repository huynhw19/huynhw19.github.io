-- ConfigKit audit trail
-- Applied to Supabase project gwhqnqzzlgslwgijkkpt.
create table if not exists public.configkit_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  target_user_id uuid,
  action_key text not null check (action_key ~ '^[a-z][a-z0-9_.-]{1,79}$'),
  entity_type text not null default 'user' check (char_length(entity_type) between 1 and 60),
  entity_id text,
  outcome text not null default 'success' check (outcome in ('success','denied','failed','pending')),
  source text not null default 'configkit' check (source in ('auth','admin','account','security','configkit')),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 4000),
  created_at timestamptz not null default now()
);
create index if not exists configkit_audit_events_created_at_idx on public.configkit_audit_events (created_at desc);
create index if not exists configkit_audit_events_actor_idx on public.configkit_audit_events (actor_user_id, created_at desc);
create index if not exists configkit_audit_events_target_idx on public.configkit_audit_events (target_user_id, created_at desc);
create index if not exists configkit_audit_events_action_idx on public.configkit_audit_events (action_key, created_at desc);
alter table public.configkit_audit_events enable row level security;
revoke all on table public.configkit_audit_events from anon, authenticated;
grant all on table public.configkit_audit_events to service_role;
comment on table public.configkit_audit_events is 'Append-only ConfigKit audit trail. Access is mediated by trusted Edge Functions using the service role.';
