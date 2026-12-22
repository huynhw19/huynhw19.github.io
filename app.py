import html
from datetime import datetime, timezone
import requests
import streamlit as st

st.set_page_config(page_title="ConfigKit Studio", page_icon="👑", layout="wide")

SUPABASE_URL = "https://gwhqnqzzlgslwgijkkpt.supabase.co"
SUPABASE_KEY = "sb_publishable_qf35m_HhuP-QC_lFVlfmWg_VLPoUY7w"
NOVA_URL = f"{SUPABASE_URL}/functions/v1/mobileconfig-ai"

st.markdown("""
<style>
.stApp{background:linear-gradient(145deg,#101426,#17152e 55%,#211633)}
[data-testid="stSidebar"]{background:#111629}
.ck-hero{padding:1.5rem 1.8rem;border-radius:22px;background:linear-gradient(115deg,rgba(255,203,92,.2),rgba(180,116,255,.18),rgba(82,216,218,.12));border:1px solid rgba(255,218,130,.35);margin-bottom:1rem}
.ck-hero h1{margin:0;color:#ffe4a0}
.ck-hero p{color:#e7e5f2;margin:.45rem 0 0}
.ck-metric{padding:1rem;border-radius:16px;background:#ffffff0d;border:1px solid #ffffff20}
.ck-number{font-size:1.8rem;font-weight:750;color:#ffe4a0}
</style>
""", unsafe_allow_html=True)

def response_error(response):
    try:
        body = response.json()
        return str(body.get("message") or body.get("error") or body.get("hint") or f"HTTP {response.status_code}")[:300]
    except (ValueError, AttributeError):
        return f"HTTP {response.status_code}"

def db(access, table, method="GET", params=None, data=None):
    response = requests.request(
        method, f"{SUPABASE_URL}/rest/v1/{table}", params=params, json=data, timeout=25,
        headers={
            "apikey": SUPABASE_KEY,
            "Authorization": f"Bearer {access}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "Prefer": "return=representation",
        },
    )
    if not response.ok:
        raise RuntimeError(response_error(response))
    return response.json() if response.content else []

def rows(access, table, columns, extra=None):
    params = {"select": columns, "order": "created_at.desc", "limit": "100"}
    if extra:
        params.update(extra)
    return db(access, table, params=params) or []

def patch(access, table, row_id, values):
    return db(access, table, "PATCH", {"id": f"eq.{row_id}"}, values)

def archive(access, table, row_id):
    patch(access, table, row_id, {"deleted_at": datetime.now(timezone.utc).isoformat()})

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

try:
    access = user.tokens["access"]
except (KeyError, AttributeError, TypeError):
    access = None

user_id = user.get("sub")
email = user.get("email", "ConfigKit member")
name = user.get("name") or (email.split("@")[0] if "@" in email else "there")

with st.sidebar:
    st.markdown("## 👑 ConfigKit Studio")
    st.caption("Signed in with ConfigKit")
    st.write(f"**{name}**")
    st.caption(email)
    page = st.radio("Navigate", ["🏠 Dashboard", "✨ Nova AI Studio", "🗂️ Workspace"], label_visibility="collapsed")
    if st.button("Sign out", use_container_width=True):
        st.logout()

st.markdown(f'<div class="ck-hero"><h1>👑 Welcome, {html.escape(str(name))}!</h1><p>Your ideas, conversations and projects — together in one place.</p></div>', unsafe_allow_html=True)

if not access or not user_id:
    st.error("Your sign-in is missing its secure Supabase access token.")
    st.write("In Streamlit Community Cloud → Manage app → Settings → Secrets, add this line inside the existing shared auth section (not the ConfigKit provider section):")
    st.code('expose_tokens = "access"', language="toml")
    st.caption("Save, then sign in again. The token is only used server-side and is never shown.")
    st.stop()

try:
    projects = rows(access, "configkit_projects", "id,name,description,status,priority,created_at", {"deleted_at":"is.null"})
    tasks = rows(access, "configkit_tasks", "id,title,description,status,priority,due_at,created_at", {"deleted_at":"is.null"})
    notes = rows(access, "configkit_notes", "id,title,content,folder,color,created_at", {"deleted_at":"is.null"})
