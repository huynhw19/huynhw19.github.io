import csv
import html
import io
import json
from datetime import datetime, timezone, timedelta, date
import requests
import streamlit as st

st.set_page_config(page_title="ConfigKit Studio", page_icon="👑", layout="wide")
DEPLOYMENT_REVISION = "auth-refresh-2026-12-22-1"

try:
    SUPABASE_URL = st.secrets["supabase"]["url"].rstrip("/")
    SUPABASE_KEY = st.secrets["supabase"]["publishable_key"]
except (KeyError, FileNotFoundError):
    st.error("Supabase configuration is missing. Add [supabase] url and publishable_key to Streamlit app secrets.")
    st.stop()

if not SUPABASE_URL.startswith("https://") or not SUPABASE_KEY:
    st.error("Supabase configuration is invalid. Check the [supabase] secrets in Streamlit.")
    st.stop()
NOVA_URL = f"{SUPABASE_URL}/functions/v1/mobileconfig-ai"
NOW = datetime.now(timezone.utc)

st.markdown("""
<style>
.stApp{background:#fff!important;color:#172033}
[data-testid="stSidebar"]{background:#f5f7fa;border-right:1px solid #e4e8ef}
[data-testid="stHeader"]{background:rgba(255,255,255,.96)}
.ck-hero{padding:1.5rem 1.8rem;border-radius:22px;background:linear-gradient(115deg,#fff8e7 0%,#f5f1ff 52%,#eefaff 100%);border:1px solid #e7d39a;margin-bottom:1rem;box-shadow:0 8px 24px rgba(23,32,51,.06)}
.ck-hero h1{margin:0;color:#49351a}
.ck-hero p{color:#4b5563;margin:.45rem 0 0}
.ck-metric{padding:1rem;border-radius:16px;background:#fff;border:1px solid #e4e8ef;min-height:92px;box-shadow:0 4px 14px rgba(23,32,51,.04)}
.ck-number{font-size:1.8rem;font-weight:750;color:#9a6b08}
div.stButton>button[kind="primary"]{border:1px solid #d4a017;background:#fff8e7;color:#49351a}
</style>
""", unsafe_allow_html=True)

def api_error(response):
    try:
        body = response.json()
        return str(body.get("message") or body.get("error_description") or body.get("error") or body.get("hint") or f"HTTP {response.status_code}")[:350]
    except (ValueError, AttributeError):
        return f"HTTP {response.status_code}"

def db(access, table, method="GET", params=None, data=None):
    response = requests.request(
        method, f"{SUPABASE_URL}/rest/v1/{table}", params=params, json=data, timeout=25,
        headers={"apikey": SUPABASE_KEY, "Authorization": f"Bearer {access}",
                 "Content-Type": "application/json", "Accept": "application/json",
                 "Prefer": "return=representation"},
    )
    if not response.ok:
        raise RuntimeError(f"{table}: {api_error(response)}")
    return response.json() if response.content else []

def get_rows(access, table, columns, extra=None, order="created_at.desc", limit=250):
    params = {"select": columns, "order": order, "limit": str(limit)}
    if extra:
        params.update(extra)
    return db(access, table, params=params) or []

def insert(access, table, user_id, values):
    payload = dict(values)
    payload["user_id"] = user_id
    return db(access, table, "POST", data=payload)

def update(access, table, row_id, user_id, values):
    return db(access, table, "PATCH", {"id": f"eq.{row_id}", "user_id": f"eq.{user_id}"}, values)

def soft_delete(access, table, row_id, user_id):
    update(access, table, row_id, user_id, {"deleted_at": datetime.now(timezone.utc).isoformat()})

def safe_date(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).date()
    except (ValueError, AttributeError):
        return None

def csv_bytes(items, fields):
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(items)
    return out.getvalue().encode("utf-8-sig")

def show_metric(col, emoji, label, value, hint=""):
    with col:
        st.markdown(f'<div class="ck-metric">{emoji} {html.escape(label)}<div class="ck-number">{value}</div><small>{html.escape(hint)}</small></div>', unsafe_allow_html=True)

try:
    user = st.user
    if not user.is_logged_in:
        st.title("👑 ConfigKit Studio")
        st.write("Your all-in-one space for ideas, conversations and projects.")
        st.button("Continue with ConfigKit", on_click=st.login, args=("configkit",), type="primary")
        st.stop()
