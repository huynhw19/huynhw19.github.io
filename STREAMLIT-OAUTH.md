# ConfigKit + Streamlit OAuth

Approved ConfigKit OAuth client for the Streamlit app.

- **Client name:** Streamlit
- **Provider Client ID (use this in Streamlit):** `572ae8d4-b2bd-4a2f-b712-039810920e94`
- **Client type:** Confidential
- **Status:** Approved
- **Redirect URI:** `https://huynhw19appio-iap6wmv63y7hlcvlqohbzw.streamlit.app/oauth2callback`
- **Scopes:** `openid`, `email`, `profile`
- **OIDC metadata URL:** `https://gwhqnqzzlgslwgijkkpt.supabase.co/auth/v1/.well-known/openid-configuration`

## Security

Use the **Provider Client ID** above in Streamlit. Do not use the internal ConfigKit database row ID. The client secret must never be committed to this repository. Retrieve it from ConfigKit OAuth Apps using **Manage app → Reveal client secret**, then store it only in Streamlit Community Cloud under **Manage app → Settings → Secrets**. The Streamlit `redirect_uri` must exactly match the registered redirect URI above.

Supabase OAuth 2.1 Server must be enabled and verified before sign-in can work.
