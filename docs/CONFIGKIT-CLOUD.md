# ConfigKit Cloud

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Pair this reference with the latest project source and deployed experience. Check current availability and prerequisites before making changes.


ConfigKit Cloud is the unified control plane for ConfigKit workspaces, projects, existing products and future hosted services.

## Live console

- [Open ConfigKit Cloud](https://huynhw19.github.io/cloud.html)
- [Main ConfigKit dashboard](https://huynhw19.github.io/dashboard.html)

## Product direction

One cloud platform for:
- Website and application hosting
- Private cloud file storage
- Managed data projects, backups and recovery
- Developer APIs, extensions, SDKs and webhooks
- Teams, organizations and role-based access
- Administration, monitoring, usage and service health
- Security, quotas and future billing

## Implemented foundation (Phase 1)

- Authenticated Cloud Console using the existing ConfigKit Supabase Auth session.
- Workspace creation and workspace selection.
- Initial owner membership.
- Cloud project creation for website, app, API, data and workspace project types.
- Project list, workspace member count and recent activity.
- Row-level security on all five Cloud tables.
- Private-schema authorization helpers to avoid recursive RLS policy evaluation.
- Cloud Console links to the existing Drive, Extensions, Forms and Scratch Studio services.
- Main dashboard navigation entry.

## Database model

| Table | Purpose |
| --- | --- |
| configkit_cloud_workspaces | Workspace ownership, name and slug |
| configkit_cloud_workspace_members | Workspace roles |
| configkit_cloud_projects | Projects within a workspace |
| configkit_cloud_project_events | Workspace activity feed |
| configkit_cloud_usage | Metering foundation; backend ingestion not enabled |

Authorization helpers live in the non-exposed `private` schema. They are SECURITY DEFINER functions with an empty search path, explicit `auth.uid()` checks, and execute permission granted only to authenticated users. Public workspace and project tables have RLS enabled and explicit grants.

## Current limitations

The console is a real workspace/project control plane, not yet a general-purpose hosting provider. It does not currently deploy sites, provision databases, manage custom domains, invite team members, ingest usage metrics, enforce quotas, or process billing. Those are subsequent implementation phases and are deliberately labelled as planned in the UI.

The first owner membership is created by the signed-in user after workspace creation. Team invitations and role changes require a trusted server-side workflow before they should be enabled.

## Roadmap

1. **Control plane (started):** workspace/project model, access policies, event history and console.
2. **Team management:** secure invitations, role changes, member removal, organization settings and audit trail.
3. **Developer platform:** project-scoped credentials, API gateway policies, webhooks, SDKs and deployment hooks.
4. **Hosting:** build pipeline, deployment artifacts, preview environments, domains, TLS and logs.
5. **Cloud data:** managed database project lifecycle, backup schedules, restore workflows and retention.
6. **Drive integration:** workspace storage, shared folders, quotas, file lifecycle and recovery.
7. **Operations:** health checks, metrics, alerting, usage ingestion and admin operations.
8. **Plans and billing:** transparent quotas, usage summaries, invoices and payment integration.

## Security principles

- Never expose Supabase service-role or secret keys in browser code.
- Keep authorization checks in database policies and trusted server functions.
- Scope every resource to a workspace and verify membership for every operation.
- Use separate project credentials and least-privilege scopes.
- Record sensitive administrative changes in append-only audit records.
- Do not display a service as operational until its backend and tests are complete.

## Additional foundations added

The service metadata layer now includes:
- Deployment records with environment/provider/status metadata.
- Custom domain records and verification status.
- Managed data-instance records and backup metadata.
- Workspace invitation records.
- Append-only-by-policy admin audit entries.
- Plan, subscription and invoice metadata tables.

The Cloud Console now shows team membership, deployment history, custom domains, managed data projects, usage, audit and billing sections. Existing ConfigKit users can be added to a workspace by user UUID with an assigned non-owner role.

These are control-plane records, not infrastructure automation. Domain registration does not configure DNS or TLS; data-instance registration does not provision a database; deployment records do not trigger a build; usage rows require a trusted ingestion service; and billing metadata requires a verified payment-provider webhook. Email invitation delivery and acceptance are not yet connected.

## Security notes

- Workspace owners cannot be replaced or promoted through ordinary member-role updates.
- Owners/admins can add, update and remove non-owner workspace members.
- Developers can register pending domain and planned data-resource metadata.
- Sensitive billing, backup and administrative audit records are restricted to workspace owners/admins.
- The browser never stores database passwords, service-role keys or provider secrets.

## Console interaction status

- Existing account membership can be added by workspace owner/admin using the account's Supabase user UUID.
- Custom domain names can be registered as pending records; DNS challenge, domain routing and TLS issuance are not active.
- Managed data resources can be registered as planned records; no external database project is provisioned.
- Deployment, usage, billing and backup sections are visibility surfaces awaiting trusted service adapters.
- Initial workspace owner membership is explicitly permitted only when the authenticated user is the workspace owner.
- Client-created deployment/domain/data records are constrained to queued/pending/planned states respectively; client users cannot mark them ready or inject deployment URLs/external database IDs.

## Team invitations

Workspace owners and admins can send email invitations with the `configkit-cloud-invitations` Edge Function. It uses the authenticated caller's session, checks workspace ownership/admin membership on the server, creates a seven-day pending invitation, and asks Supabase Auth to email the invite link. Invite acceptance is verified against the signed-in account's email before adding a workspace membership. Owners/admins can revoke pending invitations; invitation actions are written to the administration audit log.

The invite redirect is `https://huynhw19.github.io/cloud.html?cloud_invite=<invitation-id>`. Ensure this URL is permitted in Supabase Auth's redirect URL allow-list. Email delivery depends on the project's Supabase Auth SMTP/email provider being configured and verified. Accounts that already exist in ConfigKit should still be added using their existing user UUID; the invitation flow intentionally does not send a second signup invitation to an existing account.

The Edge Function is deployed with JWT verification enabled. Its service-role key is used only server-side and is never exposed to the browser. The browser calls the function with the signed-in user's session; database RLS remains in place for normal client-side workspace operations.

## Shared Cloud Drive

A private Supabase Storage bucket `configkit-cloud-files` is now provisioned with a 50 MB per-file limit. Objects use the path structure `workspace_id/user_id/filename`. Workspace members can list and download files within their workspace; upload is limited to owner/admin/developer roles; an uploader or workspace owner/admin can delete files. Storage object policies validate workspace membership independently of the database table policies.

The Cloud Console supports upload, list and download, and permitted deletion of shared workspace files. The bucket is private; downloads are authenticated and no public file URLs are generated.

## Developer tools

The existing ConfigKit Extensions API and developer console are linked from Cloud. It already provides extension registration, scopes, owner approvals, token creation/revocation and audit. Workspace-specific API credentials, webhooks and SDK packages remain future integration work.

The Cloud Console calculates a live shared Drive byte total from the private bucket's listed file metadata. This is a current storage measurement only; plan quotas, enforcement, and billing meter ingestion are not active.

The Cloud Console hides workspace administration and build controls from viewers, and hides owner/admin member management from non-admin roles. Database RLS remains the authoritative permission boundary.


---

## 🌟 Get the most from this guide

Begin with the overview, then follow the relevant steps and prerequisites. If a feature depends on a signed-in account, permission, database object, or external service, confirm that dependency before troubleshooting. Keep changes focused and verify the current implementation rather than assuming an older example is still exact.

### A reliable workflow

1. Identify the goal and the exact page or service involved.
2. Review existing features and project patterns before adding anything new.
3. Make one small, reviewable change at a time.
4. Test with safe sample data and check both expected and error paths.
5. Record the outcome, including anything that remains pending or unverified.

### 🔐 Privacy and security essentials

Never commit passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes. Enforce permissions in trusted server/database logic, not only in the interface. Minimise personal data, redact logs and screenshots, and treat external files and content as untrusted input.

### 🧭 Troubleshooting

Confirm the account, URL, and deployment first. Read the complete error and identify whether it comes from the browser, application, database, or provider. Reproduce it with safe test data and avoid repeating actions that may already have changed records. Share only redacted details when requesting help.

### 📝 Keep the documentation useful

Update instructions and links when the feature changes. Prefer accessible headings, clear language, descriptive links, and accurate examples. Keep known limitations visible and separate verified functionality from planned work.

**Clear documentation helps everyone use and improve ConfigKit.** 💛
