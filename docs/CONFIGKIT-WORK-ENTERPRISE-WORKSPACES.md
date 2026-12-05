# ConfigKit Work, Organization & Enterprise Workspaces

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
