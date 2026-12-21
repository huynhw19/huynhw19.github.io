# Comprehensive ConfigKit Audit Capture

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this guide as a companion to the current repository and deployed website. Availability and behaviour may depend on the latest release, account permissions, and connected-service configuration.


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
