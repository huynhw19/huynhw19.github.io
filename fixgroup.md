# Fix ConfigKit groups

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Keep this reference in step with the latest project source and deployed experience. Verify environment-specific details before acting.


Use this guide if `groups.html` is not showing groups you created, or if group creation/joining is failing. The groups feature depends on both the static site configuration and Supabase database setup; adding this document by itself does not change either service.

## Quick fix (most common)

If **Create group** shows `function gen_random_bytes(integer) does not exist`, or **Join group** shows `column reference "group_id" is ambiguous`, the group functions in Supabase need updating. In the Supabase Dashboard open **SQL Editor**, choose the project used by the site, paste the whole of [`GROUPS-REPAIR.sql`](GROUPS-REPAIR.sql), and click **Run**. Then reload `groups.html` and try again.

## 1. Sign in and check the page

1. Open the deployed site and sign in at `login.html`.
2. Open `groups.html` and refresh the page.
3. Note the exact status or error shown on the page. If it says groups are not configured, confirm `auth-config.js` points to the intended Supabase project and check that the required groups schema and RPC functions exist in that project.

## 2. Repair groups missing their creator membership

A group will not appear in **Your groups** unless its creator has a corresponding row in `configkit_group_members`. In the Supabase Dashboard, open **SQL Editor**, select the correct project, and run the contents of [`GROUPS-REPAIR.sql`](GROUPS-REPAIR.sql).

The repair inserts membership rows for existing group creators that are missing them. It is safe to run again. The verification query at the end should return `0` for `groups_missing_creator_membership`. Then reload `groups.html` while signed in as the creator.

> Run this SQL only in the Supabase project used by the deployed site. Do not paste credentials or profile data into SQL or public issue reports.

## 3. If creating or joining still fails

- **Check the database objects:** Confirm the groups schema and the `create_configkit_group` and `join_configkit_group` RPCs exist in the correct Supabase project. Review the relevant SQL migrations before applying any database change.
- **Check browser configuration:** In `auth-config.js`, verify `supabaseUrl` and `supabaseAnonKey` point to that same project. The anon/publishable key is intended for browser use; never put a service-role key in the site.
- **Check sign-in:** Sign out and back in, then retry. Groups actions require an authenticated Supabase session.
- **Check the database error:** In Supabase SQL Editor, verify both tables exist (`configkit_groups` and `configkit_group_members`) and that RLS is enabled. Reapply the relevant setup only after reviewing the SQL and any existing policies; policy creation statements may need adjustment if they already exist.
- **Check deployment and browser errors:** Ensure the latest site files are deployed. Open the browser developer console/network panel and look for failed requests to Supabase or JavaScript errors. A blocked CDN request can also prevent the Supabase client from loading.
- **Invite not accepted:** Use the complete invite code exactly as shared, and confirm the group still exists in the same Supabase project.

After any database or configuration change, reload the page and test again. If it remains broken, record the exact on-page error and the relevant Supabase error code/message (remove email addresses, tokens, invite codes, and other private values before sharing). Do not share access tokens, passwords, OAuth secrets, service-role keys, or invite codes publicly.


---

## 🌟 Make your ConfigKit workflow smoother

Start with the goal of the task, check any prerequisites, and follow the instructions in order where a sequence is provided. If the current interface or source differs from an example, pause and confirm the latest behaviour before proceeding.

### A practical checklist

- [ ] Confirm the correct page, file, account, and environment.
- [ ] Check whether an equivalent feature or fix already exists.
- [ ] Keep the change focused and preserve unrelated behaviour.
- [ ] Use safe sample data and protect private information.
- [ ] Test the relevant success and failure paths.
- [ ] Record what is complete and what remains unverified.

### 🔐 Privacy and security

Never commit passwords, private keys, service-role keys, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and trusted server-side checks for sensitive actions. Redact personal information from logs, screenshots, and public reports. Treat external content and unknown files as untrusted until reviewed.

### 🧭 Troubleshooting

Confirm the current deployment, exact URL, and signed-in account. Read the complete error message and identify whether the issue belongs to the browser, the application, a database policy, or an external service. Reproduce it with safe test data and change one thing at a time. Share only redacted steps and evidence when asking for help.

### 📝 Documentation maintenance

Update this guide when the underlying feature changes. Prefer clear language, accessible headings, descriptive links, and examples that match the current implementation. Keep known limitations visible and distinguish planned work from verified functionality.

**Thanks for helping make ConfigKit better for everyone.** 💛