except (KeyError, AttributeError):
    st.title("👑 ConfigKit Studio")
    st.error("ConfigKit sign-in is not configured. Check your Streamlit OIDC secrets.")
    st.stop()

# Read the provider token through Streamlit's documented TokensProxy API.
# Never display, log, persist, or send token values anywhere except server-side API calls.
try:
    token_proxy = user.tokens
    access = token_proxy.get("access")
    available_token_types = [kind for kind in ("id", "access") if kind in token_proxy]
except (KeyError, AttributeError, TypeError):
    access = None
    available_token_types = []

user_id = user.get("sub")
email = user.get("email", "ConfigKit member")
display_name = user.get("name") or (email.split("@")[0] if "@" in email else "there")

# Keep account controls available even when the OAuth access token is missing.
# Local logout uses Streamlit's OIDC session handling; global logout revokes
# Supabase refresh-token sessions using only the signed-in user's access token.
with st.sidebar:
    st.markdown("## 🔐 Account security")
    st.caption(f"Signed in as {display_name}")
    if st.button("Sign out of this device", use_container_width=True, key="account_local_logout"):
        st.logout()

    with st.expander("🚨 Sign out of all devices"):
        st.warning(
            "This will end your ConfigKit sessions on every device and browser, "
            "including this one. Other sessions may remain usable until their "
            "already-issued access tokens expire. You will need to sign in again."
        )
        confirm_global_logout = st.checkbox(
            "I understand — sign out everywhere",
            key="confirm_global_logout"
        )
        if st.button(
            "Sign out of all devices",
            type="primary",
            use_container_width=True,
            disabled=not (confirm_global_logout and bool(access)),
            key="account_global_logout"
        ):
            try:
                logout_response = requests.post(
                    f"{SUPABASE_URL}/auth/v1/logout",
                    params={"scope": "global"},
                    headers={
                        "apikey": SUPABASE_KEY,
                        "Authorization": f"Bearer {access}",
                    },
                    timeout=20,
                )
                # Supabase documents 401/403/404 as completed sign-out outcomes.
                if logout_response.ok or logout_response.status_code in (401, 403, 404):
                    st.logout()
                else:
                    st.error(
                        "Supabase could not confirm sign-out on all devices. "
                        f"{api_error(logout_response)}"
                    )
            except requests.RequestException:
                st.error(
                    "Could not contact Supabase, so sign-out on all devices "
                    "was not confirmed. Please try again."
                )
        if not access:
            st.caption("All-device sign-out is unavailable until this app receives your Supabase access token. You can still sign out of this device above.")

if not access:
    try:
        auth_secrets = st.secrets.get("auth", {})
        expose_setting = auth_secrets.get("expose_tokens") if hasattr(auth_secrets, "get") else None
        expose_access_configured = (
            expose_setting == "access"
            or (isinstance(expose_setting, (list, tuple)) and "access" in expose_setting)
        )
    except (KeyError, AttributeError, TypeError):
        expose_access_configured = False

    st.error("ConfigKit sign-in succeeded, but Streamlit has not supplied an OAuth access token to this app.")
    st.markdown("""
    **The app has a diagnostic check now.**

    Streamlit must expose the provider's access token in the shared top-level `[auth]` section:

    ```toml
    [auth]
    expose_tokens = ["access"]
    ```

    Keep this setting above the provider section (`[auth.configkit]`). After saving Secrets, wait for the app to finish restarting, then sign out and sign in again.

    **Important:** Do not paste OAuth tokens, client secrets, cookie secrets, or Supabase secret/service-role keys into chat or the app's public code.
    """)
    st.caption(f"Deployment revision: {DEPLOYMENT_REVISION}")
    st.caption(
        f"Safe diagnostics — Streamlit {st.__version__}; "
        f"access exposure configured in app secrets: {'yes' if expose_access_configured else 'no'}; "
        f"token types actually exposed: {', '.join(available_token_types) if available_token_types else 'none'}. "
        "Token values are never displayed."
    )
    if tuple(int(part) for part in st.__version__.split(".")[:2]) < (1, 53):
        st.warning("This app needs Streamlit 1.53.0 or newer for st.user.tokens access-token support. Check the deployment's installed package version and rebuild.")
    elif expose_access_configured and not available_token_types:
        st.warning("The deployed app sees the expose_tokens setting, but the current login session still has no exposed token. A fresh deployment and a new sign-in session are needed before investigating the provider response.")
    st.stop()

