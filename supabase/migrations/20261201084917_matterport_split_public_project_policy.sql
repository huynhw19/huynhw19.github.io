drop policy if exists matterport_projects_read on public.matterport_projects;
drop policy if exists matterport_projects_public_read on public.matterport_projects;
drop policy if exists matterport_projects_authenticated_read on public.matterport_projects;
create policy matterport_projects_public_read on public.matterport_projects for select to anon using (visibility='public');
create policy matterport_projects_authenticated_read on public.matterport_projects for select to authenticated using (visibility='public' or (select private.matterport_project_can_access(id)));
revoke execute on function private.matterport_project_can_access(uuid) from anon;