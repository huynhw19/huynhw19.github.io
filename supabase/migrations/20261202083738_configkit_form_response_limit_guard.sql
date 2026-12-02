-- Enforce response limits atomically inside Postgres, not only in the public Edge Function.
create or replace function public.configkit_enforce_form_response_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  current_limit integer;
  current_status text;
  is_accepting boolean;
  opens timestamptz;
  closes timestamptz;
  current_count bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.form_id::text, 0));
  select response_limit, status, accepting_responses, opens_at, closes_at
    into current_limit, current_status, is_accepting, opens, closes
    from public.configkit_forms
    where id = new.form_id;
  if current_status is distinct from 'published' or not coalesce(is_accepting, false) then
    raise exception 'This form is not accepting responses.' using errcode = '23514';
  end if;
  if opens is not null and now() < opens then
    raise exception 'This form is not open yet.' using errcode = '23514';
  end if;
  if closes is not null and now() >= closes then
    raise exception 'This form is closed.' using errcode = '23514';
  end if;
  if current_limit is not null then
    select count(*) into current_count from public.configkit_form_submissions where form_id = new.form_id;
    if current_count >= current_limit then
      raise exception 'This form has reached its response limit.' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.configkit_enforce_form_response_limit() from public, anon, authenticated;
drop trigger if exists configkit_form_response_limit_guard on public.configkit_form_submissions;
create trigger configkit_form_response_limit_guard before insert on public.configkit_form_submissions
  for each row execute function public.configkit_enforce_form_response_limit();
