create table if not exists public.configkit_steam_accounts (
  steam_id text primary key check (steam_id ~ '^[0-9]{17}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.configkit_steam_link_states (
  state text primary key check (length(state) between 32 and 128),
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists public.configkit_steam_openid_nonces (
  nonce text primary key,
  created_at timestamptz not null default now()
);
alter table public.configkit_steam_accounts enable row level security;
alter table public.configkit_steam_link_states enable row level security;
alter table public.configkit_steam_openid_nonces enable row level security;
revoke all on table public.configkit_steam_accounts from anon, authenticated;
revoke all on table public.configkit_steam_link_states from anon, authenticated;
revoke all on table public.configkit_steam_openid_nonces from anon, authenticated;
create index if not exists configkit_steam_link_states_expires_at_idx on public.configkit_steam_link_states (expires_at);
create index if not exists configkit_steam_openid_nonces_created_at_idx on public.configkit_steam_openid_nonces (created_at);
