create or replace function private.can_access_kids_presence(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare friendship_key uuid;
begin
  if p_topic !~ '^kids-presence:[0-9a-f-]{36}$' then
    return false;
  end if;
  friendship_key := split_part(p_topic, ':', 2)::uuid;
  return (select private.can_access_kids_friendship(friendship_key));
exception when others then
  return false;
end;
$function$;

revoke all on function private.can_access_kids_presence(text) from public, anon;
grant execute on function private.can_access_kids_presence(text) to authenticated;

drop policy if exists kids_presence_realtime_read on realtime.messages;
create policy kids_presence_realtime_read
on realtime.messages
for select
to authenticated
using (
  extension = 'presence'
  and (select private.can_access_kids_presence((select realtime.topic())))
);

drop policy if exists kids_presence_realtime_send on realtime.messages;
create policy kids_presence_realtime_send
on realtime.messages
for insert
to authenticated
with check (
  extension = 'presence'
  and (select private.can_access_kids_presence((select realtime.topic())))
);
