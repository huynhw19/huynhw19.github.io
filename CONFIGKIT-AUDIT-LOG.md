# ConfigKit Audit Log

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this guide as a companion to the current repository and deployed website. Availability and behaviour may depend on the latest release, account permissions, and connected-service configuration.


The administrator audit log is available at `/admin-audit.html` and is linked from the Admin Dashboard.

## Data model

`public.configkit_audit_events` stores:
- `actor_user_id`: authenticated user who performed the action, when known.
- `target_user_id`: account affected by the action. This can differ from the actor.
- `action_key`, `entity_type`, `entity_id`: event classification and affected object.
- `outcome`, `source`, `details`, `created_at`: result, origin, minimal metadata and server timestamp.

User IDs are intentionally stored without foreign keys so audit history survives account deletion. Sensitive values (passwords, tokens, email addresses, recovery codes, cookies and session values) must not be written to `details`.

## Access model

- RLS is enabled.
- `anon` and `authenticated` have no table privileges.
- Reads and writes are mediated by the `configkit-audit-events` Edge Function using a service-role client.
- The Edge Function verifies the Supabase user, checks the ConfigKit owner/admin role for listing, and only permits a fixed set of event keys for recording.
- Ordinary users cannot update or delete audit rows through the Data API.

## Current event coverage

- Successful sign-ins from the shared ConfigKit auth client.
- Security alert events mirrored from `configkit_security_alerts`.
- Platform-owner events mirrored from `configkit_platform_audit_logs`.
- Admin warnings, suspensions and restorations from `configkit-admin-users`.

Coverage is intentionally explicit: actions not yet wired to these sources will not appear. Add a server-side audit insert or a trusted source-table trigger when a new sensitive action is introduced. Never rely on a browser-supplied actor ID; the Edge Function derives the actor from the verified session.

## Deployment

- Database schema: `CONFIGKIT-AUDIT-EVENTS.sql`
- Existing-source triggers: `CONFIGKIT-AUDIT-MIRROR.sql`
- Edge Function: Supabase `configkit-audit-events`
- Admin page: `admin-audit.html`


---

## 🌟 A better way to use this guide

Start with the section that matches your goal, then follow any prerequisites before changing the project. If you are exploring, read the overview first. If you are troubleshooting, identify the exact page, action, and expected result before making edits.

### Recommended workflow

1. **Review the current state.** Check the latest source and confirm whether the relevant change is already deployed.
2. **Plan a focused change.** Prefer small, understandable updates over broad edits that are difficult to review.
3. **Protect user data.** Keep private information, credentials, access tokens, and account-specific details out of public files and reports.
4. **Validate the outcome.** Check syntax where applicable, test the relevant workflow, and review both successful and unsuccessful paths.
5. **Record the result.** Note what changed, what was tested, and what remains unverified.

### 🔐 Safety and privacy reminders

- Never commit service-role keys, private keys, OAuth secrets, passwords, or recovery codes.
- Use least-privilege access and enforce authorization on the server or database, not only by hiding interface controls.
- Treat external links and uploaded files as untrusted until reviewed.
- Avoid collecting personal information that is not necessary for the feature. Redact screenshots and logs before sharing them.
- Do not describe a planned or partially tested capability as fully operational.

### 🧭 When you need help

Capture the exact error, the page or feature involved, and clear reproduction steps. Check whether the problem is in the browser, the deployed site, or a connected service. Share only redacted evidence and never include secrets. If the issue may affect security or privacy, use the project's private reporting route rather than a public discussion.

### 📝 Keep the documentation fresh

When the product changes, update the relevant steps, links, examples, and known limitations. Prefer plain language, descriptive headings, accessible formatting, and examples that are safe to copy. Remove obsolete instructions so readers are not left choosing between conflicting versions.

**Clear documentation makes ConfigKit easier to explore, improve, and trust.** 💛
