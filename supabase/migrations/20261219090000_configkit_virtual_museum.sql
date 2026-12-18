-- Apply via Supabase migration configkit_virtual_museum.
create table if not exists public.configkit_museum_items (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 item_type text not null check (item_type in ('bookmark','note','visit','collection','review','custom_artifact','timeline','setting')),
 item_key text not null check (char_length(item_key) between 1 and 160),
 title text not null default '' check (char_length(title) <= 160),
 body text not null default '' check (char_length(body) <= 12000),
 metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(user_id,item_type,item_key)
);
create index if not exists configkit_museum_items_user_type_idx on public.configkit_museum_items(user_id,item_type,updated_at desc);
alter table public.configkit_museum_items enable row level security;
drop policy if exists "Museum users read own items" on public.configkit_museum_items;
create policy "Museum users read own items" on public.configkit_museum_items for select to authenticated using(auth.uid()=user_id);
drop policy if exists "Museum users add own items" on public.configkit_museum_items;
create policy "Museum users add own items" on public.configkit_museum_items for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "Museum users edit own items" on public.configkit_museum_items;
create policy "Museum users edit own items" on public.configkit_museum_items for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Museum users delete own items" on public.configkit_museum_items;
create policy "Museum users delete own items" on public.configkit_museum_items for delete to authenticated using(auth.uid()=user_id);
grant select,insert,update,delete on public.configkit_museum_items to authenticated;