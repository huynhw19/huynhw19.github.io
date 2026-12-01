# Enterprise jobs for Builder Discussion

The Builder Discussion page shows the jobs section to signed-in accounts whose Supabase `user_metadata.account_type` is `enterprise` or `organization`. This account type is self-declared and controls the interface only; it is not verified organization status or an authorization role.

## Configure the Supabase table

Run this SQL once in the Supabase SQL Editor for the project configured in `auth-config.js`:

```sql
create table if not exists public.enterprise_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company_name text not null check (char_length(company_name) between 1 and 120),
  title text not null check (char_length(title) between 1 and 120),
  location text not null default '' check (char_length(location) <= 120),
  employment_type text not null default '' check (char_length(employment_type) <= 80),
  description text not null check (char_length(description) between 1 and 5000),
  application_url text not null default '' check (char_length(application_url) <= 2048),
  created_at timestamptz not null default now()
);

alter table public.enterprise_jobs enable row level security;
grant select, insert on public.enterprise_jobs to authenticated;

create policy "Signed-in users can read enterprise jobs"
  on public.enterprise_jobs for select to authenticated using (true);

create policy "Signed-in users can post jobs as themselves"
  on public.enterprise_jobs for insert to authenticated
  with check ((select auth.uid()) = user_id);
```

The insert policy verifies that a signed-in user can only create a listing under their own user ID. It deliberately does not treat editable `user_metadata` as a security boundary. The account-type check in the page is only a convenience for showing or hiding the form; any authenticated user who calls the table API directly can create a listing as themselves.

## Use and safety

Listings are visible to signed-in users. Do not include confidential information or sensitive personal data. Validate application URLs and job content before following or acting on them.

If the product needs verified enterprise-only posting, add a trusted server-managed organization membership or role system. Assign those roles only through an authenticated server-side administrative process (for example, Supabase Auth Admin setting `app_metadata`), then enforce that trusted role in both the database policy and the UI. Do not use client-editable `user_metadata` for authorization.
