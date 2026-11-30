# ConfigKit Authentication

ConfigKit Authentication is the shared identity and browser-session layer for ConfigKit applications.

## Architecture

- Identity provider: Supabase Auth project `gwhqnqzzlgslwgijkkpt`.
- Shared configuration and client factory: `auth-config.js` via `CONFIGKIT_AUTH.createClient(options)`.
- Shared browser storage key: `sb-gwhqnqzzlgslwgijkkpt-auth-token`, retaining the existing Supabase project-default key.
- Website origin: `https://huynhw19.github.io`.
- Authentication Hub: [authentication.html](https://huynhw19.github.io/authentication.html).
- Sign-in and sign-up: [login.html](https://huynhw19.github.io/login.html).
- Detailed account settings and recovery controls: [account-settings.html](https://huynhw19.github.io/account-settings.html).
- Third-party app grants: [connected-apps.html](https://huynhw19.github.io/connected-apps.html).

## Authentication Hub

The Authentication Hub provides:
- Signed-in account overview and account ID.
- Display-name editing through Supabase Auth user metadata.
- Email change requests, subject to Supabase email confirmation.
- Password updates for accounts that use password authentication.
- Linked identity-provider overview.
- Authenticator/phone MFA factor status overview.
- Current browser session expiry information and manual refresh.
- Active-device/session inventory using the existing ownership-checked `list_my_auth_sessions` RPC.
- Individual revocation of other device sessions through `revoke_my_auth_session`.
- Recent Auth audit events through the restricted `list_my_auth_activity` RPC (event names and timestamps only; no IP addresses or token values).
- Third-party OAuth app grants and scopes, with in-page revocation.
- Local sign-out, global sign-out, and account locking.
- Links to ConfigKit Cloud, Forms, Extensions, Scratch Studio, Drive and account controls.

The device inventory is sourced from Supabase `auth.sessions`; browser labels are supplemental metadata in `configkit_device_sessions`. A revoked session's refresh token can no longer be used, although an already-issued access token may remain valid until it expires. The activity RPC filters to the authenticated user's own audit events, uses an empty search path, blocks OAuth client tokens, returns only an allowlisted set of event types, and grants execution only to `authenticated`. The device-session listing and revocation RPCs also reject OAuth client tokens and retain user ownership checks. The Hub never displays access tokens, refresh tokens, passwords, MFA secrets or IP addresses.

## Shared behavior and apps

The shared factory applies persistent sessions, automatic token refresh, URL callback detection by default, and the common storage key. Existing same-origin app pages also receive the shared defaults through the client-factory wrapper in `auth-config.js`.

The primary integrations include Login, Account Settings, Cloud, Forms, Extensions, Scratch Studio and Scratch Project Studio. Existing user IDs, credentials, provider identities, MFA factors and recovery setup remain in the same Supabase project.

## Security boundaries

A shared login is convenience, not authorization. Every database table, Storage bucket, RPC and Edge Function must independently verify the signed-in user and enforce ownership, workspace membership and permissions. Hiding a UI control is not an access-control boundary.

The publishable key in `auth-config.js` is intended for browser use. Service-role keys, provider client secrets and privileged API credentials must remain in Supabase or another trusted server environment.

## Scope and limitations

- Shared browser SSO applies to ConfigKit apps on `huynhw19.github.io` because they share one origin and one Supabase project.
- It does not automatically sign users into unrelated domains, third-party websites or independently hosted applications.
- Third-party app grants and scopes remain separate from the user's Supabase browser session.
- Provider availability, email confirmation, CAPTCHA, redirect allowlists and MFA behavior remain configured in Supabase Auth.
- Browser-based end-to-end testing across every app is still required. Repository syntax checks do not replace testing real sign-in, OAuth callbacks, token refresh, password/email changes and sign-out in a browser.

## Implementation

```js
const config = window.CONFIGKIT_AUTH;
const client = config.createClient();
```

A page can pass auth-specific options while retaining the shared storage key:

```js
const client = config.createClient({
  auth: { detectSessionInUrl: false }
});
```

Do not override the shared `storageKey` in an app.