import streamlit as st

st.set_page_config(
    page_title="ConfigKit Streamlit",
    page_icon="👑",
    layout="centered",
)

st.title("👑 ConfigKit + Streamlit")
st.caption("A browser-based starter app with Sign in with ConfigKit.")

# Configure the OIDC provider in .streamlit/secrets.toml after your
# ConfigKit OAuth application has been approved. Never commit that file.
if not st.user.is_logged_in:
    st.info("Sign in with your ConfigKit account to continue.")
    try:
        st.button(
            "Continue with ConfigKit",
            on_click=st.login,
            args=("configkit",),
            type="primary",
            use_container_width=True,
        )
    except Exception:
        st.warning(
            "Sign-in is not configured yet. First create and approve a "
            "Confidential OAuth app in ConfigKit, enable the Supabase OAuth "
            "2.1 server, and add the provider settings to Streamlit secrets."
        )
    st.stop()

user_email = st.user.get("email", "ConfigKit user")
st.success(f"Signed in as {user_email}")
st.write("Your Streamlit app is connected to your ConfigKit identity.")

if st.button("Sign out"):
    st.logout()