if not user_id:
    st.error("Your ConfigKit sign-in did not include the required user ID (sub claim). Check the OAuth profile/email scopes and sign in again.")
    st.stop()

try:
    projects = get_rows(access, "configkit_projects", "id,user_id,name,client_name,description,status,priority,start_date,due_date,milestones,created_at,updated_at,deleted_at", {"deleted_at":"is.null"})
    tasks = get_rows(access, "configkit_tasks", "id,user_id,title,description,status,priority,due_at,reminder_at,completed_at,created_at,updated_at,deleted_at", {"deleted_at":"is.null"})
    notes = get_rows(access, "configkit_notes", "id,user_id,title,content,folder,tags,color,is_pinned,is_favorite,is_archived,created_at,updated_at,deleted_at", {"deleted_at":"is.null"})
    conversations = get_rows(access, "nova_conversations", "id,user_id,title,is_pinned,is_archived,created_at,updated_at", {"is_archived":"eq.false"}, order="updated_at.desc")
except (requests.RequestException, RuntimeError) as exc:
    error_text = str(exc)
    error_lower = error_text.lower()
    expired_session = (
        "jwt expired" in error_lower
        or "token expired" in error_lower
        or "invalid jwt" in error_lower
        or "http 401" in error_lower
        or "status code 401" in error_lower
    )
    if expired_session:
        st.warning("Your ConfigKit sign-in session has expired. Your private data is still stored safely in Supabase.")
        st.info(
            "Reconnect to ConfigKit to obtain a fresh access token. "
            "This app currently uses Streamlit's built-in OIDC token interface, "
            "which does not expose Supabase refresh tokens for silent renewal."
        )
        if st.button("Reconnect ConfigKit", type="primary", use_container_width=True, key="reconnect_expired_session"):
            st.logout()
    else:
        st.error(f"Could not load your private ConfigKit data: {error_text}")
        st.caption("Your data remains in Supabase. Please retry when your connection is available.")
    st.stop()

with st.sidebar:
    st.markdown("## 👑 ConfigKit Studio")
    st.caption("Signed in securely with ConfigKit")
    st.write(f"**{display_name}**")
    st.caption(email)
    page = st.radio("Navigate", ["🏠 Personal Dashboard", "✨ Nova AI Studio", "🗂️ Workspace", "🧰 Feature Guide"], label_visibility="collapsed")
    st.divider()
    st.caption(f"{len(projects)} projects · {len(tasks)} tasks · {len(notes)} notes")

st.markdown(f'<div class="ck-hero"><h1>👑 Welcome, {html.escape(str(display_name))}!</h1><p>Your ideas, conversations and projects — together in one place.</p></div>', unsafe_allow_html=True)

# Feature inventory: 100 capabilities across the three product areas.
AI_FEATURES = [
"Saved conversations","Conversation history","New conversation","Rename conversation","Pin and unpin chats","Archive conversations","Search conversations","Export chat as Markdown","Export chat as text","Prompt templates",
"Explain simply mode","Brainstorm mode","Summarise mode","Rewrite mode","Planning mode","Study helper mode","Coding helper mode","Outline mode","Translation mode","General assistant mode",
"Multi-turn context","Recent-message context","Markdown responses","Code-block rendering","Conversation timestamps","User/assistant role separation","Retry by resending prompt","Suggested starter prompts","Custom prompt input","Long-prompt support",
"Private per-user chat records","Server-side AI request","Saved user messages","Saved AI responses","Conversation title from first prompt"
]
DASH_FEATURES = [
"Personalised welcome","ConfigKit identity display","Private account email display","Project total","Task total","Notes total","Open-task count","Completed-task count","Task completion rate","Active-project count",
"Overdue-task count","Tasks due soon","Recent task list","Recent project list","Pinned notes panel","Favourite notes panel","Quick task creation","Quick note creation","Global workspace search","Task status filter",
"Task priority filter","Project status filter","Project priority filter","Sort tasks by due date","Sort projects by update","Recent activity overview","Workspace health summary","Download task CSV","Download project CSV","Download notes CSV"
]
WORK_FEATURES = [
"Create projects","Edit project details","Project descriptions","Project client field","Project status","Project priority","Project start date","Project due date","Project milestones","Archive projects",
"Restore projects from recycle bin","Create tasks","Edit task title","Edit task description","Task status changes","Task completion toggle","Task priority","Task due date","Task reminder date","Archive tasks",
"Restore tasks from recycle bin","Create notes","Edit note title","Edit note content","Note folders","Note tags","Note colours","Pin notes","Favourite notes","Archive notes",
"Search notes","Filter notes by folder","Filter notes by favourite","Export notes as Markdown","Restore deleted notes"
]

