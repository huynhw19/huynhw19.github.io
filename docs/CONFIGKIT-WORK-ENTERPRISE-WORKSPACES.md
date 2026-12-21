# ConfigKit Work, Organization & Enterprise Workspaces

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This reference evolves with ConfigKit. Confirm current feature availability and permissions in the deployed experience.


## Account types
- Personal: existing ConfigKit personal experience, unchanged.
- Work: individual work account with a private workspace.
- Organization: organization workspace.
- Enterprise: enterprise workspace type. This label does not represent a paid plan, verified company, legal status, SSO, or an OpenAI/Supabase enterprise entitlement.

Work, Organization and Enterprise workspaces are created on first dashboard visit and persisted in Supabase. The first creator becomes the workspace owner.

## Supabase data model
- `configkit_business_workspaces`: workspace identity, type, description and preferences.
- `configkit_business_workspace_members`: active membership and owner/admin/manager/member/viewer roles.
- `configkit_business_workspace_tasks`: shared tasks.
- `configkit_business_workspace_projects`: shared projects.
- `configkit_business_workspace_announcements`: published member announcements.
- `configkit_business_workspace_audit`: database-triggered change history.

RLS scopes workspace data to active members. Owners manage membership roles; admins manage announcements and workspace settings; managers can create projects; owners, admins, managers and members can create tasks; viewers are read-only. Audit history is readable only by owners and admins. Private helper functions use a non-exposed schema and execute with a fixed search path. The workspace creation RPC runs as the caller (SECURITY INVOKER), with explicit authenticated grants and RLS. Public tables have explicit authenticated grants and RLS.

## Feature directories
Each Work dashboard and each Organization/Enterprise dashboard contains 30 feature cards. Cards link to existing ConfigKit tools or to the new workspace modules. Existing linked tools retain their existing account ownership and sharing permissions; they are not automatically converted to organisation-owned data.

## Limitations
- Account type and organization name are self-declared.
- Workspace invitations and email delivery are not part of this release.
- Role management applies to existing workspace members. No invitation or external email-delivery flow is included yet.
- Organization/Enterprise workspace creation does not grant paid enterprise features, legal verification, SSO, device management, or external email delivery.


---

## 🌟 Make this guide part of your workflow

Use the overview to understand the topic, then move to the relevant details and prerequisites. Check the current project state before relying on older examples. If a feature depends on a signed-in account, a role, or a connected service, confirm that dependency first.

### A smooth, responsible workflow

1. Identify the goal and the exact page or feature involved.
2. Check for existing functionality before proposing a duplicate.
3. Make focused, reviewable changes and preserve existing protections.
4. Use safe sample data and test the main path as well as likely failure cases.
5. Record the result and separate verified behaviour from pending work.

### 🔐 Privacy and security

Never publish passwords, private keys, service-role keys, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and enforce ownership in trusted server/database logic. Minimise personal information, redact screenshots and logs, and review external content before using it.

### 🧭 Troubleshooting

Confirm the URL, account, and deployment, then read the complete error. Identify whether the issue is in the interface, backend, database, or external provider. Reproduce it with safe test data and avoid repeated actions that could create duplicate records.

### 📝 Keep the guide fresh

Update links, instructions, examples, and limitations when the product changes. Use plain language, accessible headings, and descriptive links. Keep planned work clearly separate from features that have been implemented and tested.

**Thank you for helping ConfigKit stay welcoming and useful.** 💛
