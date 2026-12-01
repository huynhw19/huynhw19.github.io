alter table public.drive_items
  add column if not exists is_starred boolean not null default false,
  add column if not exists tags text[] not null default '{}',
  add column if not exists description text not null default '',
  add column if not exists workspace_id uuid references public.configkit_cloud_workspaces(id) on delete cascade,
  add column if not exists storage_bucket text not null default 'configkit-drive-files'
    check (storage_bucket in ('configkit-drive-files','configkit-cloud-files'));

create index if not exists drive_items_starred_user_idx on public.drive_items(user_id,updated_at desc) where is_starred and deleted_at is null;
create index if not exists drive_items_workspace_idx on public.drive_items(workspace_id,parent_id,updated_at desc) where deleted_at is null;
create index if not exists drive_items_tags_gin_idx on public.drive_items using gin(tags);

create table if not exists public.drive_item_versions (
 id uuid primary key default gen_random_uuid(),
 drive_item_id uuid not null references public.drive_items(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 version_number integer not null check(version_number>0),
 storage_bucket text not null check(storage_bucket in ('configkit-drive-files','configkit-cloud-files')),
 storage_path text not null,
 mime_type text,
 size_bytes bigint not null default 0 check(size_bytes>=0),
 note text not null default '' check(char_length(note)<=500),
 created_at timestamptz not null default now(),
 unique(drive_item_id,version_number),
 unique(storage_bucket,storage_path)
);
create index if not exists drive_item_versions_item_idx on public.drive_item_versions(drive_item_id,version_number desc);
alter table public.drive_item_versions enable row level security;
create policy drive_versions_select_owner_or_workspace on public.drive_item_versions for select to authenticated using (
 exists(select 1 from public.drive_items d where d.id=drive_item_id and (d.user_id=(select auth.uid()) or (d.workspace_id is not null and private.configkit_cloud_is_member(d.workspace_id))))
);
create policy drive_versions_insert_owner_or_workspace_editor on public.drive_item_versions for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select 1 from public.drive_items d where d.id=drive_item_id and (d.user_id=(select auth.uid()) or (d.workspace_id is not null and private.configkit_cloud_is_member(d.workspace_id,array['owner','admin','developer']))))
);
create policy drive_versions_delete_owner_or_workspace_admin on public.drive_item_versions for delete to authenticated using (
 exists(select 1 from public.drive_items d where d.id=drive_item_id and (d.user_id=(select auth.uid()) or (d.workspace_id is not null and private.configkit_cloud_is_member(d.workspace_id,array['owner','admin']))))
);
grant select,insert,delete on public.drive_item_versions to authenticated;