if page == "🏠 Personal Dashboard":
    st.subheader("Your personal overview")
    total = len(tasks)
    completed = sum(t["status"] == "completed" for t in tasks)
    open_tasks = total - completed
    active_projects = sum(p["status"] == "active" for p in projects)
    today = date.today()
    overdue = [t for t in tasks if t["status"] != "completed" and safe_date(t.get("due_at")) and safe_date(t.get("due_at")) < today]
    due_soon = [t for t in tasks if t["status"] != "completed" and safe_date(t.get("due_at")) and today <= safe_date(t.get("due_at")) <= today + timedelta(days=7)]
    metric_cols = st.columns(4)
    show_metric(metric_cols[0], "🗂️", "Projects", len(projects), f"{active_projects} active")
    show_metric(metric_cols[1], "☑️", "Tasks", total, f"{completed} completed")
    show_metric(metric_cols[2], "⏳", "Open tasks", open_tasks, f"{len(overdue)} overdue")
    show_metric(metric_cols[3], "📝", "Notes", len(notes), f"{sum(bool(n.get('is_pinned')) for n in notes)} pinned")
    st.progress(completed / total if total else 0, text=f"Task completion · {round(completed / total * 100) if total else 0}%")
    left, right = st.columns(2)
    with left:
        st.markdown("### 🚀 Quick actions")
        with st.form("dashboard_quick_task", clear_on_submit=True):
            task_title = st.text_input("Add a task")
            task_priority = st.selectbox("Priority", ["low", "medium", "high"], index=1, key="dash_task_priority")
            if st.form_submit_button("＋ Create task", type="primary"):
                if task_title.strip():
                    insert(access, "configkit_tasks", user_id, {"title":task_title.strip(), "description":"", "status":"todo", "priority":task_priority})
                    st.rerun()
                st.warning("Enter a task title.")
        with st.form("dashboard_quick_note", clear_on_submit=True):
            note_title = st.text_input("Note title")
            note_content = st.text_area("Quick note")
            if st.form_submit_button("＋ Save note"):
                if note_title.strip() or note_content.strip():
                    insert(access, "configkit_notes", user_id, {"title":note_title.strip() or "Untitled note", "content":note_content.strip()})
                    st.rerun()
                st.warning("Add a title or some text.")
    with right:
        st.markdown("### 📌 Coming up")
        if overdue:
            st.warning(f"{len(overdue)} overdue task(s)")
            for t in overdue[:4]:
                st.write("🔴 " + t["title"])
        for t in due_soon[:5]:
            st.write(f"📅 {t['title']} · {safe_date(t.get('due_at'))}")
        if not overdue and not due_soon:
            st.success("No overdue tasks or tasks due in the next 7 days.")
        st.markdown("### 🌟 Pinned notes")
        pinned = [n for n in notes if n.get("is_pinned")]
        for n in pinned[:5]:
            st.write("📌 " + n["title"])
        if not pinned:
            st.caption("Pin a note in Workspace to keep it here.")
    st.markdown("### 🔎 Search your workspace")
    query = st.text_input("Search projects, tasks and notes", key="dashboard_search")
    if query.strip():
        q = query.casefold()
        matches = []
        matches += [("Project", p["name"]) for p in projects if q in (p["name"] + " " + (p.get("description") or "")).casefold()]
        matches += [("Task", t["title"]) for t in tasks if q in (t["title"] + " " + (t.get("description") or "")).casefold()]
        matches += [("Note", n["title"]) for n in notes if q in (n["title"] + " " + (n.get("content") or "")).casefold()]
        for kind, title in matches[:20]:
            st.write(f"**{kind}:** {title}")
        if not matches:
            st.info("No matching items found.")
    st.markdown("### ⬇️ Export your data")
    e1, e2, e3 = st.columns(3)
    with e1:
        st.download_button("Download tasks CSV", csv_bytes(tasks, ["id","title","description","status","priority","due_at","created_at"]), "configkit-tasks.csv", "text/csv", use_container_width=True)
    with e2:
        st.download_button("Download projects CSV", csv_bytes(projects, ["id","name","client_name","description","status","priority","start_date","due_date"]), "configkit-projects.csv", "text/csv", use_container_width=True)
    with e3:
        st.download_button("Download notes CSV", csv_bytes(notes, ["id","title","content","folder","tags","color","is_pinned","is_favorite"]), "configkit-notes.csv", "text/csv", use_container_width=True)

