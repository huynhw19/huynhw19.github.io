import streamlit as st
from datetime import datetime, timezone

st.set_page_config(
    page_title="ConfigKit Studio",
    page_icon="👑",
    layout="wide",
    initial_sidebar_state="expanded",
)

st.markdown("""
<style>
    .stApp { background: linear-gradient(145deg, #101426 0%, #17152e 48%, #211633 100%); }
    [data-testid="stSidebar"] { background: #111629; }
    .hero {
        padding: 1.6rem 1.8rem; border-radius: 22px;
        background: linear-gradient(115deg, rgba(255,203,92,.19), rgba(180,116,255,.18), rgba(82,216,218,.12));
        border: 1px solid rgba(255,218,130,.34); margin-bottom: 1rem;
    }
    .hero h1 { margin: 0; color: #ffe4a0; }
    .hero p { margin: .45rem 0 0 0; color: #e7e5f2; }
    .metric-card {
        padding: 1rem; border-radius: 16px; min-height: 112px;
        background: rgba(255,255,255,.055); border: 1px solid rgba(255,255,255,.12);
    }
    .metric-label { color: #c9c5dc; font-size: .9rem; }
    .metric-value { color: #ffe4a0; font-size: 1.8rem; font-weight: 750; }
    .muted { color: #c9c5dc; }
    div.stButton > button[kind="primary"] { border: 1px solid #f4d17d; }
</style>
""", unsafe_allow_html=True)

# OIDC configuration is supplied by Streamlit Community Cloud secrets.
try:
    user = st.user
    is_logged_in = user.is_logged_in
except (KeyError, AttributeError):
    st.title("👑 ConfigKit Studio")
    st.info("ConfigKit sign-in is not configured yet.")
    st.markdown(
        "Register and approve a confidential OAuth app in "
        "[ConfigKit OAuth Apps](https://huynhw19.github.io/oauth-apps.html), "
        "then add its OIDC settings to Streamlit Community Cloud secrets. "
        "Never put client secrets in this repository."
    )
    st.stop()

if not is_logged_in:
    st.title("👑 ConfigKit Studio")
    st.write("Your all-in-one space for ideas, conversations and projects.")
    st.button(
        "Continue with ConfigKit",
        on_click=st.login,
        args=("configkit",),
        type="primary",
        use_container_width=True,
    )
    st.stop()

email = user.get("email", "ConfigKit member")
subject = user.get("sub", "")
display_name = user.get("name") or (email.split("@")[0] if "@" in email else "there")

# These collections intentionally live only in this Streamlit browser session.
# Persistent Supabase sync will be added after a user-scoped token/RLS path is configured.
for key, initial in {
    "ck_tasks": [],
    "ck_notes": [],
    "ck_projects": [],
    "ck_chat": [],
}.items():
    if key not in st.session_state:
        st.session_state[key] = initial

with st.sidebar:
    st.markdown("## 👑 ConfigKit Studio")
    st.caption("Signed in with ConfigKit")
    st.write(f"**{display_name}**")
    st.caption(email)
    page = st.radio(
        "Navigate",
        ["🏠 Dashboard", "✨ AI Chat Studio", "🗂️ Workspace"],
        label_visibility="collapsed",
    )
    st.divider()
    st.caption("Your ConfigKit identity is connected.")
    if st.button("Sign out", use_container_width=True):
        st.logout()

st.markdown(
    f'<div class="hero"><h1>👑 Welcome, {display_name}!</h1>'
    '<p>Your ideas, conversations and projects — together in one place.</p></div>',
    unsafe_allow_html=True,
)

task_count = len(st.session_state.ck_tasks)
open_count = sum(1 for item in st.session_state.ck_tasks if not item["done"])
note_count = len(st.session_state.ck_notes)
project_count = len(st.session_state.ck_projects)

if page == "🏠 Dashboard":
    st.subheader("Your overview")
    cols = st.columns(4)
    metrics = [
        ("Projects", project_count, "🗂️"),
        ("Tasks", task_count, "☑️"),
        ("To do", open_count, "⏳"),
        ("Notes", note_count, "📝"),
    ]
    for col, (label, value, symbol) in zip(cols, metrics):
        with col:
            st.markdown(
                f'<div class="metric-card"><div class="metric-label">{symbol} {label}</div>'
                f'<div class="metric-value">{value}</div></div>',
                unsafe_allow_html=True,
            )
    st.write("")
    left, right = st.columns([1.15, 1])
    with left:
        st.markdown("### 🚀 Quick actions")
        if st.button("✨ Open AI Chat Studio", use_container_width=True):
            st.session_state["ck_nav_target"] = "✨ AI Chat Studio"
            st.info("Choose **AI Chat Studio** in the sidebar to continue.")
        if st.button("➕ Create a task", use_container_width=True):
            st.session_state["ck_show_task_form"] = True
        if st.button("📝 Create a note", use_container_width=True):
            st.session_state["ck_show_note_form"] = True
        if st.session_state.get("ck_show_task_form"):
            with st.form("dashboard_task_form"):
                title = st.text_input("Task name")
                submitted = st.form_submit_button("Add task")
                if submitted:
                    if title.strip():
                        st.session_state.ck_tasks.append({
                            "title": title.strip(), "done": False,
                            "created": datetime.now(timezone.utc).isoformat()
                        })
                        st.session_state.ck_show_task_form = False
                        st.rerun()
                    st.warning("Enter a task name first.")
        if st.session_state.get("ck_show_note_form"):
            with st.form("dashboard_note_form"):
                title = st.text_input("Note title")
                body = st.text_area("Your note")
                submitted = st.form_submit_button("Save note")
                if submitted:
                    if title.strip() or body.strip():
                        st.session_state.ck_notes.append({
                            "title": title.strip() or "Untitled note",
                            "body": body.strip()
                        })
                        st.session_state.ck_show_note_form = False
                        st.rerun()
                    st.warning("Add a title or some note text.")
    with right:
        st.markdown("### 📌 Recent tasks")
        if st.session_state.ck_tasks:
            for i, task in enumerate(st.session_state.ck_tasks[-5:]):
                st.write(("✅ " if task["done"] else "▫️ ") + task["title"])
        else:
            st.info("No tasks yet. Create your first task using Quick actions.")
        st.markdown("### 🌈 Getting started")
        st.markdown(
            "- Use **AI Chat Studio** to draft and explore ideas (AI connection is a separate setup step).\n"
            "- Use **Workspace** to manage projects, tasks and notes.\n"
            "- Your ConfigKit sign-in is already active."
        )

