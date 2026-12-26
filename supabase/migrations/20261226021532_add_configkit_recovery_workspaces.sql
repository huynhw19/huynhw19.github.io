create table if not exists public.configkit_recovery_workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'My recovery workspace'
    check (char_length(title) between 1 and 100),
  state jsonb not null default '{"completed":[],"notes":""}'::jsonb
    check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 65536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.configkit_recovery_workspaces is
  'Private per-user recovery checklists. Guest workspaces remain local to the browser; no public guest records are stored.';

alter table public.configkit_recovery_workspaces enable row level security;

revoke all on table public.configkit_recovery_workspaces from anon;
grant select, insert, update, delete on table public.configkit_recovery_workspaces to authenticated;

drop policy if exists "Users can view their own recovery workspaces" on public.configkit_recovery_workspaces;
create policy "Users can view their own recovery workspaces"
  on public.configkit_recovery_workspaces for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own recovery workspaces" on public.configkit_recovery_workspaces;
create policy "Users can create their own recovery workspaces"
  on public.configkit_recovery_workspaces for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own recovery workspaces" on public.configkit_recovery_workspaces;
create policy "Users can update their own recovery workspaces"
  on public.configkit_recovery_workspaces for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own recovery workspaces" on public.configkit_recovery_workspaces;
create policy "Users can delete their own recovery workspaces"
  on public.configkit_recovery_workspaces for delete
  to authenticated
  using ((select auth.uid()) = user_id);
