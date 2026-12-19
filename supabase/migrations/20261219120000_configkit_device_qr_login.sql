create table if not exists public.configkit_device_login_requests (
  id uuid primary key default gen_random_uuid(),
  poll_secret_hash text not null,
  status text not null default 'pending' check (status in ('pending','approved')),
  user_id uuid references auth.users(id) on delete cascade,
  token_hash text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists configkit_device_login_requests_expiry_idx on public.configkit_device_login_requests (expires_at);
alter table public.configkit_device_login_requests enable row level security;
revoke all on public.configkit_device_login_requests from anon, authenticated;
grant all on public.configkit_device_login_requests to service_role;
