# ConfigKit Platform Owner Console

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Use this document with the latest project source and deployed experience. Settings and availability can change over time.


The owner-only console is available at [owner-platform.html](https://huynhw19.github.io/owner-platform.html).

## Access model

- Supabase Auth identifies the signed-in account.
- The database checks membership in `configkit_platform_owners`; browser-side user IDs and editable metadata do not grant Owner access.
- The Owner catalogue and audit log have row-level security policies.
- Privileged RPCs check the current authenticated user against the Owner registry on every call.
- The first Owner is the account already assigned in `configkit_platform_owners`. Only an existing Owner can appoint another account. The final Owner cannot be revoked, and a user cannot revoke their own appointment from the console.
- Owner actions are recorded in `configkit_platform_audit_logs`.

## Console modules

- **Overview:** aggregate account, workspace and feature counts. It does not expose customer message content, private files, passwords, payment credentials or other private workspace content.
- **Feature catalogue:** 30 Work entries and 30 Organisation / Enterprise entries. Each entry has an enabled value and a rollout state (`available`, `preview`, `planned` or `disabled`).
- **Owner appointments:** appoint or revoke Owner accounts by existing Supabase Auth user ID.
- **Audit history:** review Owner feature changes and Owner appointments.

## Important implementation boundary

The 60 rows in `configkit_platform_features` are a central catalogue and rollout registry. A registry row does not, by itself, implement the corresponding product workflow or enforce a subscription entitlement. Each product module must read its feature key and enforce account-plan entitlements server-side before the feature can be described as shipped. The console deliberately labels these records as rollout controls rather than claiming all 60 product modules are complete.

## Database objects

- `public.configkit_platform_features`
- `public.configkit_platform_audit_logs`
- `public.configkit_owner_dashboard_summary()`
- `public.configkit_owner_list_owners()`
- `public.configkit_owner_grant_owner(uuid, text)`
- `public.configkit_owner_revoke_owner(uuid, text)`
- `public.configkit_owner_update_feature(text, boolean, text)`

Do not put a Supabase service-role key in the browser. Keep customer data access scoped to the existing workspace membership policies and use audited, purpose-limited support workflows when operational assistance is required.


---

## 🌟 A friendly path from reading to doing

Start by identifying the goal of the workflow and the prerequisites it depends on. Follow the documented sequence carefully, and pause if a step no longer matches the current interface. Examples are intended to explain the pattern; verify environment-specific values before using them.

### Before you make a change

1. Check the latest source and confirm whether the requested capability already exists.
2. Identify the account, role, and service permissions required.
3. Keep the change focused and preserve existing behaviour outside its intended scope.
4. Use safe test data and avoid exposing private account information.
5. Verify the result and record any remaining limitations.

### 🔐 Security and privacy essentials

Never store passwords, private keys, service-role keys, OAuth client secrets, access tokens, or recovery codes in this repository. Use least-privilege permissions and trusted server/database checks for sensitive actions. Do not rely on a hidden interface element as an authorization control. Review logs, screenshots, and examples before publishing them so personal information is not disclosed.

### 🧭 Troubleshooting guide

Confirm the exact URL and account, then check whether the latest version is deployed. Read the full error and identify whether it comes from the browser, application, database, or provider. Reproduce the issue with safe sample data and change one thing at a time. If you need help, share concise reproduction steps and redacted evidence.

### 📝 Keep this reference current

When the feature changes, update its steps, links, and examples in the same change. Use clear language, accessible headings, descriptive links, and honest status labels. Mark planned work separately from tested functionality.

**Clear, current documentation is part of a great ConfigKit experience.** 💛
