-- Allow the additional source-file activity events emitted by the owner SQL Studio.
alter table public.configkit_owner_sql_activity
  drop constraint if exists configkit_owner_sql_activity_event_type_check;

alter table public.configkit_owner_sql_activity
  add constraint configkit_owner_sql_activity_event_type_check
  check (event_type in (
    'created',
    'saved',
    'renamed',
    'deleted',
    'opened',
    'copied_to_editor',
    'error',
    'source_opened',
    'source_index_loaded',
    'source_saved_as_copy'
  ));
