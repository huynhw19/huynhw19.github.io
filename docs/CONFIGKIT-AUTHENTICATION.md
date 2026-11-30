# ConfigKit Authentication

ConfigKit Authentication is the shared identity entry point for the ConfigKit website.

## Current architecture

- Existing Supabase Auth remains the identity provider and source of truth.
- ConfigKit apps use the same Supabase project and the same browser origin. Supabase JS persists the session in browser storage, allowing apps on this site that use the same project configuration to reuse the signed-in session.
- The central identity page is [auth.html](https://huynhw19.github.io/auth.html).
- Sign-in, sign-up, OAuth callback handling, CAPTCHA, passkeys and recovery flows remain on [login.html](https://huynhw19.github.io/login.html).
- Account profile, security and recovery settings remain in [account-settings.html](https://huynhw19.github.io/account-settings.html).
- Third-party OAuth grants can be reviewed at [connected-apps.html](https://huynhw19.github.io/connected-apps.html).

## What is included

- A central ConfigKit identity page showing the currently authenticated account.
- Existing account sign-in entry point; no new identity database or duplicate account store.
- Links to account security, connected-app management and core ConfigKit services.
- Global sign-out through Supabase Auth.
- A clear signed-out state that routes to the existing login flow.

## Important boundaries

- This is shared sign-in for apps hosted on the same site origin and configured for the same Supabase project. It is not yet a cross-domain identity provider for unrelated domains.
- Apps still must enforce authorization using Supabase Auth and their own row-level security / server-side permission checks. Hiding a page or showing a signed-in badge is not access control.
- Some public ConfigKit pages do not require an account.
- This page does not expose service-role credentials, access tokens or refresh tokens.
- Existing app pages have not all been converted to a single shared JavaScript client module. They can reuse the persisted Supabase session, but each page may still create its own Supabase client instance.
- A full browser end-to-end sign-in test has not been performed as part of this change.

## Future expansion

- A reusable shared auth client module for all app pages.
- Centralized account profile/preferences and consistent account navigation.
- Cross-domain SSO if ConfigKit services move to separate hostnames.
- Organization identity, admin-managed policies and SCIM only when needed.