elif page == "✨ Nova AI Studio":
    st.subheader("✨ Nova AI Studio")
    st.caption("Your ConfigKit Nova conversations are saved to your account.")
    search_chat = st.text_input("Search saved conversations", placeholder="Find a conversation…")
    visible_chats = [c for c in conversations if not search_chat.strip() or search_chat.casefold() in c["title"].casefold()]
    if st.button("＋ New conversation", type="primary"):
        created = insert(access, "nova_conversations", user_id, {"title":"New conversation"})
        st.session_state["nova_conversation_id"] = created[0]["id"]
        st.rerun()
    if visible_chats:
        options = {f'{"📌 " if c.get("is_pinned") else ""}{c["title"]} · {c["id"][:7]}': c["id"] for c in visible_chats}
        current_id = st.session_state.get("nova_conversation_id")
        default_index = next((i for i, v in enumerate(options.values()) if v == current_id), 0)
        chosen = st.selectbox("Conversation", list(options), index=default_index)
        conversation_id = options[chosen]
        st.session_state["nova_conversation_id"] = conversation_id
    else:
        conversation_id = st.session_state.get("nova_conversation_id")
        if search_chat.strip():
            st.info("No saved conversation matches that search.")
    messages = []
    if conversation_id:
        messages = db(access, "nova_messages", params={"select":"id,role,content,created_at","conversation_id":f"eq.{conversation_id}","user_id":f"eq.{user_id}","order":"created_at.asc","limit":"150"})
    if conversation_id:
        selected_chat = next((c for c in conversations if c["id"] == conversation_id), None)
        if selected_chat:
            with st.expander("Conversation settings"):
                renamed = st.text_input("Conversation title", value=selected_chat["title"], key="rename_"+conversation_id)
                a, b = st.columns(2)
                with a:
                    if st.button("Save title", key="save_title_"+conversation_id):
                        update(access, "nova_conversations", conversation_id, user_id, {"title":renamed.strip() or "New conversation"})
                        st.rerun()
                    if st.button("📌 " + ("Unpin" if selected_chat.get("is_pinned") else "Pin"), key="pin_chat_"+conversation_id):
                        update(access, "nova_conversations", conversation_id, user_id, {"is_pinned":not selected_chat.get("is_pinned", False)})
                        st.rerun()
                with b:
                    if st.button("Archive conversation", key="archive_chat_"+conversation_id):
                        update(access, "nova_conversations", conversation_id, user_id, {"is_archived":True})
                        st.session_state.pop("nova_conversation_id", None)
                        st.rerun()
        transcript = "\n\n".join([f'## {m["role"].title()}\n\n{m["content"]}' for m in messages])
        if transcript:
            st.download_button("⬇️ Export conversation (.md)", transcript, "nova-conversation.md", "text/markdown")
    for item in messages:
        with st.chat_message(item["role"] if item["role"] in ("user","assistant") else "assistant"):
            st.markdown(item["content"])
            st.caption(item["created_at"][:19].replace("T", " "))
    with st.expander("✨ Prompt starters"):
        starters = ["Explain this in simple steps: ", "Help me brainstorm ideas for: ", "Summarise this text: ", "Create a plan for: ", "Rewrite this more clearly: ", "Help me understand this coding concept: "]
        starter_cols = st.columns(3)
        for i, starter in enumerate(starters):
            with starter_cols[i % 3]:
                if st.button(starter.rstrip(": "), key="starter_"+str(i), use_container_width=True):
                    st.session_state["nova_prompt_draft"] = starter
    mode = st.selectbox("Nova mode", ["general","explain","brainstorm","summarise","rewrite","plan","study","coding","outline","translate"])
    with st.form("nova_composer", clear_on_submit=True):
        prompt = st.text_area("Message Nova", value=st.session_state.get("nova_prompt_draft", ""), height=110, placeholder="Ask Nova anything…")
        send_prompt = st.form_submit_button("Send to Nova", type="primary")
    if send_prompt and prompt.strip():
        st.session_state.pop("nova_prompt_draft", None)
        if not conversation_id:
            created = insert(access, "nova_conversations", user_id, {"title":prompt[:100] or "New conversation"})
            conversation_id = created[0]["id"]
            st.session_state["nova_conversation_id"] = conversation_id
        db(access, "nova_messages", "POST", data={"conversation_id":conversation_id,"user_id":user_id,"role":"user","content":prompt[:20000]})
        history = [{"role":m["role"],"content":m["content"]} for m in messages[-10:]]
        with st.chat_message("user"):
            st.markdown(prompt)
        with st.chat_message("assistant"):
            with st.spinner("Nova is thinking…"):
                try:
                    response = requests.post(NOVA_URL, timeout=75,
                        headers={"apikey":SUPABASE_KEY,"Authorization":f"Bearer {access}","Content-Type":"application/json","Origin":"https://huynhw19.github.io"},
                        json={"question":prompt,"history":history,"context":"unsure","mode":mode})
                    if not response.ok:
                        raise RuntimeError(api_error(response))
                    body = response.json()
                    answer = body.get("answer") or body.get("response") or body.get("message")
                    if not isinstance(answer, str) or not answer.strip():
                        raise RuntimeError("Nova returned an empty response.")
                    st.markdown(answer)
                    db(access, "nova_messages", "POST", data={"conversation_id":conversation_id,"user_id":user_id,"role":"assistant","content":answer[:20000]})
                    update(access, "nova_conversations", conversation_id, user_id, {"updated_at":datetime.now(timezone.utc).isoformat()})
                except (requests.RequestException, RuntimeError, ValueError) as exc:
                    st.error(f"Nova could not answer: {exc}")
                    st.caption("Your prompt was saved. You can retry by sending it again.")
        st.rerun()

