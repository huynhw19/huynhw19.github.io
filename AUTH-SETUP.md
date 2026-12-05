# Configure ConfigKit social sign-in providers

The site is static GitHub Pages, so it must not contain OAuth client secrets or implement a provider's confidential OAuth flow in browser code. This page uses Supabase Auth as the hosted broker; its URL and publishable/anon key are public browser configuration, while provider client secrets stay in the Supabase dashboard.

## 1. Create/configure Supabase

1. Create a Supabase project and open **Authentication → URL Configuration**.
2. Add the deployed site URL to the allowed redirect URLs, for example `https://huynhw19.github.io/login.html`. If you use a custom domain, add that URL too. Set the site URL to your actual deployed homepage.
3. Copy the project URL and the publishable key (or legacy anon key) from the project's API settings. Put them into `auth-config.js` as `supabaseUrl` and `supabaseAnonKey`. These are intended for browser use; never put a `service_role` key or OAuth client secret in this repository.

## 2. Configure reliable Auth email delivery (required for magic links and password resets)

Supabase's built-in email sender is intended for limited testing and is not a reliable production mail service. Configure a custom SMTP provider before relying on email confirmation, magic links, or password recovery.

1. Choose an email provider that supports transactional SMTP (for example, Resend, Postmark, or Amazon SES).
2. Use a domain you control for the sender address (for example, `auth@your-domain.example`). Verify the domain with the email provider and publish the exact SPF/DKIM DNS records it gives you. Add DMARC as recommended by the provider.
3. In [Supabase Auth SMTP Settings](https://supabase.com/dashboard/project/gwhqnqzzlgslwgijkkpt/auth/smtp), enable custom SMTP and enter the provider's SMTP host, port, username, and password/API credential. Set the sender email to the verified address and use a recognizable sender name such as `ConfigKit`.
4. Save the SMTP settings, then check the provider's email activity/event log for accepted, delivered, bounced, or blocked messages. A successful response from the Supabase Auth API alone does not prove delivery.
5. In [Supabase Auth Email Templates](https://supabase.com/dashboard/project/gwhqnqzzlgslwgijkkpt/auth/templates), review the Magic Link and Reset Password templates. Keep the generated secure link in the message using Supabase's `{{ .ConfirmationURL }}` template variable. Do not replace it with a hard-coded URL.
6. In [Supabase Auth URL Configuration](https://supabase.com/dashboard/project/gwhqnqzzlgslwgijkkpt/auth/url-configuration), set the Site URL to `https://huynhw19.github.io` and allow `https://huynhw19.github.io/login.html` as a redirect URL. Add other callback URLs only when the site actually uses them.
7. If your SMTP provider has click/link tracking, disable it for Auth messages so it cannot rewrite or consume Supabase's single-use authentication links.
8. Test one magic-link request and one password-reset request, then verify both in the provider's delivery log. Check spam/junk and provider suppression/bounce lists if they are not delivered.

**Important:** Do not put SMTP credentials, email-provider API keys, or Supabase service-role/secret keys in this GitHub repository or browser code. The SMTP credential belongs only in Supabase's dashboard. If you do not own a domain yet, you will need one before most providers can verify a sender domain.

## 3. Enable GitHub OAuth

1. Create a GitHub OAuth app in GitHub Developer Settings. Set its authorization callback URL to the Supabase project's provider callback URL shown in **Authentication → Providers → GitHub** (usually `https://<project-ref>.supabase.co/auth/v1/callback`).
2. Copy the GitHub client ID and client secret into the Supabase GitHub provider configuration and enable the provider.

## 4. Enable Bitbucket OAuth

1. In Bitbucket, open your workspace settings and create an **OAuth consumer** under **Apps and Features → OAuth consumers**.
2. Set its callback URL to the Supabase project's provider callback URL shown under **Authentication → Providers → Bitbucket** (usually `https://<project-ref>.supabase.co/auth/v1/callback`). Grant the minimum permissions required; email and read access are generally sufficient.
3. Copy the consumer key and secret into the Supabase Bitbucket provider settings, then enable the provider. Keep the consumer secret only in Supabase; never add it to this repository.
4. The login page calls Supabase Auth with the `bitbucket` provider. Add `https://huynhw19.github.io/login.html` to the Supabase allowed redirect URLs if it is not already present.

## 5. Enable Microsoft OAuth

**Important:** Microsoft sign-in cannot be enabled from frontend code alone. Supabase requires an Azure/Microsoft Entra application registration with a client ID and client secret. Someone with permission to register applications in the relevant Entra tenant must create/provide these credentials and configure the Supabase Azure provider. Do not put the client secret in this GitHub repository.

The login page includes an enabled **Continue with Microsoft** button. It uses Supabase Auth's built-in `azure` provider; the browser never receives the client secret. The button will complete sign-in only after the Azure provider has been enabled and its credentials saved in the Supabase dashboard.

1. Register an application in Microsoft Entra ID (Azure). Configure its supported account types to match the audiences you want.
2. Add the Supabase provider callback URL shown under **Authentication → Providers → Azure** as a Web redirect URI in Entra. Create a client secret there and enter the application client ID and secret in Supabase's Azure provider settings. Keep the secret only in Supabase.
3. Enable the Azure provider. The login page requests `openid email profile` scopes.


## 6. Enable Figma OAuth

1. Open the [Figma developer settings](https://www.figma.com/developers/apps) and create a new OAuth app.
2. Configure its OAuth redirect/callback URL as the Supabase project's provider callback URL: `https://gwhqnqzzlgslwgijkkpt.supabase.co/auth/v1/callback`. If the Figma app setup asks for scopes, request only the scopes your app actually needs.
3. Copy the Figma OAuth client ID and client secret into **Supabase Dashboard → Authentication → Sign In / Providers → Figma**, then enable Figma. Keep the client secret in Supabase only; never add it to this repository.
4. Confirm `https://huynhw19.github.io/login.html` is included in Supabase's allowed redirect URLs. The login page calls Supabase Auth using the `figma` provider and returns users to the same post-login destination as the other providers.
5. Test the flow in a private browser window after saving the provider settings.

The Figma button is displayed by the site, but provider authentication will not succeed until the Figma app credentials are configured and Figma is enabled in Supabase.

## 7. Phone authentication is not available on the website

Phone-number sign-in and phone-based multi-factor authentication (SMS MFA) have been removed from the ConfigKit website. The login and Account settings pages use email/password, configured identity providers, authenticator-app TOTP and passkeys instead.

This is a website-interface change only. It does not delete or modify phone numbers or phone MFA factors already stored in Supabase Auth. Those existing records remain in Supabase and may still be subject to the project's Auth configuration and database policies. The website does not provide controls to inspect, enroll, remove, or use those phone factors. Do not assume an existing phone factor can be used to complete sign-in through this website.

## 8. Configure one-time authenticator recovery codes

ConfigKit provides a separate recovery-code backup for users who have enabled authenticator-app TOTP. It generates 10 random 128-bit codes. Each code can be redeemed once after the user completes their primary email/password or provider sign-in; it is not a password and cannot create a primary session by itself.

1. Confirm the Supabase database migrations `add_secure_totp_recovery_codes` and `secure_recovery_code_status_and_revoke` are applied.
2. Confirm the `recovery-codes` Edge Function is active with JWT verification enabled. It uses the existing Supabase project URL, publishable key, and server-side service-role/secret key environment. Never put the service-role/secret key in this repository or browser code.
3. A signed-in user completes a second-factor check, then opens **Account settings → Authenticator recovery codes** and generates a set. Generation requires a verified TOTP factor and a trusted session.
4. Save the displayed codes in a password manager or other secure offline location. The codes are shown only once. Replacing the set invalidates every unused code in the previous set; users can also revoke the set.
5. During sign-in, after the primary credential is accepted, users can enter one recovery code instead of a TOTP challenge. A successful redemption is single-use and authorizes only that Supabase session for up to eight hours.

Security properties:
- Each code contains 128 bits of cryptographically secure randomness. Only SHA-256 hashes are stored; raw codes are returned once at generation and are never logged.
- Redemption is performed server-side and atomically marks a code as used. Replays fail. Attempts are limited to 10 per session per 15-minute window.
- Recovery-code records and verification sessions live in the private database schema, with service-role-only RPC access. The browser cannot insert hashes or mark itself verified.
- Restrictive RLS policies accept a native AAL2 session or a server-issued recovery-code session while recovery codes are enabled.
- Recovery codes are a backup second factor only. They do not bypass the primary sign-in step. Users should keep a fresh TOTP factor enrolled and replace codes if they may have been exposed.

## 9. Test

Deploy the site, open `login.html`, and test each provider in a private browser window. Test recovery codes by enabling TOTP, generating a set in Account settings, saving the codes, signing out, and using one code after the primary sign-in step. Confirm that the remaining count decreases, that a used code is rejected on replay, and that protected Data API requests remain blocked for an unverified session. Also test normal TOTP sign-in after recovery codes have been enabled. The Supabase project must allow the exact callback URL. First successful provider sign-in creates an account; subsequent sign-ins use the same identity. Review provider/Supabase account-linking and email-confirmation settings before launch.

Supabase and the identity providers process authentication data under their own privacy terms. Other ConfigKit features may also store account-related data in Supabase. Update the site's privacy policy accordingly before inviting users.

## 10. Enable Zoom OAuth

1. Open the [Zoom App Marketplace](https://marketplace.zoom.us/) and create an **OAuth** app. Configure the app's redirect URL / OAuth redirect URL to the Supabase provider callback: `https://gwhqnqzzlgslwgijkkpt.supabase.co/auth/v1/callback`.
2. In the Zoom app's OAuth settings, add the same callback URL to the allow list if Zoom presents a separate allow-list field. Configure the app's scopes to request only the identity/profile information needed for sign-in.
3. Copy the Zoom OAuth **Client ID** and **Client Secret** into **Supabase Dashboard → Authentication → Sign In / Providers → Zoom**, then enable Zoom. Keep the secret in Supabase only; never add it to this repository or browser code.
4. Confirm `https://huynhw19.github.io/login.html` is included in Supabase's allowed redirect URLs. The login page calls Supabase Auth using the `zoom` provider.
5. Test sign-in and first-time account creation in a private browser window.

The Zoom button is now available on the login/sign-up page, but authentication will only succeed after the Zoom app credentials are configured and the Zoom provider is enabled in Supabase.

## 11. Invited-member onboarding

ConfigKit now has a dedicated invitation acceptance flow. For invitations sent through Supabase Admin Auth, set the per-invitation `redirectTo` URL to `https://huynhw19.github.io/accept-invitation.html?type=invite`. Add that exact URL to Supabase's allowed redirect URLs. The invited member is guided through the welcome and agreement page, password creation, and the optional account-security setup.

See [INVITATION-ONBOARDING-SETUP.md](INVITATION-ONBOARDING-SETUP.md) for the server-side invitation example and the full flow. Invitation sending must happen from a trusted server or Edge Function using the service-role/secret key; never expose that key in browser code.


## 12. ConfigKit Authentication — shared account and session

All ConfigKit applications on `https://huynhw19.github.io` use the same Supabase Auth project and the shared browser session configured in `auth-config.js`. The shared `CONFIGKIT_AUTH.createClient()` factory applies persistent sessions, automatic token refresh, URL callback detection (unless an app explicitly opts out), and the common Supabase storage key.

This keeps sign-in, sign-out, OAuth callbacks, passkeys, account recovery and MFA attached to the same ConfigKit identity across Cloud, Forms, Extensions, Scratch Studio, Account Settings and the other same-origin apps. The storage key deliberately retains Supabase's existing project-default key so this rollout does not require users to create new accounts or intentionally sign in again.

Security notes:
- The shared browser session is not an authorization boundary. Every database table, Storage bucket and Edge Function must continue enforcing ownership, workspace membership and permissions server-side.
- Never store service-role keys, provider secrets or privileged API tokens in browser code.
- A sign-out from an app using the shared session signs the user out of the other ConfigKit apps in that browser. Global sign-out additionally revokes refresh sessions according to Supabase Auth behavior.
- Apps that need a special callback mode can pass an auth option to `CONFIGKIT_AUTH.createClient()`; the shared storage key remains enforced.
- This central session applies to ConfigKit apps on the same website origin. It does not silently sign users into unrelated domains or third-party websites.


## Enable GitLab OAuth

ConfigKit's login page includes a **Continue with GitLab** button and uses Supabase Auth's built-in `gitlab` provider. The browser never receives the GitLab OAuth client secret.

1. Sign in to [GitLab.com](https://gitlab.com/). Open your avatar menu → **Edit profile** → **Applications** (or **Preferences → Applications**, depending on the interface), then create a new application named **ConfigKit**.
2. Set the Redirect URI to the Supabase provider callback URL:
   `https://gwhqnqzzlgslwgijkkpt.supabase.co/auth/v1/callback`
3. Mark the application **Confidential** and select the `read_user` scope. This is the minimum scope required by Supabase for GitLab sign-in.
4. Save the application and copy its **Application ID** and **Secret**.
5. Open [ConfigKit's Supabase Auth providers](https://supabase.com/dashboard/project/gwhqnqzzlgslwgijkkpt/auth/providers), expand **GitLab**, enable it, and enter the Application ID and Secret. Save the provider settings. Keep the secret in Supabase only; never put it in this repository, `auth-config.js`, or browser code.
6. If Supabase shows a GitLab URL field, leave it as `https://gitlab.com` for a normal GitLab.com account. A self-managed GitLab server is only needed when you actually use one.
7. Confirm `https://huynhw19.github.io/login.html` is included in Supabase's allowed redirect URLs, then test the button in a private browser window.

The frontend button is ready after this repository change, but GitLab authentication will not complete until the GitLab OAuth application credentials are saved and the GitLab provider is enabled in Supabase.
