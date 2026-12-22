# ConfigKit + Streamlit OAuth

Approved ConfigKit OAuth client for the Streamlit app.

- **Client name:** Streamlit
- **Provider Client ID (use this in Streamlit):** `572ae8d4-b2bd-4a2f-b712-039810920e94`
- **Client type:** Confidential
- **Status:** Approved
- **Redirect URI:** `https://huynhw19appio-iap6wmv63y7hlcvlqohbzw.streamlit.app/oauth2callback`
- **Scopes:** `openid`, `email`, `profile`
- **OIDC metadata URL:** `https://gwhqnqzzlgslwgijkkpt.supabase.co/auth/v1/.well-known/openid-configuration`

## Streamlit secrets

In Streamlit Community Cloud → **Manage app → Settings → Secrets**, keep the client secret and cookie secret private. The shared `[auth]` section must include:

```toml
[auth]
redirect_uri = "https://huynhw19appio-iap6wmv63y7hlcvlqohbzw.streamlit.app/oauth2callback"
cookie_secret = "YOUR_EXISTING_PRIVATE_COOKIE_SECRET"
expose_tokens = "access"

[auth.configkit]
client_id = "572ae8d4-b2bd-4a2f-b712-039810920e94"
client_secret = "YOUR_EXISTING_PRIVATE_CONFIGKIT_CLIENT_SECRET"
server_metadata_url = "https://gwhqnqzzlgslwgijkkpt.supabase.co/auth/v1/.well-known/openid-configuration"
```

The important addition for the connected workspace is `expose_tokens = "access"` in the shared `[auth]` section, not inside `[auth.configkit]`. This allows the server-side Streamlit app to read the OAuth access token from `st.user.tokens["access"]`. The token is sensitive: never display it, log it, or commit it.

## Supabase data access

The app uses the public Supabase publishable key together with the signed-in user's OAuth access token for server-side PostgREST requests. It does not use a service-role key. Existing Row Level Security policies restrict projects, tasks, notes, Nova conversations and messages to their owner.

Nova responses are requested from the existing authenticated ConfigKit AI Edge Function. The function validates the user's bearer token and applies ConfigKit's existing AI quota controls.

## Security

Use the **Provider Client ID** above in Streamlit. Do not use the internal ConfigKit database row ID. The client secret must never be committed to this repository. Retrieve it from ConfigKit OAuth Apps using **Manage app → Reveal client secret**, then store it only in Streamlit Community Cloud secrets. The Streamlit `redirect_uri` must exactly match the registered redirect URI above.

Supabase OAuth 2.1 Server must be enabled and verified before sign-in can work.