elif page == "✨ AI Chat Studio":
    st.subheader("✨ AI Chat Studio")
    st.caption("A dedicated place for your prompts and conversation history.")
    st.info(
        "Your ConfigKit sign-in is connected, but an AI model endpoint has not yet "
        "been configured for this Streamlit app. We won't pretend a real AI response "
        "was generated. Your messages below are kept in this browser session."
    )
    for message in st.session_state.ck_chat:
        with st.chat_message(message["role"]):
            st.markdown(message["content"])
    prompt = st.chat_input("Write an idea, question or prompt…")
    if prompt:
        st.session_state.ck_chat.append({"role": "user", "content": prompt})
        with st.chat_message("user"):
            st.markdown(prompt)
        with st.chat_message("assistant"):
            st.markdown(
                "I've saved your message in this session. The AI provider connection "
                "is the remaining step before I can generate a real answer."
            )
        st.session_state.ck_chat.append({
            "role": "assistant",
            "content": "I've saved your message in this session. The AI provider connection is the remaining step before I can generate a real answer."
        })
    if st.session_state.ck_chat and st.button("Clear this conversation"):
        st.session_state.ck_chat = []
        st.rerun()

elif page == "🗂️ Workspace":
    st.subheader("🗂️ Your Workspace")
    projects_tab, tasks_tab, notes_tab = st.tabs(["Projects", "Tasks", "Notes"])

    with projects_tab:
        st.markdown("#### Projects")
        with st.form("new_project_form", clear_on_submit=True):
            project_name = st.text_input("Project name", placeholder="e.g. My next big idea")
            project_description = st.text_area("Description", height=80)
            create_project = st.form_submit_button("Create project", type="primary")
            if create_project:
                if project_name.strip():
                    st.session_state.ck_projects.append({
                        "name": project_name.strip(),
                        "description": project_description.strip()
                    })
                    st.rerun()
                st.warning("Give your project a name.")
        if st.session_state.ck_projects:
            for i, project in enumerate(st.session_state.ck_projects):
                with st.expander(f"📁 {project['name']}", expanded=False):
                    st.write(project["description"] or "No description yet.")
                    if st.button("Delete project", key=f"delete_project_{i}"):
                        st.session_state.ck_projects.pop(i)
                        st.rerun()
        else:
            st.info("Your project space is ready. Create your first project above.")

    with tasks_tab:
        st.markdown("#### Tasks")
        with st.form("new_task_form", clear_on_submit=True):
            task_title = st.text_input("Task")
            add_task = st.form_submit_button("Add task", type="primary")
            if add_task:
                if task_title.strip():
                    st.session_state.ck_tasks.append({
                        "title": task_title.strip(), "done": False,
                        "created": datetime.now(timezone.utc).isoformat()
                    })
                    st.rerun()
                st.warning("Enter a task name.")
        if st.session_state.ck_tasks:
            for i, task in enumerate(st.session_state.ck_tasks):
                cols = st.columns([.1, .75, .15])
                with cols[0]:
                    checked = st.checkbox("Done", value=task["done"], key=f"task_done_{i}", label_visibility="collapsed")
                with cols[1]:
                    st.markdown(("~~" + task["title"] + "~~") if checked else task["title"])
                with cols[2]:
                    if st.button("🗑️", key=f"delete_task_{i}", help="Delete task"):
                        st.session_state.ck_tasks.pop(i)
                        st.rerun()
                st.session_state.ck_tasks[i]["done"] = checked
        else:
            st.info("No tasks yet.")

    with notes_tab:
        st.markdown("#### Notes")
        with st.form("new_note_form", clear_on_submit=True):
            note_title = st.text_input("Note title")
            note_body = st.text_area("Write your note", height=140)
            save_note = st.form_submit_button("Save note", type="primary")
            if save_note:
                if note_title.strip() or note_body.strip():
                    st.session_state.ck_notes.append({
                        "title": note_title.strip() or "Untitled note",
                        "body": note_body.strip()
                    })
                    st.rerun()
                st.warning("Add a title or some note text.")
        if st.session_state.ck_notes:
            for i, note in enumerate(st.session_state.ck_notes):
                with st.expander(f"📝 {note['title']}"):
                    st.write(note["body"] or "This note is empty.")
                    if st.button("Delete note", key=f"delete_note_{i}"):
                        st.session_state.ck_notes.pop(i)
                        st.rerun()
        else:
            st.info("No notes yet. Create one above.")

st.divider()
st.caption(
    "ConfigKit Studio • Signed in through ConfigKit OAuth • "
    "Workspace data is currently session-only and is cleared when the session ends."
)
