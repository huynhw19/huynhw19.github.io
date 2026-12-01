create policy "matterport_discover_reports_site_admin_read"
on public.matterport_discover_reports
for select to authenticated
using ((select private.configkit_is_site_admin()));

create policy "matterport_discover_reports_site_admin_update"
on public.matterport_discover_reports
for update to authenticated
using ((select private.configkit_is_site_admin()))
with check ((select private.configkit_is_site_admin()) and status in ('open','reviewing','resolved','dismissed'));

grant update (status) on public.matterport_discover_reports to authenticated;