except (requests.RequestException, RuntimeError) as exc:
    st.error(f"Could not load your private workspace: {exc}")
    st.caption("If your access token expired, sign out and sign in again.")
    st.stop()

if page == "🏠 Dashboard":
    st.subheader("Your overview")
    metrics = [("Projects",len(projects),"🗂️"),("Tasks",len(tasks),"☑️"),("To do",sum(t["status"]!="completed" for t in tasks),"⏳"),("Notes",len(notes),"📝")]
    cols = st.columns(4)
    for col,(label,value,emoji) in zip(cols,metrics):
        with col:
            st.markdown(f'<div class="ck-metric">{emoji} {label}<div class="ck-number">{value}</div></div>',unsafe_allow_html=True)
    left,right = st.columns(2)
    with left:
        st.markdown("### 🚀 Quick actions")
        if st.button("✨ Open Nova AI Studio",use_container_width=True):
            st.info("Choose Nova AI Studio in the sidebar.")
        with st.form("quick_task"):
            title=st.text_input("New task")
            if st.form_submit_button("Add task"):
                if title.strip():
                    db(access,"configkit_tasks","POST",data={"title":title.strip(),"description":"","status":"todo","priority":"medium"})
                    st.rerun()
                st.warning("Enter a task name.")
        with st.form("quick_note"):
            title=st.text_input("New note title")
            body=st.text_area("Note")
            if st.form_submit_button("Save note"):
                if title.strip() or body.strip():
                    db(access,"configkit_notes","POST",data={"user_id":user_id,"title":title.strip() or "Untitled note","content":body.strip()})
                    st.rerun()
                st.warning("Add a title or note text.")
    with right:
        st.markdown("### 📌 Recent tasks")
        for task in tasks[:6]:
            st.write(("✅ " if task["status"]=="completed" else "▫️ ")+task["title"])
        if not tasks:
            st.info("Your task list is ready.")
        st.markdown("### 🌈 Welcome to your workspace")
        st.write("Your projects, tasks, notes and Nova conversations are saved to your ConfigKit account.")

elif page == "✨ Nova AI Studio":
    st.subheader("✨ Nova AI Studio")
    st.caption("Real ConfigKit Nova answers with private, saved conversation history.")
    conversations = rows(access,"nova_conversations","id,title,created_at,updated_at",{"is_archived":"eq.false"})
    if st.button("＋ New conversation",type="primary"):
        created=db(access,"nova_conversations","POST",data={"user_id":user_id,"title":"New conversation"})
        st.session_state["nova_conversation_id"]=created[0]["id"]
        st.rerun()
    labels={f'{c["title"]} · {c["id"][:8]}':c["id"] for c in conversations}
    if labels:
        label=st.selectbox("Saved conversations",list(labels))
        conversation_id=labels[label]
        st.session_state["nova_conversation_id"]=conversation_id
    else:
        conversation_id=st.session_state.get("nova_conversation_id")
    messages=[]
    if conversation_id:
        messages=db(access,"nova_messages",params={"select":"id,role,content,created_at","conversation_id":f"eq.{conversation_id}","order":"created_at.asc","limit":"100"})
    for item in messages:
        with st.chat_message(item["role"]):
            st.markdown(item["content"])
    prompt=st.chat_input("Ask Nova anything…")
    if prompt:
        if not conversation_id:
            created=db(access,"nova_conversations","POST",data={"user_id":user_id,"title":prompt[:120] or "New conversation"})
            conversation_id=created[0]["id"]
            st.session_state["nova_conversation_id"]=conversation_id
        db(access,"nova_messages","POST",data={"conversation_id":conversation_id,"user_id":user_id,"role":"user","content":prompt[:20000]})
        with st.chat_message("user"):
            st.markdown(prompt)
        history=[{"role":m["role"],"content":m["content"]} for m in messages[-8:]]
        with st.chat_message("assistant"):
            with st.spinner("Nova is thinking…"):
                try:
                    response=requests.post(
                        NOVA_URL,timeout=70,
                        headers={"apikey":SUPABASE_KEY,"Authorization":f"Bearer {access}","Content-Type":"application/json","Origin":"https://huynhw19.github.io"},
                        json={"question":prompt,"history":history,"context":"unsure","mode":"general"},
                    )
                    if not response.ok:
                        raise RuntimeError(response_error(response))
                    answer=response.json().get("answer")
                    if not isinstance(answer,str) or not answer.strip():
                        raise RuntimeError("Nova returned an empty answer.")
                    st.markdown(answer)
                    db(access,"nova_messages","POST",data={"conversation_id":conversation_id,"user_id":user_id,"role":"assistant","content":answer[:20000]})
                    patch(access,"nova_conversations",conversation_id,{"updated_at":datetime.now(timezone.utc).isoformat()})
                except (requests.RequestException,RuntimeError,ValueError) as exc:
                    st.error(f"Nova could not answer: {exc}")
                    st.caption("Your question was saved. Try sending another message in a moment.")
        st.rerun()
    if conversation_id and st.button("Archive this conversation"):
        patch(access,"nova_conversations",conversation_id,{"is_archived":True})
        st.session_state.pop("nova_conversation_id",None)
        st.rerun()

