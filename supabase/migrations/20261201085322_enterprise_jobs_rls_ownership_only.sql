-- user_metadata is user-editable and must not be used as an authorization boundary.
-- The account_type field only controls whether the Builder Discussion UI shows the job form.
-- RLS enforces that authenticated users can create listings only for their own user_id.
drop policy if exists "Enterprise accounts can post jobs as themselves" on public.enterprise_jobs;

create policy "Signed-in users can post jobs as themselves"
  on public.enterprise_jobs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
