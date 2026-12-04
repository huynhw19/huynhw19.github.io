# ConfigKit Mail — personal Outlook connection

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
