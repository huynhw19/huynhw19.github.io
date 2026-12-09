-- Allow read-only SQL files to start with comments and end with a semicolon.
create or replace function public.configkit_owner_execute_sql(p_sql text, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_sql text := btrim(coalesce(p_sql, ''));
  v_exec_sql text;
  v_check_sql text;
  v_mode text := lower(coalesce(p_mode, ''));
  v_rows bigint := 0;
  v_result jsonb := '[]'::jsonb;
  v_close integer;
begin
  if v_sql = '' then
    raise exception 'SQL query is empty';
  end if;
  if v_mode not in ('read','change') then
    raise exception 'Choose read or change mode';
  end if;
  if v_mode = 'read' then
    v_check_sql := v_sql;
    loop
      v_check_sql := ltrim(v_check_sql);
      if v_check_sql = '' then
        raise exception 'SQL query is empty';
      elsif left(v_check_sql, 2) = '--' then
        v_close := strpos(v_check_sql, E'\\n');
        if v_close = 0 then
          v_check_sql := '';
        else
          v_check_sql := substr(v_check_sql, v_close + 1);
        end if;
      elsif left(v_check_sql, 2) = '/*' then
        v_close := strpos(v_check_sql, '*/');
        if v_close = 0 then
          raise exception 'Unterminated SQL comment';
        end if;
        v_check_sql := substr(v_check_sql, v_close + 2);
      else
        exit;
      end if;
    end loop;

    if v_check_sql !~* '^(select|values|show|explain|table)([[:space:]]|$)' then
      raise exception 'Read mode only accepts SELECT, VALUES, SHOW, EXPLAIN, or TABLE statements';
    end if;

    v_exec_sql := regexp_replace(rtrim(v_sql), ';[[:space:]]*$', '');
    execute format('select coalesce(jsonb_agg(to_jsonb(q)), ''[]''::jsonb) from (%s) as q', v_exec_sql)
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
