create or replace function private.configkit_business_add_workspace_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.configkit_business_workspace_members(workspace_id,user_id,role,status)
  values (NEW.id, NEW.owner_id, 'owner', 'active');
  return NEW;
end;
$$;
revoke all on function private.configkit_business_add_workspace_owner() from public, anon, authenticated;

drop trigger if exists configkit_business_workspace_owner_member on public.configkit_business_workspaces;
create trigger configkit_business_workspace_owner_member
after insert on public.configkit_business_workspaces
for each row execute function private.configkit_business_add_workspace_owner();

create or replace function public.create_configkit_business_workspace(p_name text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_type text := coalesce(auth.jwt() -> 'user_metadata' ->> 'account_type', '');
  v_name text := btrim(coalesce(p_name, ''));
  v_workspace_id uuid;
begin
  if v_user_id is null then raise exception 'Sign in before creating a workspace.'; end if;
  if v_type not in ('work','organization','enterprise') then
    raise exception 'Choose a Work, Organization, or Enterprise account type first.';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Workspace name must be between 2 and 120 characters.';
  end if;
  insert into public.configkit_business_workspaces(owner_id,name,workspace_type)
  values (v_user_id,v_name,v_type)
  returning id into v_workspace_id;
  return v_workspace_id;
end;
$$;
revoke all on function public.create_configkit_business_workspace(text) from public, anon;
grant execute on function public.create_configkit_business_workspace(text) to authenticated;
