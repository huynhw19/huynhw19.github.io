# ConfigKit Extensions

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This guide is a companion to the current project. Check the live website and repository when details may have changed between releases.


ConfigKit Extensions lets a developer publish an integration and lets an app owner approve narrowly scoped access to the owner's ConfigKit resources. The first API release supports external applications and AI agents using per-connection bearer tokens.

## User flow

1. A developer creates and publishes an extension, choosing the maximum permissions it may request.
2. An app owner registers the client app or AI agent in **My apps**.
3. The owner discovers an extension, chooses the registered client app and approves only the requested permissions they want to grant.
4. The owner creates an API token for that connection and shares it securely with the extension developer/operator.
5. The extension calls the API. Every request checks the token, extension status, app status, grant status, grant expiry and exact permission scope.
6. The owner can change the approved scope set later, inspect API activity, revoke an individual token or revoke the whole grant. The extension creator can update its requested permissions; newly requested scopes require explicit owner approval.

Open <https://huynhw19.github.io/extensions.html>.

## API endpoint

`https://gwhqnqzzlgslwgijkkpt.supabase.co/functions/v1/configkit-extensions-api`

All requests use HTTPS and POST with JSON. Include your ConfigKit project's publishable/anon key in the `apikey` header; it is a public project identifier, not a secret. The extension bearer token remains the credential that authorizes data access.

### Owner management actions

The web manager calls these actions using the owner's normal Supabase access token:

- `issue_token` — create a random `ckext_live_...` token for an active grant. The raw token is returned once; only its SHA-256 hash is stored.
- `list_tokens` — list token metadata (never the secret).
- `revoke_token` — revoke a specific token.
- `list_api_audit` — view recent API calls for a connection.

Tokens expire after 90 days by default. The owner can issue a token with a maximum lifetime of 365 days. Each token is limited to 120 API requests per minute. Grant revocation, app disabling or extension disabling automatically revokes all tokens for the affected connection; token revocation or expiry also blocks subsequent calls.

**Never put an extension token in browser JavaScript, a mobile app bundle, a public repository, logs, or a prompt.** Store it in the extension's server-side secret manager. A leaked token should be revoked and replaced.

### Extension requests

Use the token as a bearer credential. Also include the ConfigKit project's public publishable/anon key in the `apikey` header; it identifies the project but does not grant data access:

```http
POST /functions/v1/configkit-extensions-api
Authorization: Bearer ckext_live_REDACTED
apikey: YOUR_CONFIGKIT_PUBLISHABLE_KEY
Content-Type: application/json
```

Example request body:

```json
{
  "action": "request",
  "resource": "notes",
  "operation": "list",
  "data": {}
}
```

Example cURL (replace the token with a server-side secret):

```bash
curl -X POST 'https://gwhqnqzzlgslwgijkkpt.supabase.co/functions/v1/configkit-extensions-api' \
  -H 'Authorization: Bearer ckext_live_REDACTED' \
  -H 'apikey: YOUR_CONFIGKIT_PUBLISHABLE_KEY' \
  -H 'Content-Type: application/json' \
  -d '{"action":"request","resource":"notes","operation":"list","data":{}}'
```

### Supported resources and operations

| Resource | Operations | Required scope |
|---|---|---|
| `notes` | `list`, `get` | `notes.read` |
| `notes` | `create`, `update`, `delete` (soft delete) | `notes.write` |
| `forms` | `list`, `get` (includes up to 100 submissions) | `forms.read` |
| `forms` | `create`, `update` | `forms.write` |
| `drive.files` | `list`, `get` metadata | `drive.files.read` |
| `drive.files` | `create` folders, `update` metadata, `delete` (soft delete) | `drive.files.write` |
| `security.events` | `list`, `get` | `security.events.read` |

Use `data.id` for `get`, `update` and `delete` operations. Create/update operations accept only the documented fields for each resource. Results are restricted to the approving owner's account; a token cannot supply or override an owner ID.

**Drive limitation:** the current API exposes Drive item metadata and folder operations only. It does not expose binary file contents, signed download URLs, file creation or upload operations.

### Example: create a note

```json
{
  "action": "request",
  "resource": "notes",
  "operation": "create",
  "data": {
    "title": "Meeting summary",
    "content": "Decisions and next steps",
    "folder": "Work",
    "tags": ["meeting", "ai"]
  }
}
```

