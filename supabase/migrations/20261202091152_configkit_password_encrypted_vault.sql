-- ConfigKit Password: client-side encrypted vault storage.
-- Sensitive entry fields are stored only as authenticated ciphertext; no plaintext columns exist.
create table if not exists public.configkit_password_vaults (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kdf_salt text not null check (kdf_salt ~ '^[A-Za-z0-9_-]{20,128}$'),
  kdf_iterations integer not null default 600000 check (kdf_iterations between 600000 and 1000000),
  check_iv text not null check (check_iv ~ '^[A-Za-z0-9_-]{12,64}$'),
  check_ciphertext text not null check (char_length(check_ciphertext) between 16 and 2048),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.configkit_password_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ciphertext text not null check (char_length(ciphertext) between 16 and 65536),
  iv text not null check (iv ~ '^[A-Za-z0-9_-]{12,64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists configkit_password_items_user_updated_idx
  on public.configkit_password_items (user_id, updated_at desc);

alter table public.configkit_password_vaults enable row level security;
alter table public.configkit_password_items enable row level security;
alter table public.configkit_password_vaults force row level security;
alter table public.configkit_password_items force row level security;

drop policy if exists "Users manage their own encrypted password vault" on public.configkit_password_vaults;
create policy "Users manage their own encrypted password vault"
  on public.configkit_password_vaults
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own encrypted password items" on public.configkit_password_items;
create policy "Users manage their own encrypted password items"
  on public.configkit_password_items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.configkit_password_vaults from anon, public;
revoke all on public.configkit_password_items from anon, public;
grant select, insert, update, delete on public.configkit_password_vaults to authenticated;
grant select, insert, update, delete on public.configkit_password_items to authenticated;