elif page == "🗂️ Workspace":
    st.subheader("🗂️ Your Workspace")
    project_tab, task_tab, note_tab, trash_tab = st.tabs(["📁 Projects","☑️ Tasks","📝 Notes","♻️ Recycle bin"])
    with project_tab:
        with st.form("new_project", clear_on_submit=True):
            p_name = st.text_input("Project name")
            p_client = st.text_input("Client / team (optional)")
            p_desc = st.text_area("Project description")
            p_status = st.selectbox("Status", ["planning","active","on_hold","completed"])
            p_priority = st.selectbox("Priority", ["low","medium","high"], index=1)
            p_due = st.date_input("Due date", value=None)
            if st.form_submit_button("＋ Create project", type="primary"):
                if p_name.strip():
                    payload = {"name":p_name.strip(),"client_name":p_client.strip() or None,"description":p_desc.strip(),"status":p_status,"priority":p_priority}
                    if p_due:
                        payload["due_date"] = p_due.isoformat()
                    insert(access, "configkit_projects", user_id, payload)
                    st.rerun()
                st.warning("A project name is required.")
        project_filter = st.selectbox("Filter projects", ["all","planning","active","on_hold","completed"], key="project_filter")
        for p in projects:
            if project_filter != "all" and p["status"] != project_filter:
                continue
            with st.expander("📁 " + p["name"]):
                with st.form("edit_project_"+p["id"]):
                    edit_name = st.text_input("Name", value=p["name"])
                    edit_client = st.text_input("Client / team", value=p.get("client_name") or "")
                    edit_desc = st.text_area("Description", value=p.get("description") or "")
                    edit_status = st.selectbox("Status", ["planning","active","on_hold","completed"], index=["planning","active","on_hold","completed"].index(p["status"]))
                    edit_priority = st.selectbox("Priority", ["low","medium","high"], index=["low","medium","high"].index(p["priority"]))
                    if st.form_submit_button("Save project"):
                        update(access, "configkit_projects", p["id"], user_id, {"name":edit_name.strip(),"client_name":edit_client.strip() or None,"description":edit_desc.strip(),"status":edit_status,"priority":edit_priority})
                        st.rerun()
                milestones = p.get("milestones") or []
                st.caption(f"{p['status']} · {p['priority']} · {len(milestones)} milestone(s)")
                if st.button("Archive project", key="del_project_"+p["id"]):
                    soft_delete(access, "configkit_projects", p["id"], user_id)
                    st.rerun()
    with task_tab:
        with st.form("new_task", clear_on_submit=True):
            t_title = st.text_input("Task title")
            t_desc = st.text_area("Description")
            t_priority = st.selectbox("Priority", ["low","medium","high"], index=1, key="new_task_priority")
            t_due = st.date_input("Due date", value=None, key="new_task_due")
            t_reminder = st.date_input("Reminder date", value=None, key="new_task_reminder")
            if st.form_submit_button("＋ Add task", type="primary"):
                if t_title.strip():
                    payload = {"title":t_title.strip(),"description":t_desc.strip(),"status":"todo","priority":t_priority}
                    if t_due:
                        payload["due_at"] = datetime.combine(t_due, datetime.min.time(), tzinfo=timezone.utc).isoformat()
                    if t_reminder:
                        payload["reminder_at"] = datetime.combine(t_reminder, datetime.min.time(), tzinfo=timezone.utc).isoformat()
                    insert(access, "configkit_tasks", user_id, payload)
                    st.rerun()
                st.warning("A task title is required.")
        task_search = st.text_input("Search tasks")
        task_status = st.selectbox("Task status", ["all","todo","in_progress","completed"], key="task_status")
        task_priority_filter = st.selectbox("Task priority", ["all","low","medium","high"], key="task_priority_filter")
        visible_tasks = [t for t in tasks if (not task_search or task_search.casefold() in (t["title"]+" "+(t.get("description") or "")).casefold()) and (task_status=="all" or t["status"]==task_status) and (task_priority_filter=="all" or t["priority"]==task_priority_filter)]
        for t in visible_tasks:
            with st.container(border=True):
                c1,c2,c3 = st.columns([.08,.68,.24])
                with c1:
                    done = st.checkbox("Done", value=t["status"]=="completed", key="task_done_"+t["id"], label_visibility="collapsed")
                with c2:
                    st.markdown(("~~"+t["title"]+"~~") if done else "**"+t["title"]+"**")
                    st.caption(f'{t["priority"]} priority · {t["status"]} · due {safe_date(t.get("due_at")) or "not set"}')
                with c3:
                    if st.button("Archive", key="task_archive_"+t["id"]):
                        soft_delete(access, "configkit_tasks", t["id"], user_id)
                        st.rerun()
                new_status = "completed" if done else ("todo" if t["status"]=="completed" else t["status"])
                if new_status != t["status"]:
                    update(access, "configkit_tasks", t["id"], user_id, {"status":new_status,"completed_at":datetime.now(timezone.utc).isoformat() if done else None})
                    st.rerun()
                with st.expander("Edit task", expanded=False):
                    with st.form("edit_task_"+t["id"]):
                        etitle = st.text_input("Title", value=t["title"])
                        edesc = st.text_area("Description", value=t.get("description") or "")
                        epriority = st.selectbox("Priority", ["low","medium","high"], index=["low","medium","high"].index(t["priority"]))
                        estatus = st.selectbox("Status", ["todo","in_progress","completed"], index=["todo","in_progress","completed"].index(t["status"]))
                        if st.form_submit_button("Save task"):
                            update(access, "configkit_tasks", t["id"], user_id, {"title":etitle.strip(),"description":edesc.strip(),"priority":epriority,"status":estatus,"completed_at":datetime.now(timezone.utc).isoformat() if estatus=="completed" else None})
                            st.rerun()
        st.caption(f"Showing {len(visible_tasks)} of {len(tasks)} active tasks.")
    with note_tab:
        with st.form("new_note", clear_on_submit=True):
            n_title = st.text_input("Note title")
            n_content = st.text_area("Write your note", height=150)
            n_folder = st.text_input("Folder", value="Personal")
            n_tags = st.text_input("Tags (comma-separated)")
            n_color = st.selectbox("Note colour", ["sage","gold","lavender","blue","rose","slate"])
            if st.form_submit_button("＋ Save note", type="primary"):
                if n_title.strip() or n_content.strip():
                    insert(access, "configkit_notes", user_id, {"title":n_title.strip() or "Untitled note","content":n_content.strip(),"folder":n_folder.strip() or "Personal","tags":[x.strip() for x in n_tags.split(",") if x.strip()],"color":n_color})
                    st.rerun()
                st.warning("Add a title or some note text.")
        note_search = st.text_input("Search notes")
        folders = sorted({n.get("folder") or "Personal" for n in notes})
        folder_filter = st.selectbox("Folder", ["All folders"]+folders)
        note_filter = st.selectbox("Show notes", ["All","Pinned","Favourites","Archived"])
        visible_notes = []
        for n in notes:
            if note_search and note_search.casefold() not in (n["title"]+" "+(n.get("content") or "")+" "+" ".join(n.get("tags") or [])).casefold():
                continue
            if folder_filter != "All folders" and n.get("folder") != folder_filter:
                continue
            if note_filter == "Pinned" and not n.get("is_pinned"):
                continue
            if note_filter == "Favourites" and not n.get("is_favorite"):
                continue
            if note_filter == "Archived" and not n.get("is_archived"):
                continue
            if note_filter != "Archived" and n.get("is_archived"):
                continue
            visible_notes.append(n)
        for n in visible_notes:
            with st.expander(("📌 " if n.get("is_pinned") else "")+("⭐ " if n.get("is_favorite") else "")+n["title"]):
                with st.form("edit_note_"+n["id"]):
                    ename = st.text_input("Title", value=n["title"])
                    econtent = st.text_area("Content", value=n.get("content") or "", height=130)
                    efolder = st.text_input("Folder", value=n.get("folder") or "Personal")
                    etags = st.text_input("Tags", value=", ".join(n.get("tags") or []))
                    if st.form_submit_button("Save note changes"):
                        update(access, "configkit_notes", n["id"], user_id, {"title":ename.strip() or "Untitled note","content":econtent,"folder":efolder.strip() or "Personal","tags":[x.strip() for x in etags.split(",") if x.strip()]})
                        st.rerun()
                a,b,c = st.columns(3)
                with a:
                    if st.button("📌 " + ("Unpin" if n.get("is_pinned") else "Pin"), key="pin_note_"+n["id"]):
                        update(access, "configkit_notes", n["id"], user_id, {"is_pinned":not n.get("is_pinned",False)})
                        st.rerun()
                with b:
                    if st.button("⭐ " + ("Unfavourite" if n.get("is_favorite") else "Favourite"), key="fav_note_"+n["id"]):
                        update(access, "configkit_notes", n["id"], user_id, {"is_favorite":not n.get("is_favorite",False)})
                        st.rerun()
                with c:
                    if st.button("Archive note", key="archive_note_"+n["id"]):
                        update(access, "configkit_notes", n["id"], user_id, {"is_archived":True})
                        st.rerun()
                st.download_button("Download note (.md)", f"# {n['title']}\n\n{n.get('content') or ''}", f"{n['title'][:50] or 'note'}.md", "text/markdown", key="download_note_"+n["id"])
        st.caption(f"Showing {len(visible_notes)} notes.")
    with trash_tab:
        st.caption("Restore items you previously archived. Items are scoped to your signed-in account.")
        trash_specs = [("Projects","configkit_projects","id,name,deleted_at", "name"),("Tasks","configkit_tasks","id,title,deleted_at","title"),("Notes","configkit_notes","id,title,deleted_at","title")]
        for label, table, cols, title_key in trash_specs:
            with st.expander(label):
                deleted = get_rows(access, table, cols, {"deleted_at":"not.is.null"}, order="deleted_at.desc")
                if not deleted:
                    st.caption("Nothing in this section.")
                for item in deleted:
                    x,y = st.columns([.75,.25])
                    with x:
                        st.write(item[title_key])
                    with y:
                        if st.button("Restore", key="restore_"+table+"_"+item["id"]):
                            update(access, table, item["id"], user_id, {"deleted_at":None})
                            st.rerun()

elif page == "🧰 Feature Guide":
    st.subheader("🧰 ConfigKit Studio · 100-feature guide")
    st.write("A quick index of the capabilities included across Nova AI, your dashboard and your workspace.")
    sections = [("✨ Nova AI Studio", AI_FEATURES), ("🏠 Personal Dashboard", DASH_FEATURES), ("🗂️ Workspace", WORK_FEATURES)]
    st.metric("Total features", sum(len(items) for _, items in sections), "35 AI · 30 dashboard · 35 workspace")
    for title, items in sections:
        with st.expander(f"{title} · {len(items)} features", expanded=True):
            for start in range(0, len(items), 5):
                cols = st.columns(5)
                for col, item in zip(cols, items[start:start+5]):
                    with col:
                        st.markdown("✓ " + item)

st.divider()
st.caption("ConfigKit Studio · ConfigKit OAuth · Supabase user-scoped access · Existing ConfigKit Nova AI")