elif page == "🗂️ Workspace":
    st.subheader("🗂️ Your Workspace")
    project_tab,task_tab,note_tab=st.tabs(["Projects","Tasks","Notes"])
    with project_tab:
        with st.form("create_project",clear_on_submit=True):
            name=st.text_input("Project name")
            description=st.text_area("Description")
            status=st.selectbox("Status",["planning","active","on_hold","completed"])
            priority=st.selectbox("Priority",["low","medium","high"],index=1)
            if st.form_submit_button("Create project",type="primary"):
                if name.strip():
                    db(access,"configkit_projects","POST",data={"name":name.strip(),"description":description.strip(),"status":status,"priority":priority})
                    st.rerun()
                st.warning("Give your project a name.")
        for p in projects:
            with st.expander("📁 "+p["name"]):
                st.write(p["description"] or "No description yet.")
                st.caption(f'{p["status"]} · {p["priority"]}')
                if st.button("Archive project",key="project_"+p["id"]):
                    archive(access,"configkit_projects",p["id"]); st.rerun()
    with task_tab:
        with st.form("create_task",clear_on_submit=True):
            title=st.text_input("Task")
            description=st.text_area("Description")
            priority=st.selectbox("Task priority",["low","medium","high"],index=1)
            if st.form_submit_button("Add task",type="primary"):
                if title.strip():
                    db(access,"configkit_tasks","POST",data={"title":title.strip(),"description":description.strip(),"status":"todo","priority":priority})
                    st.rerun()
                st.warning("Enter a task name.")
        for task in tasks:
            c1,c2,c3=st.columns([.08,.72,.2])
            with c1:
                done=st.checkbox("Done",value=task["status"]=="completed",key="done_"+task["id"],label_visibility="collapsed")
            with c2:
                st.markdown(("~~"+task["title"]+"~~") if done else task["title"])
                st.caption(f'{task["status"]} · {task["priority"]}')
            with c3:
                if st.button("Archive",key="task_"+task["id"]):
                    archive(access,"configkit_tasks",task["id"]); st.rerun()
            new_status="completed" if done else "todo"
            if new_status!=task["status"]:
                patch(access,"configkit_tasks",task["id"],{"status":new_status,"completed_at":datetime.now(timezone.utc).isoformat() if done else None})
                st.rerun()
    with note_tab:
        with st.form("create_note",clear_on_submit=True):
            title=st.text_input("Note title")
            content=st.text_area("Write your note",height=130)
            if st.form_submit_button("Save note",type="primary"):
                if title.strip() or content.strip():
                    db(access,"configkit_notes","POST",data={"user_id":user_id,"title":title.strip() or "Untitled note","content":content.strip()})
                    st.rerun()
                st.warning("Add a title or some note text.")
        for note in notes:
            with st.expander("📝 "+note["title"]):
                st.write(note["content"] or "This note is empty.")
                if st.button("Archive note",key="note_"+note["id"]):
                    archive(access,"configkit_notes",note["id"]); st.rerun()

st.divider()
st.caption("ConfigKit Studio · ConfigKit OAuth · Supabase Row Level Security · Nova AI")
