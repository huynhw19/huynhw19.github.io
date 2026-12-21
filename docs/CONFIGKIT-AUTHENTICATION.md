# ConfigKit Authentication

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Pair this reference with the latest project source and deployed experience. Check current availability and prerequisites before making changes.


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


## ConfigKit Security Alerts

- UI: [Security Alerts](https://huynhw19.github.io/security-alerts.html).
- Database tables: `configkit_security_alerts` and `configkit_security_alert_preferences`, both with RLS enabled.
- Event capture: restricted database triggers on Supabase Auth audit events, OAuth consent creation/revocation, ConfigKit device-session registration and account-lock changes.
- Cross-app device registration: `auth-config.js` registers the signed-in browser's session ID, user agent and coarse device/browser label in `configkit_device_sessions`. It does not store IP addresses. Device labels are informational and can be affected by browser user-agent changes.
- Realtime: the user's own alert rows are published through `supabase_realtime`; RLS limits rows to that user.
- Email dispatcher: Edge Function `configkit-security-alerts`, ACTIVE with JWT verification enabled. It verifies the caller's Supabase session, sends only to the confirmed email on that same Auth user, and reads pending alerts only for that user. Email content is escaped and does not include IP addresses, tokens, passwords or MFA secrets.
- Email delivery uses the same connected ConfigKit Outlook mailbox as the Auth magic-link sender, via Microsoft Graph. The sender mailbox is the ConfigKit-owned Outlook connection; each alert is sent only to the confirmed email on the signed-in user's Auth account. Required Outlook client and token-encryption secrets are shared with the Auth email hook. The email preference defaults to off. Users can enable or disable email notifications in Security Alerts; delivery is attempted automatically when a new alert arrives while the page is open. The page does not expose manual test, queue-dispatch, or retry controls.
- Pending email alerts are dispatched when the signed-in user opens the Security Alerts page or when a new alert arrives while that page is open. A scheduled background dispatcher is not configured, so email delivery is not guaranteed while the user is away from ConfigKit. In-app alerts are written immediately by database triggers.
- Alert history is private to the account. Authenticated clients can only read alerts and update the read/dismiss timestamps; they cannot create alerts, change alert content or change the target user.
- Alert event coverage depends on Supabase Auth audit logging being enabled for database storage. Historical events are not backfilled; alerts begin with events captured after deployment.
- New-device detection is strongest for sign-ins that register a fresh Supabase session through a ConfigKit page using the shared `auth-config.js`. It is not a device fingerprint or proof of identity; browser user-agent labels can be spoofed.
- OAuth app authorization alerts are driven by Supabase `auth.oauth_consents`. ConfigKit Extensions permission grants and API-token creation/revocation are also monitored through ConfigKit extension-table triggers; token values and hashes are never included in alerts.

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

Security alert delivery note: newly received alerts are dispatched automatically while the Security Alerts page is open and email notifications are enabled. There are no manual test-email, queue-dispatch, or failed-email retry buttons.


---

## 🌟 Get the most from this guide

Begin with the overview, then follow the relevant steps and prerequisites. If a feature depends on a signed-in account, permission, database object, or external service, confirm that dependency before troubleshooting. Keep changes focused and verify the current implementation rather than assuming an older example is still exact.

### A reliable workflow

1. Identify the goal and the exact page or service involved.
2. Review existing features and project patterns before adding anything new.
3. Make one small, reviewable change at a time.
4. Test with safe sample data and check both expected and error paths.
5. Record the outcome, including anything that remains pending or unverified.

### 🔐 Privacy and security essentials

Never commit passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes. Enforce permissions in trusted server/database logic, not only in the interface. Minimise personal data, redact logs and screenshots, and treat external files and content as untrusted input.

### 🧭 Troubleshooting

Confirm the account, URL, and deployment first. Read the complete error and identify whether it comes from the browser, application, database, or provider. Reproduce it with safe test data and avoid repeating actions that may already have changed records. Share only redacted details when requesting help.

### 📝 Keep the documentation useful

Update instructions and links when the feature changes. Prefer accessible headings, clear language, descriptive links, and accurate examples. Keep known limitations visible and separate verified functionality from planned work.

**Clear documentation helps everyone use and improve ConfigKit.** 💛
