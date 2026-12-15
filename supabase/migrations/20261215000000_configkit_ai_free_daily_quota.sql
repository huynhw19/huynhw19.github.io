-- ConfigKit All-Access: shared daily AI usage budget for free accounts.
-- The private ledger is writable only by the Edge Function service role.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.configkit_ai_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);
alter table private.configkit_ai_daily_usage enable row level security;
revoke all on private.configkit_ai_daily_usage from public, anon, authenticated;
grant select, insert, update, delete on private.configkit_ai_daily_usage to service_role;

create or replace function private.consume_configkit_ai_daily_quota(p_user_id uuid, p_limit integer default 30)
returns table(allowed boolean, used integer, daily_limit integer, resets_at timestamptz)
language plpgsql
security definer
set search_path = pg_catalog, private
as $$
declare
  v_used integer;
  v_date date := (now() at time zone 'UTC')::date;
  v_reset timestamptz := ((date_trunc('day', now() at time zone 'UTC') + interval '1 day') at time zone 'UTC');
begin
  if p_user_id is null or p_limit < 1 or p_limit > 100 then
    raise exception 'Invalid quota arguments';
  end if;
  insert into private.configkit_ai_daily_usage as usage (user_id, usage_date, request_count, updated_at)
  values (p_user_id, v_date, 1, now())
  on conflict (user_id, usage_date) do update
    set request_count = usage.request_count + 1, updated_at = now()
    where usage.request_count < p_limit
  returning request_count into v_used;
  if found then
    return query select true, v_used, p_limit, v_reset;
  else
    select usage.request_count into v_used
    from private.configkit_ai_daily_usage as usage
    where usage.user_id = p_user_id and usage.usage_date = v_date;
    return query select false, coalesce(v_used, p_limit), p_limit, v_reset;
  end if;
end;
$$;
revoke all on function private.consume_configkit_ai_daily_quota(uuid, integer) from public, anon, authenticated;
grant execute on function private.consume_configkit_ai_daily_quota(uuid, integer) to service_role;

-- Public API schema wrapper is callable only with the server-side service role key.
create or replace function public.consume_configkit_ai_daily_quota(p_user_id uuid, p_limit integer default 30)
returns table(allowed boolean, used integer, daily_limit integer, resets_at timestamptz)
language sql
security definer
set search_path = pg_catalog, private
as $$
  select * from private.consume_configkit_ai_daily_quota(p_user_id, p_limit);
$$;
revoke all on function public.consume_configkit_ai_daily_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_configkit_ai_daily_quota(uuid, integer) to service_role;
