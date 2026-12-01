-- ConfigKit Discover community features. Existing Matterport project RLS remains authoritative.
alter table public.matterport_projects add column if not exists thumbnail_path text;
grant select (thumbnail_path) on public.matterport_projects to anon, authenticated;
grant update (thumbnail_path) on public.matterport_projects to authenticated;

create table if not exists public.matterport_discover_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  creator_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, creator_id),
  constraint matterport_discover_no_self_follow check (follower_id <> creator_id)
);
alter table public.matterport_discover_follows enable row level security;
create policy "matterport_discover_follows_read_own" on public.matterport_discover_follows for select to authenticated using (follower_id = (select auth.uid()));
create policy "matterport_discover_follows_insert_own" on public.matterport_discover_follows for insert to authenticated with check (follower_id = (select auth.uid()) and creator_id <> (select auth.uid()) and exists (select 1 from public.community_profiles cp where cp.user_id = creator_id and cp.is_discoverable = true));
create policy "matterport_discover_follows_delete_own" on public.matterport_discover_follows for delete to authenticated using (follower_id = (select auth.uid()));
create policy "matterport_discover_follows_verified_session" on public.matterport_discover_follows as restrictive for all to authenticated using ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed())) with check ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
grant select, insert, delete on public.matterport_discover_follows to authenticated;

create table if not exists public.matterport_discover_likes (
  project_id uuid not null references public.matterport_projects(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
alter table public.matterport_discover_likes enable row level security;
create policy "matterport_discover_likes_read_own" on public.matterport_discover_likes for select to authenticated using (user_id = (select auth.uid()));
create policy "matterport_discover_likes_insert_own_public" on public.matterport_discover_likes for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.matterport_projects p where p.id = project_id and p.visibility = 'public'));
create policy "matterport_discover_likes_delete_own" on public.matterport_discover_likes for delete to authenticated using (user_id = (select auth.uid()));
create policy "matterport_discover_likes_verified_session" on public.matterport_discover_likes as restrictive for all to authenticated using ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed())) with check ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
grant select, insert, delete on public.matterport_discover_likes to authenticated;

create table if not exists public.matterport_discover_collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  is_public boolean not null default false,
  cover_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists matterport_discover_collections_owner_idx on public.matterport_discover_collections(owner_id, updated_at desc);
create index if not exists matterport_discover_collections_public_idx on public.matterport_discover_collections(updated_at desc) where is_public = true;
alter table public.matterport_discover_collections enable row level security;
create policy "matterport_discover_collections_read" on public.matterport_discover_collections for select to anon, authenticated using (is_public = true or owner_id = (select auth.uid()));
create policy "matterport_discover_collections_insert" on public.matterport_discover_collections for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "matterport_discover_collections_update" on public.matterport_discover_collections for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "matterport_discover_collections_delete" on public.matterport_discover_collections for delete to authenticated using (owner_id = (select auth.uid()));
create policy "matterport_discover_collections_verified_session" on public.matterport_discover_collections as restrictive for all to authenticated using ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed())) with check ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
grant select on public.matterport_discover_collections to anon, authenticated;
grant insert, update, delete on public.matterport_discover_collections to authenticated;

