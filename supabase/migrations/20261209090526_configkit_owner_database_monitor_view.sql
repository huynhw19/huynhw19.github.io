create or replace view public.configkit_owner_database_monitor
with (security_invoker = true)
as
with owner_gate as (
  select (select auth.uid()) = 'dc7d85d3-e40c-4002-87ea-8df7f904a3ed'::uuid as allowed
),
metrics as (
  select 'database'::text as record_type, 'Database'::text as section,
         'Database name'::text as label, current_database()::text as details,
         null::bigint as number_value, null::text as unit,
         'info'::text as severity, 'postgres'::text as source,
         now() as recorded_at, null::text as user_reference, null::text as page_path
  union all
  select 'database','Database','PostgreSQL version',current_setting('server_version'),
         null::bigint,null::text,'info','postgres',now(),null::text,null::text
  union all
  select 'metric','Database','Database size',pg_size_pretty(pg_database_size(current_database())),
         pg_database_size(current_database())::bigint,'bytes','info','postgres',now(),null::text,null::text
  union all
  select 'metric','Database','Public tables',count(*)::text,
         count(*)::bigint,'tables','info','information_schema',now(),null::text,null::text
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind in ('r','p')
  union all
  select 'metric','Database','Client connections',count(*)::text,
         count(*)::bigint,'connections','info','pg_stat_activity',now(),null::text,null::text
    from pg_stat_activity where datname=current_database() and backend_type='client backend'
  union all
  select 'metric','Error log','SQL Studio errors',count(*)::text,
         count(*)::bigint,'errors','warning','configkit_owner_sql_activity',now(),null::text,null::text
    from public.configkit_owner_sql_activity where event_type='error'
  union all
  select 'metric','Error log','Browser errors',count(*)::text,
         count(*)::bigint,'errors','warning','configkit_browser_error_logs',now(),null::text,null::text
    from public.configkit_browser_error_logs
   where event_type ilike '%error%' or event_type ilike '%failed%' or event_type ilike '%rejection%'
),
sql_errors as (
  select 'error'::text as record_type, 'Error log'::text as section,
         coalesce(nullif(file_name,''),'SQL Studio')::text as label,
         coalesce(detail,'No additional details.')::text as details,
         null::bigint as number_value, null::text as unit,
         'error'::text as severity, 'configkit_owner_sql_activity'::text as source,
         created_at as recorded_at, null::text as user_reference, null::text as page_path
    from public.configkit_owner_sql_activity where event_type='error'
),
browser_errors as (
  select 'error'::text as record_type, 'Error log'::text as section,
         coalesce(nullif(event_type,''),'Browser error')::text as label,
         concat_ws(E'\n',message,detail)::text as details,
         null::bigint as number_value, null::text as unit,
         'error'::text as severity, 'configkit_browser_error_logs'::text as source,
         created_at as recorded_at, user_id::text as user_reference, page_path::text
    from public.configkit_browser_error_logs
   where event_type ilike '%error%' or event_type ilike '%failed%' or event_type ilike '%rejection%'
)
select m.* from metrics m cross join owner_gate g where g.allowed
union all
select e.* from sql_errors e cross join owner_gate g where g.allowed
union all
select e.* from browser_errors e cross join owner_gate g where g.allowed;

revoke all on table public.configkit_owner_database_monitor from public, anon, authenticated;
grant select on table public.configkit_owner_database_monitor to authenticated;
