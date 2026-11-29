# ConfigKit Human Verification setup

ConfigKit Human Verification provides per-user API credentials and a server-side verification endpoint backed by Cloudflare Turnstile.

## 1. Configure the provider secret

The existing ConfigKit login flow uses the public Turnstile site key in `auth-config.js`. The matching Turnstile secret must remain private.

Set the secret in the Supabase project as an Edge Function secret (never commit it):

```sh
supabase secrets set CONFIGKIT_TURNSTILE_SECRET_KEY=your_cloudflare_turnstile_secret
```

Or add `CONFIGKIT_TURNSTILE_SECRET_KEY` under Supabase Dashboard → Edge Functions → Secrets. The function uses the project-level secret. For backwards compatibility, it temporarily falls back to the legacy `TURNSTILE_SECRET_KEY` if the new name is not set; migrate the secret and then remove the old one.

## 2. Create API credentials

The `ck_hv_site_...` and `ck_hv_secret_...` values are generated per API key in Account Settings. They are not Supabase project environment variables. Store each customer's secret in that customer's server-side secret manager.

Sign in to ConfigKit and open Account Settings → ConfigKit Human Verification. Create a named key and optionally restrict it to hostnames. The site key is an identifier; the secret key is shown only once. Store the secret in your app server's secret manager. Revoke and replace keys if they are exposed.

## 3. Verify a challenge from your server

Render Cloudflare Turnstile in your browser using the public site key configured for your hostname. Send the resulting single-use token from your server to:

`POST https://gwhqnqzzlgslwgijkkpt.supabase.co/functions/v1/configkit-human-verification`

Headers:
- `apikey: YOUR_SUPABASE_PUBLISHABLE_KEY`\n- `Content-Type: application/json`
- `x-configkit-site-key: ck_hv_site_...`
- `x-configkit-secret-key: ck_hv_secret_...`

Body:
```json
{ "action": "verify", "token": "TURNSTILE_TOKEN_FROM_BROWSER" }
```

Only trust `success: true` from this server-to-server response. Include the project publishable key in the `apikey` header so the Supabase Functions gateway accepts the request. Never call the verification endpoint with the secret key from browser JavaScript. Challenge tokens are single-use and expire; request a fresh challenge after failure.

## API management

The signed-in Account Settings UI can list keys, create keys, and revoke keys. Secret hashes are stored in the database; raw secret keys are never stored or returned after creation. Key management is mediated by the `configkit-human-verification` Edge Function. The key table has RLS enabled and denies direct access to browser roles.

## Important

This endpoint currently validates Cloudflare Turnstile tokens. It does not generate a challenge widget itself, provision Cloudflare widgets, or replace Supabase Auth's own CAPTCHA configuration. Configure the matching Turnstile provider secret before expecting successful verification.
