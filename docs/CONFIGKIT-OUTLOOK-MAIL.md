# ConfigKit Mail — personal Outlook connection

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Check the current project source and deployed version when following time-sensitive instructions.


Outlook support is for personal Microsoft accounts only. It uses Microsoft Graph delegated permissions and does not change ConfigKit's existing Microsoft sign-in provider.

## Microsoft app registration
- Keep Personal Microsoft accounts only as the supported account type.
- Add Microsoft Graph delegated permissions: User.Read, Mail.ReadWrite, and Mail.Send.
- Use the existing app client ID and a client secret.
- Add this Web redirect URI: https://gwhqnqzzlgslwgijkkpt.supabase.co/functions/v1/configkit-outlook

## Supabase Edge Function secrets
In Supabase Dashboard → Edge Functions → Secrets, set:
- OUTLOOK_CLIENT_ID: existing ConfigKit Microsoft app client ID.
- OUTLOOK_CLIENT_SECRET: Microsoft app client secret value.
- OUTLOOK_TOKEN_ENCRYPTION_KEY: a newly generated long random secret (at least 32 random bytes).

Never commit these values or put them in browser code. Refresh tokens are encrypted with AES-GCM before storage.

## Database and deployment
Apply supabase/migrations/20261205000100_mail_outlook.sql.
Deploy supabase/functions/configkit-outlook/index.ts as configkit-outlook with JWT verification disabled. The function validates ConfigKit user JWTs itself for API actions; the OAuth callback uses a one-time state value and PKCE verifier.

## Behavior
Personal accounts only via the /consumers authority. Outlook Inbox and Sent Items load on demand; users can open messages, mark them read, and send mail. This first version does not implement push notifications or background sync.


---

## 🌟 Use this guide with confidence

Choose the section that matches your goal, review prerequisites, and confirm the current feature state before changing anything. If a workflow depends on a signed-in account, permissions, or an external provider, check those requirements first. Keep examples aligned with the environment you are actually using.

### A dependable workflow

1. Identify the page, feature, account, and environment involved.
2. Review existing functionality before creating a duplicate.
3. Make one focused change at a time and preserve established safeguards.
4. Test with safe sample data and verify the expected and error paths.
5. Record what changed and what remains pending or unverified.

### 🔐 Protect information

Do not commit passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes. Use least-privilege permissions and trusted server/database authorization. Avoid unnecessary personal data and redact private details from screenshots, logs, and public reports. Treat imported files and external content as untrusted.

### 🧭 Troubleshooting

Confirm the URL, account, and deployment. Read the complete error and identify whether it comes from the browser, application, database, or external service. Reproduce it with safe test data, and avoid repeated submissions if an earlier attempt may already have changed data.

### 📝 Keep it current

Update steps, links, examples, and limitations whenever the feature changes. Prefer plain language, accessible headings, and descriptive links. Clearly distinguish tested capabilities from plans and assumptions.

**Clear documentation makes ConfigKit easier and safer to use.** 💛
