# ConfigKit Extensions

ConfigKit Extensions is the permission and integration registry for ConfigKit apps, external applications and AI agents.

## Current release

The first release provides:

- Signed-in users can create and publish extension listings.
- Creators declare which supported permissions an extension may request.
- Users can register multiple app identities they own. Each extension grant targets one specific app, and that app's owner explicitly approves a selected subset of the requested permissions.
- Owners can review active connections and revoke them.
- Permission requests, approvals, changes and revocations are written to an audit table.
- Database row-level security limits extension listings, grants and audit records to the relevant creator and owner.

Open the manager at <https://huynhw19.github.io/extensions.html>.

## Supported permission identifiers

| Permission | Meaning |
|---|---|
| `notes.read` | Read notes made available to the integration |
| `notes.write` | Create or update approved notes |
| `forms.read` | Read approved forms and responses |
| `forms.write` | Create or update approved forms |
| `drive.files.read` | Read approved files and metadata |
| `drive.files.write` | Create or update files in approved locations |
| `security.events.read` | Read security events explicitly exposed to the integration |

Read and write are separate permissions. A grant can contain only a subset of the scopes declared by the extension.

## Important runtime limitation

**A registry entry and an active grant do not, by themselves, grant access to application data.** The current release records app identities, the extension's requested permissions and each app owner's decision. It does not yet issue integration access tokens or expose a general-purpose data API.

Before a resource can be accessed, it must be connected through a server-side adapter that:

1. Authenticates the extension or external client.
2. Identifies the extension and the target app owner.
3. Checks that the grant is active and has not expired or been revoked.
4. Checks the exact resource and action scope on every request.
5. Applies the target resource's own ownership and privacy rules.
6. Writes an audit event for access and mutations.

Do not treat browser-supplied extension IDs, owner IDs, scopes or status values as proof of authorization. Do not put service-role keys or extension client secrets in browser code.

## Database

The Supabase project stores:

- `configkit_extension_apps` — app identities registered by their owners.\n- `configkit_extensions` — extension registry and declared permissions.
- `configkit_extension_grants` — owner-approved permissions and grant status.
- `configkit_extension_audit` — append-only history of requests and permission decisions.

All three tables have RLS enabled. Direct access is restricted to signed-in users and row policies. The audit writer runs in a private schema and is not an exposed RPC endpoint.

## External apps and AI agents

The registry supports `external` and `ai_agent` extension types. OAuth client registration, authorization-code/PKCE flows, token issuance, external developer verification and the scoped resource API are follow-up implementation work. ConfigKit's existing Connected Apps page is a separate OAuth-grant manager; this first Extensions release does not silently treat those OAuth grants as data-access grants.

Supabase's OAuth 2.1 server can provide an authorization-code foundation for third-party clients, but it must be configured and paired with a custom consent experience and a resource server that enforces ConfigKit's scopes. See the [Supabase OAuth server guide](https://supabase.com/docs/guides/auth/oauth-server/getting-started).

## Security model

- Least privilege: grant only the permissions needed.
- Explicit owner consent: no active grant is created without an owner action.
- Revocation: owners can set a grant to revoked.
- Scope validation: only supported permission identifiers are accepted, and grants cannot exceed the extension's declared permissions.
- Auditability: permission decisions are recorded with actor, owner, extension, event and scopes.
- Resource enforcement: each adapter must enforce grants server-side; UI visibility is never authorization.
