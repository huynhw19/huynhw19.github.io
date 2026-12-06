# Comprehensive ConfigKit Audit Capture

## What is now captured

- Every INSERT, UPDATE and DELETE on the public application tables, except the central audit table and existing audit-source tables that are mirrored separately.
- Authentication account creation, updates and deletion in `auth.users`.
- Storage object creation, metadata updates and deletion in `storage.objects`.
- Existing platform-owner and security-alert audit records.
- Existing administrator, workspace, cloud, extension and response audit records.
- The previously wired sign-in and admin moderation events.

The live schema currently has 263 public tables. Database triggers were installed on 252 of them; the remaining tables are audit sources or the central audit table and are handled separately to avoid recursion and duplicate events.

## Privacy safeguards

Audit entries store operation names, table/entity names, UUIDs, and a filtered list of changed column names. They do not copy row contents, document text, messages, note bodies, file names, file paths, passwords, email addresses, phone numbers, access tokens, encrypted values, recovery codes, or session secrets.

Storage logs contain only the storage object UUID, owner UUID, operation and bucket identifier.

## Actor and target attribution

- Actor is taken from the verified PostgREST JWT subject whenever available.
- Target is inferred from common user-reference columns.
- Existing audit sources retain their explicit actor and target fields.
- For service-role Edge Functions that bypass the user's JWT context, the database trigger may only know the target. Such functions must explicitly write a central audit event after verifying the caller with `auth.getUser(token)`.

## Admin UI

The Audit Log page includes a Database changes filter.

## Important scope note

This is broad database-level coverage, not a claim that every external action (for example, a third-party OAuth provider event or an email provider delivery) is captured. Those require their own verified webhook or Edge Function audit event. Failed operations that never reach the database also require explicit server-side event logging.
