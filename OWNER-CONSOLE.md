# ConfigKit Platform Owner Console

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
