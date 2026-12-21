create table if not exists public.configkit_dependency_maps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  nodes jsonb not null default '[]'::jsonb check (jsonb_typeof(nodes) = 'array' and jsonb_array_length(nodes) <= 200),
  edges jsonb not null default '[]'::jsonb check (jsonb_typeof(edges) = 'array' and jsonb_array_length(edges) <= 500),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.configkit_dependency_maps enable row level security;
grant select, insert, update, delete on public.configkit_dependency_maps to authenticated;
create policy "Users can read own dependency maps" on public.configkit_dependency_maps for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create own dependency maps" on public.configkit_dependency_maps for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own dependency maps" on public.configkit_dependency_maps for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete own dependency maps" on public.configkit_dependency_maps for delete to authenticated using ((select auth.uid()) = user_id);
create index if not exists configkit_dependency_maps_user_updated_idx on public.configkit_dependency_maps (user_id, updated_at desc);
