import streamlit as st

st.set_page_config(
    page_title="ConfigKit Streamlit",
    page_icon="👑",
    layout="centered",
)

st.title("👑 ConfigKit + Streamlit")
st.caption("A browser-based starter app with Sign in with ConfigKit.")

# Streamlit raises KeyError when the OIDC provider has not yet been
# configured in Streamlit secrets. Handle that setup state without exposing
# a traceback or asking users to share credentials.
try:
    user = st.user
    is_logged_in = user.is_logged_in
except (KeyError, AttributeError):
    st.info("ConfigKit sign-in is not configured yet.")
    st.markdown(
        """
        **Administrator setup required**

        1. Register a **Confidential** OAuth app at
           [ConfigKit OAuth Apps](https://huynhw19.github.io/oauth-apps.html).
        2. Add the Streamlit app's callback URL ending in
           `/oauth2callback` to its redirect URI list.
        3. Submit the app for approval.
        4. After approval, add the OIDC provider settings to this app's
           Streamlit secrets. Keep the client secret and cookie secret
           private; never commit them to GitHub.
        5. Ensure the ConfigKit Supabase OAuth 2.1 server is enabled.
        """
    )
    st.stop()

if not is_logged_in:
    st.info("Sign in with your ConfigKit account to continue.")
    st.button(
        "Continue with ConfigKit",
        on_click=st.login,
        args=("configkit",),
        type="primary",
        use_container_width=True,
    )
    st.stop()

user_email = user.get("email", "ConfigKit user")
st.success(f"Signed in as {user_email}")
st.write("Your Streamlit app is connected to your ConfigKit identity.")

if st.button("Sign out"):
    st.logout()