create table if not exists public.matterport_discover_collection_items (
  collection_id uuid not null references public.matterport_discover_collections(id) on delete cascade,
  project_id uuid not null references public.matterport_projects(id) on delete cascade,
  position integer not null default 0 check (position between 0 and 10000),
  added_at timestamptz not null default now(),
  primary key (collection_id, project_id)
);
create index if not exists matterport_discover_collection_items_project_idx on public.matterport_discover_collection_items(project_id);
alter table public.matterport_discover_collection_items enable row level security;
create policy "matterport_discover_collection_items_read" on public.matterport_discover_collection_items for select to anon, authenticated using (exists (select 1 from public.matterport_discover_collections c where c.id = collection_id and (c.owner_id = (select auth.uid()) or (c.is_public = true and exists (select 1 from public.matterport_projects p where p.id = project_id and p.visibility = 'public')))));
create policy "matterport_discover_collection_items_insert" on public.matterport_discover_collection_items for insert to authenticated with check (exists (select 1 from public.matterport_discover_collections c where c.id = collection_id and c.owner_id = (select auth.uid())) and exists (select 1 from public.matterport_projects p where p.id = project_id and p.visibility = 'public'));
create policy "matterport_discover_collection_items_update" on public.matterport_discover_collection_items for update to authenticated using (exists (select 1 from public.matterport_discover_collections c where c.id = collection_id and c.owner_id = (select auth.uid()))) with check (exists (select 1 from public.matterport_discover_collections c where c.id = collection_id and c.owner_id = (select auth.uid())) and exists (select 1 from public.matterport_projects p where p.id = project_id and p.visibility = 'public'));
create policy "matterport_discover_collection_items_delete" on public.matterport_discover_collection_items for delete to authenticated using (exists (select 1 from public.matterport_discover_collections c where c.id = collection_id and c.owner_id = (select auth.uid())));
create policy "matterport_discover_collection_items_verified_session" on public.matterport_discover_collection_items as restrictive for all to authenticated using ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed())) with check ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
grant select on public.matterport_discover_collection_items to anon, authenticated;
grant insert, update (position), delete on public.matterport_discover_collection_items to authenticated;

create table if not exists public.matterport_discover_history (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references public.matterport_projects(id) on delete cascade,
  last_viewed_at timestamptz not null default now(),
  view_count integer not null default 1 check (view_count between 1 and 1000000),
  primary key (user_id, project_id)
);
create index if not exists matterport_discover_history_recent_idx on public.matterport_discover_history(user_id, last_viewed_at desc);
alter table public.matterport_discover_history enable row level security;
create policy "matterport_discover_history_read_own" on public.matterport_discover_history for select to authenticated using (user_id = (select auth.uid()));
create policy "matterport_discover_history_insert_own_public" on public.matterport_discover_history for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.matterport_projects p where p.id = project_id and p.visibility = 'public'));
create policy "matterport_discover_history_update_own_public" on public.matterport_discover_history for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and exists (select 1 from public.matterport_projects p where p.id = project_id and p.visibility = 'public'));
create policy "matterport_discover_history_verified_session" on public.matterport_discover_history as restrictive for all to authenticated using ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed())) with check ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
grant select, insert, update on public.matterport_discover_history to authenticated;

create table if not exists public.matterport_discover_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references public.matterport_projects(id) on delete cascade,
  reason text not null check (reason in ('inappropriate', 'misleading', 'broken_link', 'copyright', 'privacy', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, project_id)
);
alter table public.matterport_discover_reports enable row level security;
create policy "matterport_discover_reports_read_own" on public.matterport_discover_reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy "matterport_discover_reports_insert_own_public" on public.matterport_discover_reports for insert to authenticated with check (reporter_id = (select auth.uid()) and exists (select 1 from public.matterport_projects p where p.id = project_id and p.visibility = 'public'));
create policy "matterport_discover_reports_verified_session" on public.matterport_discover_reports as restrictive for all to authenticated using ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed())) with check ((auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
grant select, insert on public.matterport_discover_reports to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('matterport-discover-media', 'matterport-discover-media', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy "matterport_discover_media_public_read" on storage.objects for select to anon, authenticated using (bucket_id = 'matterport-discover-media');
create policy "matterport_discover_media_upload_own_folder" on storage.objects for insert to authenticated with check (bucket_id = 'matterport-discover-media' and (storage.foldername(name))[1] = (select auth.uid())::text and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
create policy "matterport_discover_media_update_own_folder" on storage.objects for update to authenticated using (bucket_id = 'matterport-discover-media' and (storage.foldername(name))[1] = (select auth.uid())::text and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed())) with check (bucket_id = 'matterport-discover-media' and (storage.foldername(name))[1] = (select auth.uid())::text and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));
create policy "matterport_discover_media_delete_own_folder" on storage.objects for delete to authenticated using (bucket_id = 'matterport-discover-media' and (storage.foldername(name))[1] = (select auth.uid())::text and (auth.jwt() ->> 'client_id') is null and (select private.email_2fa_access_allowed()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='matterport_discover_collections') then
      alter publication supabase_realtime add table public.matterport_discover_collections;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='matterport_discover_collection_items') then
      alter publication supabase_realtime add table public.matterport_discover_collection_items;
    end if;
  end if;
end $$;
