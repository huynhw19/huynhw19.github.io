-- One-time state for Steam sign-in. Only the service role may access this table.
create table if not exists public.configkit_steam_login_states (
  state text primary key check (length(state) = 64),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.configkit_steam_login_states enable row level security;
revoke all on public.configkit_steam_login_states from anon, authenticated;
grant all on public.configkit_steam_login_states to service_role;
create index if not exists configkit_steam_login_states_expires_at_idx
  on public.configkit_steam_login_states (expires_at);
