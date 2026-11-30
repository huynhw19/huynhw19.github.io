# ConfigKit Cloud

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
