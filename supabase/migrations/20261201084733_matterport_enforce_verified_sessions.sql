do $$
declare t text;
begin
 foreach t in array array['matterport_projects','matterport_project_members','matterport_project_comments','matterport_project_notes','matterport_project_favourites','matterport_project_activity'] loop
  execute format('drop policy if exists %I on public.%I',t||'_verified_session',t);
  execute format('create policy %I on public.%I as restrictive for all to authenticated using ((auth.jwt()->>''client_id'') is null and (select private.email_2fa_access_allowed())) with check ((auth.jwt()->>''client_id'') is null and (select private.email_2fa_access_allowed()))',t||'_verified_session',t);
 end loop;
end $$;