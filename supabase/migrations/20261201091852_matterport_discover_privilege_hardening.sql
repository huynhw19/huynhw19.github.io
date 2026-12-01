revoke all privileges on table
  public.matterport_discover_follows,
  public.matterport_discover_likes,
  public.matterport_discover_collections,
  public.matterport_discover_collection_items,
  public.matterport_discover_history,
  public.matterport_discover_reports
from public, anon, authenticated;

grant select on public.matterport_discover_collections to anon, authenticated;
grant insert, update, delete on public.matterport_discover_collections to authenticated;

grant select on public.matterport_discover_collection_items to anon, authenticated;
grant insert, delete on public.matterport_discover_collection_items to authenticated;
grant update (position) on public.matterport_discover_collection_items to authenticated;

grant select, insert, delete on public.matterport_discover_follows to authenticated;
grant select, insert, delete on public.matterport_discover_likes to authenticated;
grant select, insert, update on public.matterport_discover_history to authenticated;
grant select, insert on public.matterport_discover_reports to authenticated;
grant update (status) on public.matterport_discover_reports to authenticated;
