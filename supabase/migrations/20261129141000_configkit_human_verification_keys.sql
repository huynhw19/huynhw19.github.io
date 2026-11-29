create table if not exists public.configkit_human_verification_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  site_key text not null unique,
  secret_hash text not null,
  allowed_domains text[] not null default '{}',
  is_active boolean not null default true,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
alter table public.configkit_human_verification_keys enable row level security;
revoke all on public.configkit_human_verification_keys from anon, authenticated;
grant all on public.configkit_human_verification_keys to service_role;
create index if not exists configkit_hv_keys_user_created_idx
  on public.configkit_human_verification_keys(user_id, created_at desc);
comment on table public.configkit_human_verification_keys is
  'ConfigKit Human Verification API credentials. Secret values are stored only as SHA-256 hashes; all access is mediated by the human-verification Edge Function.';
