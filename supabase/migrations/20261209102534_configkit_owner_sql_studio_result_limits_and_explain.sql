create or replace function public.configkit_owner_execute_sql(p_sql text, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_sql text := btrim(coalesce(p_sql, ''));
  v_check_sql text;
  v_exec_sql text;
  v_mode text := lower(coalesce(p_mode, ''));
  v_rows bigint := 0;
  v_result jsonb := '[]'::jsonb;
  v_plan jsonb;
  v_close integer;
begin
  if v_sql = '' then raise exception 'SQL query is empty'; end if;
  if v_mode not in ('read','explain','change') then raise exception 'Choose read, explain, or change mode'; end if;
  perform set_config('statement_timeout', '15000', true);
  perform set_config('lock_timeout', '5000', true);

  if v_mode in ('read','explain') then
    v_check_sql := v_sql;
    loop
      v_check_sql := ltrim(v_check_sql);
      if v_check_sql = '' then
        raise exception 'SQL query is empty';
      elsif left(v_check_sql, 2) = '--' then
        v_close := strpos(v_check_sql, chr(10));
        if v_close = 0 then v_check_sql := '';
        else v_check_sql := substr(v_check_sql, v_close + 1); end if;
      elsif left(v_check_sql, 2) = '/*' then
        v_close := strpos(v_check_sql, '*/');
        if v_close = 0 then raise exception 'Unterminated SQL comment'; end if;
        v_check_sql := substr(v_check_sql, v_close + 2);
      else exit;
      end if;
    end loop;

    if v_mode = 'read' and v_check_sql !~* '^(select|values|table)([[:space:]]|$)' then
      raise exception 'Read mode only accepts SELECT, VALUES, or TABLE statements';
    end if;
    if v_mode = 'explain' and v_check_sql !~* '^select([[:space:]]|$)' then
      raise exception 'Explain mode only accepts a SELECT statement';
    end if;

    v_exec_sql := regexp_replace(rtrim(v_sql), ';[[:space:]]*$', '');
    if v_mode = 'explain' then
      execute format('EXPLAIN (FORMAT JSON) %s', v_exec_sql) into v_plan;
      return jsonb_build_object('mode','explain','plan',v_plan);
    end if;

    execute format(
      'select coalesce(jsonb_agg(to_jsonb(q)), ''[]''::jsonb), count(*) from (select * from (%s) as source_query limit 251) as q',
      v_exec_sql
    ) into v_result, v_rows;

    if v_rows > 250 then
      select coalesce(jsonb_agg(value order by ordinality), '[]'::jsonb)
        into v_result
        from jsonb_array_elements(v_result) with ordinality
        where ordinality <= 250;
    end if;

    return jsonb_build_object('mode','read','rows',v_result,'row_count',least(v_rows,250),'truncated',v_rows > 250,'max_rows',250);
  end if;

  execute v_sql;
  get diagnostics v_rows = row_count;
  return jsonb_build_object('mode','change','message','Statement executed','affected_rows',v_rows);
end;
$$;

revoke all on function public.configkit_owner_execute_sql(text,text) from public, anon, authenticated;
grant execute on function public.configkit_owner_execute_sql(text,text) to service_role;
comment on function public.configkit_owner_execute_sql(text,text) is 'Internal ConfigKit owner SQL runner. Callable only by service_role; requests must pass owner verification in configkit-owner-sql-runner Edge Function. Read results are capped at 250 rows; statement and lock timeouts apply.';
