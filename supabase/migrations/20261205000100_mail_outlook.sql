create table if not exists public.mail_outlook_connections (
 user_id uuid primary key references auth.users(id) on delete cascade,
 email text not null,
 microsoft_user_id text not null,
 refresh_token_ciphertext text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.mail_outlook_oauth_states (
 state_hash text primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 code_verifier text not null,
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
alter table public.mail_outlook_connections enable row level security;
alter table public.mail_outlook_oauth_states enable row level security;
revoke all on public.mail_outlook_connections from anon, authenticated;
revoke all on public.mail_outlook_oauth_states from anon, authenticated;
grant all on public.mail_outlook_connections to service_role;
grant all on public.mail_outlook_oauth_states to service_role;