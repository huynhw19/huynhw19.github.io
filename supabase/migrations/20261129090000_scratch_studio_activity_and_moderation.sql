-- Scratch Studio activity timeline and community moderation reports
create table if not exists public.scratch_studio_activity (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.scratch_projects(id) on delete set null,
  event_type text not null check (event_type in ('project_created','project_updated','project_published','project_archived')),
  summary text not null check (char_length(summary) <= 240),
  created_at timestamptz not null default now()
);
alter table public.scratch_studio_activity enable row level security;
create policy "Scratch activity readable by owner" on public.scratch_studio_activity for select to authenticated using (owner_id = (select auth.uid()));
revoke all on public.scratch_studio_activity from anon;
grant select on public.scratch_studio_activity to authenticated;
create or replace function private.log_scratch_studio_activity()
returns trigger language plpgsql security definer set search_path = '' as $
declare v_type text; v_summary text;
begin
  if auth.uid() is null or auth.uid() <> new.owner_id then raise exception 'Not authorized to log activity for this project'; end if;
  if tg_op = 'INSERT' then v_type := 'project_created'; v_summary := 'Created project: ' || coalesce(new.title,'Untitled');
  elsif new.visibility is distinct from old.visibility and new.visibility <> 'private' then v_type := 'project_published'; v_summary := 'Published project: ' || coalesce(new.title,'Untitled');
  elsif new.is_archived is distinct from old.is_archived and new.is_archived then v_type := 'project_archived'; v_summary := 'Archived project: ' || coalesce(new.title,'Untitled');
  else v_type := 'project_updated'; v_summary := 'Updated project: ' || coalesce(new.title,'Untitled'); end if;
  insert into public.scratch_studio_activity(owner_id,project_id,event_type,summary) values (new.owner_id,new.id,v_type,left(v_summary,240));
  return new;
end; $;
revoke all on function private.log_scratch_studio_activity() from public, anon, authenticated;
drop trigger if exists scratch_projects_activity_log on public.scratch_projects;
create trigger scratch_projects_activity_log after insert or update of title,description,category,tags,visibility,is_archived on public.scratch_projects for each row execute function private.log_scratch_studio_activity();

create table if not exists public.scratch_project_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.scratch_projects(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam','inappropriate','copyright','harassment','other')),
  details text not null default '' check (char_length(details) <= 1200),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  unique(project_id,reporter_id)
);
alter table public.scratch_project_reports enable row level security;
create policy "Scratch reports submitted by signed-in members" on public.scratch_project_reports for insert to authenticated with check (reporter_id = (select auth.uid()) and exists (select 1 from public.scratch_projects p where p.id = project_id and p.visibility = 'public' and p.owner_id <> (select auth.uid())));
create policy "Scratch reports visible to reporter and project owner" on public.scratch_project_reports for select to authenticated using (reporter_id = (select auth.uid()) or exists (select 1 from public.scratch_projects p where p.id = project_id and p.owner_id = (select auth.uid())));
revoke all on public.scratch_project_reports from anon;
grant select,insert on public.scratch_project_reports to authenticated;
revoke update,delete on public.scratch_project_reports from anon,authenticated;