-- Account self-service policies for the ConfigKit account settings page.
-- Keep existing public job discovery and anonymous homepage newsletter signup intact.

alter table public.configkit_newsletter_subscribers
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

drop policy if exists "Users can view their own newsletter subscription" on public.configkit_newsletter_subscribers;
create policy "Users can view their own newsletter subscription"
  on public.configkit_newsletter_subscribers
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can subscribe for their own account" on public.configkit_newsletter_subscribers;
create policy "Users can subscribe for their own account"
  on public.configkit_newsletter_subscribers
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'active'
    and source = 'account-settings'
    and lower(email) = lower(coalesce((select email from auth.users where id = (select auth.uid())), ''))
  );

drop policy if exists "Users can update their own newsletter subscription" on public.configkit_newsletter_subscribers;
create policy "Users can update their own newsletter subscription"
  on public.configkit_newsletter_subscribers
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own newsletter subscription" on public.configkit_newsletter_subscribers;
create policy "Users can delete their own newsletter subscription"
  on public.configkit_newsletter_subscribers
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own enterprise jobs" on public.enterprise_jobs;
create policy "Users can update their own enterprise jobs"
  on public.enterprise_jobs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own enterprise jobs" on public.enterprise_jobs;
create policy "Users can delete their own enterprise jobs"
  on public.enterprise_jobs
  for delete to authenticated
  using ((select auth.uid()) = user_id);
