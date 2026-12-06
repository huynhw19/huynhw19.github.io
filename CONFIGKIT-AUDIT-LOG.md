# ConfigKit Audit Log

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
