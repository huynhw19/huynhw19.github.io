-- Internal SQL execution function for ConfigKit's owner-verified Edge Function.
-- The service-role credential remains server-side and is never sent to the browser.
create or replace function public.configkit_owner_execute_sql(p_sql text, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_sql text := btrim(coalesce(p_sql, ''));
  v_mode text := lower(coalesce(p_mode, ''));
  v_rows bigint := 0;
  v_result jsonb := '[]'::jsonb;
begin
  if v_sql = '' then
    raise exception 'SQL query is empty';
  end if;
  if v_mode not in ('read','change') then
    raise exception 'Choose read or change mode';
  end if;
  if v_mode = 'read' then
    if v_sql !~* '^[[:space:]]*(select|values|show|explain|table)([[:space:]]|$)' then
      raise exception 'Read mode only accepts SELECT, VALUES, SHOW, EXPLAIN, or TABLE statements';
    end if;
    execute format('select coalesce(jsonb_agg(to_jsonb(q)), ''[]''::jsonb) from (%s) as q', v_sql)
      into v_result;
    return jsonb_build_object('mode','read','rows',v_result,'row_count',jsonb_array_length(v_result));
  end if;
  execute v_sql;
  get diagnostics v_rows = row_count;
  return jsonb_build_object('mode','change','message','Statement executed','affected_rows',v_rows);
end;
$$;
revoke all on function public.configkit_owner_execute_sql(text,text) from public, anon, authenticated;
grant execute on function public.configkit_owner_execute_sql(text,text) to service_role;
comment on function public.configkit_owner_execute_sql(text,text) is 'Internal ConfigKit owner SQL runner. Callable only by service_role; requests must pass owner verification in configkit-owner-sql-runner Edge Function.';