create table if not exists public.drive_item_shares (
 id uuid primary key default gen_random_uuid(),
 drive_item_id uuid not null references public.drive_items(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 shared_with_user_id uuid not null references auth.users(id) on delete cascade,
 permission text not null default 'viewer' check(permission in ('viewer','editor')),
 expires_at timestamptz,
 created_at timestamptz not null default now(),
 unique(drive_item_id,shared_with_user_id)
);
create index if not exists drive_item_shares_recipient_idx on public.drive_item_shares(shared_with_user_id,expires_at);
alter table public.drive_item_shares enable row level security;
create policy drive_shares_select_participant on public.drive_item_shares for select to authenticated using(owner_id=(select auth.uid()) or shared_with_user_id=(select auth.uid()));
create policy drive_shares_insert_owner on public.drive_item_shares for insert to authenticated with check(owner_id=(select auth.uid()) and exists(select 1 from public.drive_items d where d.id=drive_item_id and d.user_id=(select auth.uid())));
create policy drive_shares_update_owner on public.drive_item_shares for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy drive_shares_delete_owner on public.drive_item_shares for delete to authenticated using(owner_id=(select auth.uid()));
grant select,insert,update,delete on public.drive_item_shares to authenticated;

create table if not exists public.drive_documents (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 workspace_id uuid references public.configkit_cloud_workspaces(id) on delete cascade,
 title text not null check(char_length(btrim(title)) between 1 and 180),
 document_type text not null default 'document' check(document_type in ('document','spreadsheet','presentation','note')),
 content jsonb not null default '{}'::jsonb,
 is_starred boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists drive_documents_owner_updated_idx on public.drive_documents(owner_id,updated_at desc);
create index if not exists drive_documents_workspace_updated_idx on public.drive_documents(workspace_id,updated_at desc) where workspace_id is not null;
alter table public.drive_documents enable row level security;
create policy drive_documents_select_owner_or_workspace on public.drive_documents for select to authenticated using(owner_id=(select auth.uid()) or (workspace_id is not null and private.configkit_cloud_is_member(workspace_id)));
create policy drive_documents_insert_owner_or_workspace_editor on public.drive_documents for insert to authenticated with check(owner_id=(select auth.uid()) and (workspace_id is null or private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer'])));
create policy drive_documents_update_owner_or_workspace_editor on public.drive_documents for update to authenticated using(owner_id=(select auth.uid()) or (workspace_id is not null and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer']))) with check(owner_id=(select auth.uid()) or (workspace_id is not null and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer'])));
create policy drive_documents_delete_owner_or_workspace_admin on public.drive_documents for delete to authenticated using(owner_id=(select auth.uid()) or (workspace_id is not null and private.configkit_cloud_is_member(workspace_id,array['owner','admin'])));
grant select,insert,update,delete on public.drive_documents to authenticated;

create table if not exists public.drive_document_versions (
 id uuid primary key default gen_random_uuid(),
 document_id uuid not null references public.drive_documents(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 version_number integer not null check(version_number>0),
 content jsonb not null,
 created_at timestamptz not null default now(),
 unique(document_id,version_number)
);
create index if not exists drive_document_versions_document_idx on public.drive_document_versions(document_id,version_number desc);
alter table public.drive_document_versions enable row level security;
create policy drive_document_versions_select_participant on public.drive_document_versions for select to authenticated using(exists(select 1 from public.drive_documents d where d.id=document_id and (d.owner_id=(select auth.uid()) or (d.workspace_id is not null and private.configkit_cloud_is_member(d.workspace_id)))));
create policy drive_document_versions_insert_editor on public.drive_document_versions for insert to authenticated with check(owner_id=(select auth.uid()) and exists(select 1 from public.drive_documents d where d.id=document_id and (d.owner_id=(select auth.uid()) or (d.workspace_id is not null and private.configkit_cloud_is_member(d.workspace_id,array['owner','admin','developer'])))));
grant select,insert on public.drive_document_versions to authenticated;

create table if not exists public.drive_activity (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 workspace_id uuid references public.configkit_cloud_workspaces(id) on delete cascade,
 drive_item_id uuid references public.drive_items(id) on delete set null,
 document_id uuid references public.drive_documents(id) on delete set null,
 action text not null check(action in ('uploaded','created','renamed','moved','starred','unstarred','shared','restored','trashed','edited','version_saved')),
 summary text not null check(char_length(summary) between 1 and 240),
 created_at timestamptz not null default now()
);
create index if not exists drive_activity_owner_created_idx on public.drive_activity(owner_id,created_at desc);
create index if not exists drive_activity_workspace_created_idx on public.drive_activity(workspace_id,created_at desc) where workspace_id is not null;
alter table public.drive_activity enable row level security;
create policy drive_activity_select_participant on public.drive_activity for select to authenticated using(owner_id=(select auth.uid()) or (workspace_id is not null and private.configkit_cloud_is_member(workspace_id)));
create policy drive_activity_insert_participant on public.drive_activity for insert to authenticated with check(owner_id=(select auth.uid()) and (workspace_id is null or private.configkit_cloud_is_member(workspace_id)));
grant select,insert on public.drive_activity to authenticated;

create policy drive_items_select_workspace_member on public.drive_items for select to authenticated using(workspace_id is not null and private.configkit_cloud_is_member(workspace_id));
create policy drive_items_insert_workspace_editor on public.drive_items for insert to authenticated with check(user_id=(select auth.uid()) and workspace_id is not null and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer']));
create policy drive_items_update_workspace_editor on public.drive_items for update to authenticated using(workspace_id is not null and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer'])) with check(workspace_id is not null and private.configkit_cloud_is_member(workspace_id,array['owner','admin','developer']));
create policy drive_items_delete_workspace_admin on public.drive_items for delete to authenticated using(workspace_id is not null and private.configkit_cloud_is_member(workspace_id,array['owner','admin']));

create policy drive_shared_storage_select on storage.objects for select to authenticated using(
 bucket_id='configkit-drive-files' and exists(
  select 1 from public.drive_items d
  join public.drive_item_shares s on s.drive_item_id=d.id
  where d.storage_path=name and d.storage_bucket='configkit-drive-files'
   and s.shared_with_user_id=(select auth.uid())
   and (s.expires_at is null or s.expires_at>now())
 )
);