### Example: read a form and its responses

```json
{
  "action": "request",
  "resource": "forms",
  "operation": "get",
  "data": { "id": "FORM_UUID" }
}
```

## Permission identifiers

| Permission | Meaning |
|---|---|
| `notes.read` | Read notes |
| `notes.write` | Create, edit and soft-delete notes |
| `forms.read` | Read forms and their submissions |
| `forms.write` | Create and update forms |
| `drive.files.read` | Read Drive item metadata |
| `drive.files.write` | Create, update and soft-delete Drive item metadata |
| `security.events.read` | Read the owner's ConfigKit admin audit events |

Read and write permissions are separate. The API refuses an operation unless the corresponding scope is in the owner's granted scope list. The extension cannot grant itself extra scopes.

## Data ownership and app registration

A registered app is the client identity receiving the grant. The grant is tied to that app and to the approving ConfigKit account. Current Notes, Forms, Drive and admin-audit tables are account-owned (not partitioned by a separate app_id), so an approved scope accesses that owner's relevant account resources. It does not grant access to another user's account. If strict per-app data silos are required, the underlying resource tables need app-level ownership columns and migrations before enabling that model.

## Security architecture

- Tokens are generated server-side from cryptographically secure random bytes.
- Only SHA-256 token hashes are stored; raw tokens are shown once.
- Management actions validate the user's Supabase session with Auth.
- API requests validate the opaque token, expiry and revocation state.
- Every request rechecks that the grant is active, the extension is published, the target app is active and the requested scope is granted.
- The server derives the data owner from the grant. Caller-supplied owner IDs are ignored.
- Queries filter by the grant owner's user ID; soft deletes are used for notes and Drive items.
- API usage is recorded with resource, operation, status and timestamp, without copying resource content into the audit log.
- Tokens and API audit tables have RLS enabled and no direct client grants; service-side function code performs access.

## OAuth and AI-agent interoperability

This release uses scoped opaque bearer tokens issued per approved connection. It does not yet implement a full OAuth authorization-code/PKCE client-registration flow or MCP server endpoint. Those can be layered on later; do not describe the current opaque token as an OAuth access token.

## Operational checks

- Use HTTPS only.
- Keep tokens in server-side environment variables or a secret manager.
- Use one token per integration deployment and revoke tokens when a deployment is retired.
- Do not grant write scopes unless required.
- Review API activity and revoke suspicious tokens immediately.


---

## 🌟 Make this guide work for you

You can read this document from beginning to end or jump straight to the section that matches your task. Start with the purpose and prerequisites, then make changes gradually. If a step refers to a feature or service that is not available in your current environment, treat that as a configuration or availability dependency—not as proof that the feature is broken.

### A reliable project workflow

1. **Explore before editing.** Look for an existing page, component, policy, or workflow before creating another one.
2. **Keep the scope clear.** Write down the intended result and avoid unrelated changes.
3. **Respect permissions.** Confirm that each action is authorized and that account-owned data remains protected by server-side checks.
4. **Test carefully.** Validate syntax, inspect relevant errors, and exercise the main workflow without using real secrets or unnecessary personal data.
5. **Communicate honestly.** Separate completed work from pending deployment, incomplete testing, and future ideas.

### 🔐 Responsible development

Never publish passwords, private keys, service-role keys, OAuth client secrets, access tokens, or recovery codes. Keep permissions minimal, review data handling before adding analytics, and redact sensitive details from logs and screenshots. Do not assume that a hidden button or client-side check provides security; enforce permissions at the trusted service or database layer.

### 🧭 Troubleshooting checklist

If a workflow fails, confirm the page URL and account, check whether the latest code is deployed, review the exact error, and identify whether the issue belongs to the browser, the website, or a connected service. Reproduce the problem with safe test data. Avoid repeated submissions when the first attempt may already have changed a record.

### 📝 Documentation quality

Keep examples current and complete. Explain acronyms the first time they appear, use descriptive link text, and include limitations beside the relevant feature. When you discover an outdated step, update it rather than adding a second conflicting instruction.

**Thank you for helping make ConfigKit welcoming, maintainable, and dependable.** 💛
