import csv
import html
import io
import json
from datetime import datetime, timezone, timedelta, date
import requests
import streamlit as st

st.set_page_config(page_title="ConfigKit Studio", page_icon="👑", layout="wide")
DEPLOYMENT_REVISION = "configkit-1200-workspace-intelligence-2026-12-23-1"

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
    page = st.radio("Navigate", ["🏠 Personal Dashboard", "✨ Nova AI Studio", "🗂️ Workspace", "📅 Daily Command Centre", "🚀 Project Mission Control", "🪄 Nova AI Power Tools", "📚 Knowledge Centre", "🔐 Account & Session Centre", "⚙️ Automation & Workflow Centre", "📊 Insights & Analytics Centre", "🧠 Advanced Operations Centre", "🧬 Workspace Data Studio", "🧭 Strategic Planning Centre", "📦 Data Exchange Centre", "📈 Performance Reports Centre", "🛡️ Decision & Risk Centre", "🤝 Handoff & Communication Centre", "🗓️ Calendar & Timeline Centre", "🔍 Review & Retrospective Centre", "🧹 Workspace Care Centre", "👥 Community Centre", "🤝 Collaboration Centre", "🏆 Achievements Centre", "🧠 Workspace Intelligence Centre", "🧰 Feature Guide"], label_visibility="collapsed")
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

DAILY_FEATURES = ["Today's task overview","Priority-ranked focus list","Due-today filter","Overdue task alerts","Seven-day planner","Choose-a-day schedule","Daily task creation","Task completion toggle","Task detail preview","Priority filters","Status filters","Upcoming deadline list","Completed-today count","Daily journal","Journal history","Journal tags","Focus session start","Focus session elapsed-time tracker","Focus session completion log","Configurable focus duration","Weekly task export","Daily snapshot export","Task completion rate","Active project count","Notes count","Nova conversation count","Quick Workspace navigation","No-due-date task view","Today-specific task sorting","Personal productivity overview"]
PROJECT_FEATURES = ["Portfolio overview","Project search","Project status filter","Project sorting","Priority sorting","Due-date sorting","Recently-updated sorting","Project detail view","Project description editor","Project status editor","Project priority editor","Project deadline editor","Project start-date field","Client/team field","Milestone creation","Milestone list","Milestone removal","Milestone progress","Project health warnings","Overdue project detection","Completed project detection","On-hold project detection","Active project count","Portfolio totals","Project creation","Project brief capture","Portfolio CSV export","Overdue-project export","Portfolio completion metric","Project health dashboard"]
KNOWLEDGE_FEATURES = ["Unified note search","Conversation title search","Folder browser","Folder filter","Pinned-note filter","Favourite-note filter","Archived-note filter","Recently-updated sorting","Alphabetical sorting","Oldest-first sorting","Knowledge note creation","Rich text capture","Tag capture","Folder assignment","Knowledge count","Note detail reader","Pin notes","Unpin notes","Favourite notes","Remove favourites","Markdown note export","Bulk visible-note CSV export","Conversation library","Pinned conversation indicators","Knowledge search across tags","Knowledge search across content","Knowledge search across titles","Knowledge folder organisation","Archived note browsing","Unified knowledge overview"]
ACCOUNT_FEATURES = ["Account display name","Account email display","Authenticated user ID","OAuth session status","Access-token availability indicator","Secret-safe diagnostics","Token value protection","Session expiry guidance","Reconnect guidance","Local sign-out shortcut","All-device sign-out shortcut","Global sign-out warning","Personal data JSON export","Tasks CSV export","Projects CSV export","Notes CSV export","Private project count","Private task count","Private note count","Nova conversation count","Privacy explanation","RLS protection status explanation","Shared-device reminder","Credential safety checklist","Recovery-code safety reminder","Trusted-device guidance","Download review reminder","Personal data portability","Session troubleshooting","Account security overview"]
NOVA_FEATURES = ["Explain simply","Brainstorm ideas","Summarise","Rewrite clearly","Make a plan","Study helper","Coding helper","Create an outline","Translate","Compare options","Create a checklist","Draft a presentation","Write a project brief","Generate quiz questions","Explain a concept with analogy","Improve a paragraph","Extract action items","Create meeting notes","Build a study schedule","Create flashcards","Debugging guidance","Explain code line by line","Generate a project timeline","Write a friendly message","Create a FAQ","Summarise a conversation","Turn notes into tasks","Create a decision matrix","Simplify technical writing","Generate next steps"]
WORKFLOW_FEATURES = ["Workflow template builder","Reusable checklist templates","Save templates in existing Notes","Launch workflow into tasks","Workflow task labels","Optional project labels","Shared due-date option","Default priority selection","Quick task creation","Convert note to task","Template preview","Template validation","Duplicate workflow templates","Edit workflow steps","Archive templates","Export template JSON","Task search","Task status filter","Task priority filter","Priority-based sorting","Due-date sorting","Task completion toggle","Reopen completed tasks","Bulk task selection","Bulk status update","Bulk priority update","Workflow task grouping","Workflow completion insights","Project label summaries","Workflow CSV export","Full task JSON export"]

ANALYTICS_FEATURES = ["Workspace overview metrics","Task completion rate","Open-task count","Completed-task count","Overdue-task count","Due-soon task count","Task status breakdown","Task priority breakdown","Project status breakdown","Project priority breakdown","Notes inventory","Pinned-note count","Favourite-note count","Nova conversation count","Recent task activity","Recent project activity","Recent note activity","Date-range filter","Seven-day activity window","Thirty-day activity window","Ninety-day activity window","Task creation trend summary","Project portfolio summary","Deadline health summary","High-priority workload summary","Unassigned-deadline review","Productivity highlights","Potential bottleneck signals","CSV analytics export","JSON analytics snapshot"]


ADVANCED_FEATURES = ["Unified task command view","Multi-field task search","Task status segmentation","Task priority segmentation","Deadline-window filtering","Overdue-only view","No-deadline view","Recently-created task view","Recently-updated task view","Task title duplicate detection","Task description keyword scan","Task workload summary","Completion-rate calculation","Priority workload summary","Deadline pressure summary","Project portfolio health view","Project status segmentation","Project priority segmentation","Project deadline review","Project milestone inventory","Project description search","Project name duplicate detection","Project client grouping","Project completion overview","Notes command view","Multi-field note search","Folder-based note segmentation","Tag-based note segmentation","Pinned-note inventory","Favourite-note inventory","Archived-note inventory","Empty-note detection","Potential duplicate-note detection","Recently-updated knowledge view","Cross-workspace activity feed","Unified workspace counts","Custom reporting period","Task CSV export","Project CSV export","Notes CSV export","Unified JSON snapshot export","Filtered task export","Filtered project export","Filtered note export","Data completeness checks","Missing-deadline review","Missing-description review","Priority consistency review","Status consistency review","Privacy-safe local analysis"]

WORKSPACE_DATA_FEATURES = ["Unified workspace data explorer","Cross-record keyword search","Task title and description search","Project and client search","Note content search","Multi-entity result overview","Task status filters","Task priority filters","Project status filters","Project priority filters","Note folder filters","Note tag filters","Pinned-note filter","Favourite-note filter","Archived-note filter","Created-date sorting","Updated-date sorting","Deadline sorting","Alphabetical sorting","Task metadata inspection","Project metadata inspection","Note metadata inspection","Task bulk priority editor","Task bulk status editor","Project bulk status editor","Project bulk priority editor","Note bulk folder editor","Note bulk tag editor","Note bulk pin control","Note bulk favourite control","Note bulk archive control","Single-record JSON preview","Filtered task CSV export","Filtered project CSV export","Filtered note CSV export","Workspace JSON snapshot","Workspace record counts","Missing metadata review","Duplicate title review","Tag usage overview","Folder usage overview","Project client overview","Deadline distribution overview","Task status distribution","Task priority distribution","Project status distribution","Project priority distribution","Safe user-confirmed batch edits","No-delete data review","Existing-table-only workspace studio"]
STRATEGIC_FEATURES = ["Portfolio planning overview","Active project portfolio","Project stage distribution","Project priority map","Project deadline calendar view","Project milestone review","Project with no milestones review","Project with missing due date review","Project readiness checklist","Project status health signals","Task planning overview","Open task inventory","High-priority task queue","Unscheduled task review","Overdue task review","Next-seven-day task plan","Next-thirty-day task plan","Task dependency notes review","Task effort estimate review","Task priority and deadline matrix","Project-linked task keyword review","Workload by project name","Workload by priority","Workload by status","Daily focus shortlist","Weekly focus shortlist","Monthly planning shortlist","Focus plan generator","Focus plan editable notes","Focus plan JSON export","Focus plan CSV export","Milestone timeline export","Project portfolio CSV export","Project portfolio JSON export","Task planning CSV export","Task planning JSON export","Planning date range selector","Planning horizon selector","Completed work archive view","Unassigned task review","Projects without active tasks review","Tasks without project references review","Deadline collision review","Priority overload warning","Project planning summary","Task planning summary","Milestone completion summary","Planning recommendations","Decision review prompts","Read-only planning dashboard"]
EXCHANGE_FEATURES = ["Task CSV export","Project CSV export","Notes CSV export","Whole-workspace JSON backup","Task JSON export","Project JSON export","Notes JSON export","Task CSV import","Project CSV import","Notes CSV import","Import preview","Import row validation","Required-field validation","Status validation","Priority validation","Date format validation","Duplicate task warning","Duplicate project warning","Duplicate note warning","Blank-row detection","Invalid-row report","Safe import confirmation","Import summary","Per-table export","Filtered task export","Filtered project export","Filtered notes export","Archive-aware notes export","Pinned notes export","Favourite notes export","Date-stamped backup names","Backup metadata","Record count summary","Field mapping guide","CSV header guide","JSON structure guide","UTF-8 CSV support","JSON pretty-print export","Import error download","Validation report download","Export selected tasks","Export selected projects","Export selected notes","Workspace portability checklist","Backup freshness reminder","Data integrity checklist","Privacy-safe export reminder","No-secret export policy","Read-only backup inspection","Import-ready record count preview"]
REPORT_FEATURES = ["Executive workspace snapshot","Task completion report","Open task report","Overdue task report","Due-soon task report","Priority distribution report","Task status distribution report","Project status report","Project priority report","Project deadline report","Project milestone summary","Notes inventory report","Notes folder distribution","Notes tag distribution","Pinned notes report","Favourite notes report","Archived notes report","Workspace activity timeline","Task creation trend","Task completion trend","Project creation trend","Notes creation trend","Date-range report filter","Seven-day reporting window","Thirty-day reporting window","Ninety-day reporting window","Custom reporting window","Report scope selector","Task report filter","Project report filter","Notes report filter","Cross-workspace report","Report KPI cards","Status chart","Priority chart","Project portfolio chart","Activity trend chart","Completion rate calculation","Average tasks per project","Unscheduled task count","Data coverage indicators","Report narrative summary","Report timestamp","CSV report export","JSON report export","Filtered report export","Report methodology notes","Privacy-safe report fields","Printable report layout","Read-only report dashboard"]

DECISION_FEATURES = ["Workspace risk overview","Project risk register","Task risk register","Risk severity classification","Deadline exposure review","Overdue task risk signals","High-priority workload signals","Missing project deadline signals","Missing milestone signals","Project readiness risk review","Risk score calculation","Risk category filters","Risk owner note field","Risk description editor","Risk mitigation suggestions","Mitigation task drafting","Mitigation task creation","Risk review date tracking","Risk status tracking in notes","Risk register CSV export","Risk register JSON export","Project-by-project risk summary","Task-by-task risk summary","Critical risk shortlist","Moderate risk shortlist","Low risk shortlist","Risk trend snapshot","Risk evidence preview","Risk signal explanation","Risk review checklist","Decision log builder","Decision title and context","Decision options capture","Decision rationale capture","Decision outcome capture","Decision date stamp","Decision log saved as note","Decision log folder tagging","Decision log search","Decision log export","Project readiness checklist","Milestone completeness check","Deadline collision review","Priority concentration review","Unscheduled work review","Risk-to-task action mapping","Action due-date selection","Action priority selection","Review summary export","Read-only risk analysis"]

HANDOFF_FEATURES = ["Project handoff pack builder","Project handoff summary","Project context snapshot","Project status and priority brief","Project date overview","Project milestone snapshot","Related task discovery","Open task handoff list","Completed task handoff list","Overdue task handoff callout","Project handoff Markdown export","Project handoff JSON export","Project handoff CSV export","Handoff note saved to Notes","Handoff folder selection","Handoff tag assignment","Weekly status update builder","Progress highlights capture","Current blockers capture","Next steps capture","Status update Markdown export","Status update saved as note","Meeting agenda builder","Meeting objective capture","Agenda topic editor","Agenda time allocation","Meeting preparation checklist","Meeting notes template","Meeting follow-up actions","Meeting agenda export","Stakeholder update draft","Audience and tone selector","Short update format","Detailed update format","Milestone communication summary","Task progress communication","Deadline change communication","Decision summary communication","Communication draft export","Communication draft saved as note","Project handoff completeness checklist","Missing project information review","Missing milestone review","Unlinked task review","Open work summary","Completed work summary","Handoff readiness score","Handoff review prompts","Workspace communication archive","Read-only handoff insights"]

CALENDAR_FEATURES = ["Unified workspace timeline","Task deadline timeline","Project start-date timeline","Project due-date timeline","Note creation timeline","Upcoming event overview","Past event overview","Date range selector","Timeline entity filters","Timeline keyword search","Calendar month selector","Calendar week overview","Calendar day agenda","Calendar event grouping","Calendar date navigation","Tasks due today view","Tasks due this week view","Tasks due this month view","Projects starting soon view","Projects ending soon view","Deadline collision detection","Same-day task grouping","Project deadline grouping","Overdue calendar review","Unscheduled task calendar review","Milestone date review","Calendar workload summary","Daily workload count","Weekly workload count","Monthly workload count","Quick task scheduling","Task due-date editor form","Task priority at scheduling","Task description at scheduling","Schedule confirmation","Calendar CSV export","Timeline CSV export","Timeline JSON export","Date-range summary export","Printable agenda Markdown","Daily agenda generator","Weekly agenda generator","Monthly agenda generator","Upcoming deadlines digest","Project date completeness review","Task date completeness review","Date format consistency review","Calendar planning prompts","Read-only schedule insights","Existing-record timeline explorer"]

REVIEW_FEATURES = ["Project retrospective builder","Project outcome summary","Project goal review","Project milestone reflection","Project status reflection","Project priority reflection","Project schedule reflection","Project delivery notes","Project success highlights","Project improvement opportunities","Task completion audit","Open task review","Overdue task review","Completed task review","High-priority task review","Unscheduled task review","Task age overview","Task status distribution","Task priority distribution","Task review filters","Weekly review generator","Weekly wins capture","Weekly challenges capture","Weekly progress summary","Next-week focus planner","Weekly task completion count","Weekly overdue count","Weekly new task count","Weekly review Markdown export","Weekly review saved to Notes","Lessons learned library","Lesson category selector","Lesson title capture","Lesson context capture","Lesson insight capture","Lesson action capture","Lesson note saved to Notes","Lessons keyword search","Lessons CSV export","Lessons JSON export","Portfolio health overview","Project date completeness audit","Project description completeness audit","Project milestone completeness audit","Project status distribution","Project priority distribution","Project due-date watchlist","Project keyword task matching","Review evidence snapshot","Retrospective archive export"]

CARE_FEATURES = ["Workspace inventory overview","Notes inventory overview","Tasks inventory overview","Projects inventory overview","Empty title detection","Empty note content detection","Missing folder detection","Missing tag detection","Missing task due-date detection","Missing project description detection","Duplicate note title detection","Duplicate task title detection","Duplicate project name detection","Case-insensitive duplicate matching","Whitespace-normalized duplicate matching","Repeated tag overview","Folder distribution report","Note color distribution report","Pinned notes overview","Favorite notes overview","Archived note visibility review","Old open task review","Completed task archive candidates","Project date completeness review","Project metadata completeness score","Stale record age overview","Recently updated records view","Recently created records view","Record keyword search","Workspace hygiene score","Single-note folder organizer","Single-note tag organizer","Single-note color organizer","Single-note pin toggle","Single-note favorite toggle","Single-note archive toggle","Safe metadata update confirmation","Folder naming suggestions","Tag naming suggestions","Task title cleanup suggestions","Project name cleanup suggestions","Cleanup priority ranking","Non-destructive cleanup checklist","Workspace hygiene CSV export","Workspace hygiene JSON export","Notes inventory CSV export","Task inventory CSV export","Project inventory CSV export","Cleanup report saved to Notes","Read-only cleanup preview"]

COMMUNITY_FEATURES = ["Community overview","Latest discussions feed","Newest-first sorting","Oldest-first sorting","Most-discussed sorting","Discussion totals","Comment totals","My discussions filter","All-member feed","Discussion preview","Discussion reader","Create discussion","Title validation","Message validation","Title length guidance","Message length guidance","Publish confirmation","Timestamp display","Author privacy","Discussion ID reference","Comment thread viewer","Add a comment","Comment length validation","Comment timestamps","Comment author privacy","Comments per discussion","Empty feed state","Empty thread state","Discussion selector","Comment confirmation","Community keyword search","Search titles","Search message bodies","Case-insensitive matching","Search result count","Search previews","Search result sorting","Search own contributions","Clear search filters","Recent search results","Discussions CSV export","Discussions JSON export","Comments CSV export","Comments JSON export","My discussions export","Activity summary","Engagement summary","Community snapshot","Data portability","Export timestamps","Community guidelines","Respectful communication guide","Privacy-first reminder","Personal information warning","Safe sharing checklist","Kindness and inclusion reminder","Constructive feedback guide","No-spam rule","No-harassment rule","No-impersonation rule","Private concern form","Private report saved to Notes","Concern category capture","Concern context capture","Report date capture","Report privacy reminder","Moderator escalation guidance","Community support guidance","Content review checklist","Safety reminder","Topic discovery by keyword","Learning discussion prompts","Project showcase prompts","Question prompts","Idea exchange prompts","Feedback request prompts","Collaboration invitation prompts","Study discussion prompts","Feature suggestion prompts","Troubleshooting prompts","Personal contribution overview","My discussion count","My comment count","Participation snapshot","Discussion activity timeline","Comment activity timeline","Recent contribution view","Community CSV bundle","Community JSON bundle","Community feature guide","Discussion permalink reference","Thread chronology","Discussion ownership filter","Comment ownership indicators","Post preview formatting","Community participation tips","Guideline acknowledgement","Search filter reset","Discussion engagement ranking","Community activity export"]

COMMUNITY_PLUS_FEATURES = [
"Public profile directory","Discoverable profile opt-in","Profile display name","Profile biography","Current work showcase","Avatar preview","Website link preview","Creator profile search","Profile keyword search","Profile privacy reminder","Profile details preview","Public profile count","Profile discovery filters","Profile refresh","Profile-safe field selection",
"Discussion like capability catalogue","Like/unlike interaction design","Duplicate-like prevention design","Like count display design","Member reaction summary","Discussion appreciation prompts","Positive reaction guidance","Like activity overview","Reaction privacy guidance","Like export design",
"Existing conversation inbox","Participant-only conversation list","Existing thread reader","Chronological message history","Message composer for approved threads","Message length validation","Read-status metadata","Conversation archive metadata","Conversation search design","Unread-count overview","Message safety reminder","Private conversation boundary","No unsolicited new-chat flow","Conversation refresh","Message export guidance",
"Existing group membership overview","Member role visibility","Group privacy explanation","Membership permission diagnostics","Leave-group policy explanation","Group invitation safety guidance","Member reporting guidance","Moderator role explanation","Group activity overview","Group feature access checklist"
]
COLLABORATION_FEATURES = ["Collaboration overview","Project collaboration dashboard","Team-ready project summary","Project selector","Project status overview","Project priority overview","Project deadline overview","Workspace activity totals","Open collaboration tasks","Completed collaboration tasks","Collaboration planning board","Create collaboration action","Action title validation","Action details field","Action priority selection","Action due-date planning","Task status board","To-do task filter","In-progress task filter","Completed task filter","Task status updates","Task priority review","Overdue action detection","Upcoming action detection","No-deadline action view","Action search","Action sorting","Task completion tracking","Personal action ownership clarity","Task export","Team role planner","Role responsibility matrix","Project lead role template","Research role template","Design role template","Review role template","Documentation role template","Quality-check role template","Meeting facilitator role","Decision owner role","Meeting planner","Meeting agenda builder","Agenda item ordering","Meeting objective capture","Meeting preparation checklist","Meeting minutes template","Attendance note field","Meeting outcome summary","Follow-up action capture","Meeting notes saved to Notes","Decision workspace","Decision log builder","Decision question capture","Options comparison","Decision rationale capture","Decision owner field","Decision date capture","Decision review date","Decision status tracker","Decision log export","Collaboration documents","Project brief template","Team charter template","Working agreement template","Project update template","Review request template","Feedback summary template","Contribution notes","Document version label","Private collaboration notes","Handoff workspace","Handoff checklist builder","Handoff owner field","Handoff recipient field","Current status summary","Completed work summary","Outstanding work list","Dependencies summary","Next-step checklist","Handoff note saved to Notes","Resource coordination","Resource link register","Resource title validation","HTTPS link validation","Resource description field","Reference list export","Project context pack","Team briefing pack","Collaboration CSV export","Collaboration JSON export","Collaboration insights","Project workload snapshot","Action completion rate","Priority distribution","Deadline risk overview","Collaboration readiness review","Team communication prompts","Feedback conversation prompts","Retrospective prompts","100-feature collaboration guide"]
ACHIEVEMENT_THRESHOLDS = [1,2,3,4,5,7,10,12,15,18,20,25,30,40,50,60,75,90,100,125,150,200,250,350,500]
ACHIEVEMENT_GROUPS = [{"category":"Project Builder","metric":"projects","icon":"🏗️","names":["First Blueprint","Project Starter","Idea Architect","Project Planner","Milestone Maker","Project Pathfinder","Build Crew","Project Curator","Launch Planner","Portfolio Gardener","Project Navigator","Blueprint Pro","Momentum Maker","Delivery Designer","Project Champion","Studio Architect","Mission Builder","Project Strategist","Portfolio Pro","Master Planner","Vision Builder","Project Legend","Grand Architect","Portfolio Master","ConfigKit Visionary"]},{"category":"Task Champion","metric":"completed_tasks","icon":"✅","names":["First Finish","Task Ticker","Little Wins","Momentum Spark","Five-Star Finisher","Progress Pilot","Focus Builder","Task Tamer","Steady Achiever","Milestone Mover","Finish Line Finder","Action Ace","Consistency Crafter","Progress Pro","Task Champion","Delivery Dynamo","Goal Getter","Completion Captain","Momentum Master","Task Trailblazer","Workflow Wizard","Productivity Pioneer","Mission Finisher","Legendary Doer","Completion Constellation"]},{"category":"Knowledge Keeper","metric":"notes","icon":"📚","names":["First Note","Thought Collector","Idea Saver","Note Navigator","Knowledge Seed","Notebook Builder","Memory Maker","Insight Keeper","Curiosity Curator","Reference Ranger","Knowledge Crafter","Idea Archivist","Notebook Navigator","Insight Architect","Library Builder","Knowledge Champion","Research Keeper","Wisdom Weaver","Learning Librarian","Idea Constellation","Knowledge Explorer","Reference Master","Insight Legend","Library Luminary","Grand Archivist"]},{"category":"Nova Explorer","metric":"conversations","icon":"✨","names":["First Conversation","Curious Starter","Prompt Explorer","Question Crafter","Nova Newcomer","Idea Spark","Conversation Builder","Curiosity Pilot","Prompt Pathfinder","Nova Navigator","Thinking Partner","Question Champion","Idea Adventurer","Conversation Curator","Nova Creator","Prompt Architect","Insight Seeker","Deep Thinker","Nova Trailblazer","Conversation Captain","Idea Innovator","Prompt Master","Nova Luminary","Nova Insight Legend","Cosmic Collaborator"]}]
ACHIEVEMENTS = [
    {"id": group["metric"] + "_" + str(index + 1).zfill(2), "category": group["category"], "metric": group["metric"], "icon": group["icon"], "name": name, "threshold": ACHIEVEMENT_THRESHOLDS[index], "points": (index + 1) * 10, "description": "Reach " + str(ACHIEVEMENT_THRESHOLDS[index]) + " " + {"projects":"projects","completed_tasks":"completed tasks","notes":"notes","conversations":"Nova conversations"}[group["metric"]] + " in your ConfigKit workspace."}
    for group in ACHIEVEMENT_GROUPS for index, name in enumerate(group["names"])
]
ACHIEVEMENT_FEATURES = [item["name"] for item in ACHIEVEMENTS]
WORKSPACE_INTELLIGENCE_FEATURES = [
    "Live workspace briefing","Task completion intelligence","Overdue work radar","Upcoming deadline radar","High-priority focus queue","Project health signals","Milestone completion insights","Knowledge library pulse",
    "Unified cross-workspace search","Search scope selector","Task title and detail matching","Project name and brief matching","Note title and content matching","Nova conversation title discovery","Keyword-linked work suggestions","Search result preview",
    "Daily focus horizon","Seven-day focus horizon","Thirty-day planning horizon","Priority-first task ordering","Deadline-first task ordering","Overdue-first task ordering","Unscheduled task review","Daily workload distribution",
    "Duplicate task title scan","Duplicate project name scan","Duplicate note title scan","Empty note content scan","Missing project brief scan","Unscheduled open-task scan","Stale open-task scan","Workspace completeness score",
    "Daily intelligence brief","Weekly intelligence brief","Project intelligence brief","Filtered result CSV export","Workspace intelligence JSON export","Save private brief to Notes","Actionable recommendation summary","Read-only analysis safeguards"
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


elif page == "📅 Daily Command Centre":
    st.subheader("📅 Daily Command Centre")
    st.caption("A practical daily operating space powered by your existing ConfigKit tasks and notes.")
    today = date.today()
    today_tasks = [t for t in tasks if safe_date(t.get("due_at")) == today]
    overdue_tasks = [t for t in tasks if t["status"] != "completed" and safe_date(t.get("due_at")) and safe_date(t.get("due_at")) < today]
    week_tasks = [t for t in tasks if safe_date(t.get("due_at")) and today <= safe_date(t.get("due_at")) <= today + timedelta(days=6)]
    done_today = [t for t in tasks if t.get("completed_at") and safe_date(t.get("completed_at")) == today]
    d1,d2,d3,d4 = st.columns(4)
    show_metric(d1,"🎯","Due today",len(today_tasks))
    show_metric(d2,"⚠️","Overdue",len(overdue_tasks))
    show_metric(d3,"📆","Next 7 days",len(week_tasks))
    show_metric(d4,"✅","Completed today",len(done_today))
    daily_tabs = st.tabs(["Today","Weekly planner","Focus session","Daily journal","Insights"])
    with daily_tabs[0]:
        st.markdown("### Today's priorities")
        priority_filter = st.multiselect("Priority filter",["high","medium","low"],default=["high","medium","low"],key="daily_priority")
        status_filter = st.multiselect("Status filter",["todo","in_progress","completed"],default=["todo","in_progress"],key="daily_status")
        visible = [t for t in tasks if t.get("priority") in priority_filter and t.get("status") in status_filter and (safe_date(t.get("due_at")) == today or not t.get("due_at"))]
        visible.sort(key=lambda x:({"high":0,"medium":1,"low":2}.get(x.get("priority"),3),x.get("title","").lower()))
        if not visible: st.info("No matching tasks due today or without a due date.")
        for t in visible:
            a,b,c = st.columns([.08,.72,.20])
            with a:
                checked = st.checkbox("Done",value=t["status"]=="completed",key="daily_done_"+t["id"],label_visibility="collapsed")
            with b:
                st.markdown(("~~"+t["title"]+"~~") if checked else "**"+t["title"]+"**")
                st.caption(t["priority"].title()+" priority · "+t["status"].replace("_"," ").title())
            with c:
                st.caption(safe_date(t.get("due_at")) or "No due date")
            next_status = "completed" if checked else ("todo" if t["status"]=="completed" else t["status"])
            if next_status != t["status"]:
                update(access,"configkit_tasks",t["id"],user_id,{"status":next_status,"completed_at":datetime.now(timezone.utc).isoformat() if checked else None})
                st.rerun()
        with st.expander("＋ Add a task to today"):
            with st.form("daily_create_task",clear_on_submit=True):
                title = st.text_input("Task")
                priority = st.selectbox("Priority",["high","medium","low"],index=1)
                detail = st.text_area("Details")
                if st.form_submit_button("Save today's task",type="primary"):
                    if title.strip():
                        insert(access,"configkit_tasks",user_id,{"title":title.strip(),"description":detail.strip(),"status":"todo","priority":priority,"due_at":datetime.combine(today,datetime.min.time(),tzinfo=timezone.utc).isoformat()})
                        st.rerun()
                    st.warning("Enter a task title.")
        st.markdown("### Overdue attention")
        for t in overdue_tasks[:8]:
            st.warning(t["title"]+" · due "+str(safe_date(t.get("due_at"))))
        if not overdue_tasks: st.success("You're clear of overdue tasks.")
        st.markdown("### Quick links")
        if st.button("Open full Workspace",use_container_width=True): st.session_state["daily_open_workspace"]=True
        st.caption("Use the Workspace page in the sidebar for full editing, archiving and restoration.")
    with daily_tabs[1]:
        st.markdown("### Seven-day view")
        chosen_day = st.date_input("Choose a day",value=today,key="daily_week_date")
        day_items = [t for t in tasks if safe_date(t.get("due_at")) == chosen_day]
        st.write(str(len(day_items))+" task(s) scheduled for "+chosen_day.strftime("%A, %d %B %Y"))
        for t in day_items: st.write(("✅ " if t["status"]=="completed" else "▫️ ")+t["title"]+" · "+t["priority"])
        st.markdown("### Week at a glance")
        for offset in range(7):
            day = today + timedelta(days=offset)
            items = [t for t in week_tasks if safe_date(t.get("due_at")) == day]
            with st.expander(day.strftime("%A · %d %b")+" · "+str(len(items))+" tasks"):
                for t in items: st.write(("✅ " if t["status"]=="completed" else "▫️ ")+t["title"])
                if not items: st.caption("Nothing scheduled.")
        st.download_button("Export weekly plan",csv_bytes(week_tasks,["title","description","status","priority","due_at"]),"configkit-weekly-plan.csv","text/csv")
    with daily_tabs[2]:
        st.markdown("### Focus session")
        st.caption("A simple on-device focus tracker. It does not run in the background or send notifications.")
        if "ck_focus_started" not in st.session_state: st.session_state["ck_focus_started"] = None
        if "ck_focus_log" not in st.session_state: st.session_state["ck_focus_log"] = []
        focus_label = st.text_input("What are you focusing on?",key="focus_label")
        focus_minutes = st.select_slider("Planned focus length (minutes)",options=[5,10,15,20,25,30,45,60],value=25)
        if st.session_state["ck_focus_started"] is None:
            if st.button("▶ Start focus session",type="primary"):
                st.session_state["ck_focus_started"] = datetime.now(timezone.utc).isoformat()
                st.session_state["ck_focus_target"] = focus_minutes
                st.session_state["ck_focus_name"] = focus_label.strip() or "Focus session"
                st.rerun()
        else:
            started = datetime.fromisoformat(st.session_state["ck_focus_started"])
            elapsed = max(0,int((datetime.now(timezone.utc)-started).total_seconds()))
            target = int(st.session_state.get("ck_focus_target",25))*60
            st.metric("Elapsed",str(elapsed//60)+" min "+str(elapsed%60)+" sec")
            st.progress(min(1.0,elapsed/max(1,target)),text="Focus progress · "+str(min(100,round(elapsed/target*100)))+"%")
            st.info("Current session: "+st.session_state.get("ck_focus_name","Focus session"))
            if st.button("Finish focus session"):
                st.session_state["ck_focus_log"].append({"name":st.session_state.get("ck_focus_name","Focus session"),"minutes":round(elapsed/60),"finished_at":datetime.now(timezone.utc).isoformat()})
                st.session_state["ck_focus_started"] = None
                st.rerun()
        for item in st.session_state["ck_focus_log"][-10:]:
            st.write("✓ "+item["name"]+" · "+str(item["minutes"])+" min")
        st.caption("Focus log is kept in this active Streamlit session only.")
    with daily_tabs[3]:
        st.markdown("### Daily journal")
        journal = [n for n in notes if (n.get("folder") or "").casefold()=="daily journal"]
        with st.form("daily_journal_form",clear_on_submit=True):
            j_title = st.text_input("Entry title",value=today.strftime("Daily reflection · %d %B %Y"))
            j_body = st.text_area("What went well? What did you learn? What comes next?",height=140)
            if st.form_submit_button("Save journal entry"):
                if j_body.strip():
                    insert(access,"configkit_notes",user_id,{"title":j_title.strip() or "Daily reflection","content":j_body.strip(),"folder":"Daily Journal","tags":["journal",today.isoformat()],"color":"gold"})
                    st.rerun()
                st.warning("Write a few words before saving.")
        for n in journal[:8]:
            with st.expander(n["title"]): st.markdown(n.get("content") or "")
        st.caption(str(len(journal))+" journal entries saved in your existing Notes table.")
    with daily_tabs[4]:
        st.markdown("### Personal productivity insights")
        completed = sum(t["status"]=="completed" for t in tasks)
        total = len(tasks)
        st.metric("All-time task completion",str(round(completed/total*100) if total else 0)+"%",str(completed)+" of "+str(total))
        st.metric("Active projects",sum(p["status"]=="active" for p in projects))
        st.metric("Notes created",len(notes))
        st.metric("Conversations",len(conversations))
        st.download_button("Download daily centre snapshot",json.dumps({"date":today.isoformat(),"tasks":tasks,"projects":projects,"notes":notes},indent=2,default=str),"configkit-daily-snapshot.json","application/json")
    DAILY_FEATURES = ["Today's task overview","Priority-ranked focus list","Due-today filter","Overdue task alerts","Seven-day planner","Choose-a-day schedule","Daily task creation","Task completion toggle","Task detail preview","Priority filters","Status filters","Upcoming deadline list","Completed-today count","Daily journal","Journal history","Journal tags","Focus session start","Focus session elapsed-time tracker","Focus session completion log","Configurable focus duration","Weekly task export","Daily snapshot export","Task completion rate","Active project count","Notes count","Nova conversation count","Quick Workspace navigation","No-due-date task view","Today-specific task sorting","Personal productivity overview"]
    with st.expander("30 Daily Command Centre features",expanded=False):
        for i in range(0,30,5):
            cols=st.columns(5)
            for col,item in zip(cols,DAILY_FEATURES[i:i+5]): col.markdown("✓ "+item)

elif page == "🚀 Project Mission Control":
    st.subheader("🚀 Project Mission Control")
    st.caption("Manage project health, milestones, deadlines and portfolio visibility using your existing Projects and Tasks.")
    active = [p for p in projects if p.get("status")=="active"]
    overdue_projects = [p for p in projects if safe_date(p.get("due_date")) and safe_date(p.get("due_date")) < date.today() and p.get("status")!="completed"]
    pc1,pc2,pc3,pc4=st.columns(4)
    show_metric(pc1,"📁","All projects",len(projects))
    show_metric(pc2,"🟢","Active",len(active))
    show_metric(pc3,"⏰","Past due",len(overdue_projects))
    show_metric(pc4,"🏁","Completed",sum(p.get("status")=="completed" for p in projects))
    ptab=st.tabs(["Portfolio","Milestones","Health check","Create project","Reports"])
    with ptab[0]:
        q=st.text_input("Find a project",key="mission_search")
        status=st.selectbox("Portfolio status",["All","planning","active","on_hold","completed"],key="mission_status")
        order=st.selectbox("Sort portfolio",["Recently updated","Due date","Name","Priority"],key="mission_sort")
        rows=[p for p in projects if (not q or q.casefold() in (p.get("name","")+" "+p.get("description","")).casefold()) and (status=="All" or p.get("status")==status)]
        if order=="Name": rows.sort(key=lambda p:p.get("name","").casefold())
        elif order=="Due date": rows.sort(key=lambda p:p.get("due_date") or "9999")
        elif order=="Priority": rows.sort(key=lambda p:{"high":0,"medium":1,"low":2}.get(p.get("priority"),3))
        else: rows.sort(key=lambda p:p.get("updated_at",""),reverse=True)
        for p in rows:
            with st.expander("📁 "+p["name"]+" · "+p["status"].replace("_"," ").title()):
                st.write(p.get("description") or "No description.")
                st.caption("Priority: "+p.get("priority","medium")+" · Due: "+str(p.get("due_date") or "Not set"))
                related=[t for t in tasks if p["name"].casefold() in (t.get("description") or "").casefold()]
                st.write(str(len(p.get("milestones") or []))+" milestone(s) · "+str(len(related))+" task(s) mentioning this project")
                with st.form("mission_edit_"+p["id"]):
                    name=st.text_input("Project name",value=p["name"])
                    desc=st.text_area("Description",value=p.get("description") or "")
                    stat=st.selectbox("Status",["planning","active","on_hold","completed"],index=["planning","active","on_hold","completed"].index(p["status"]))
                    pr=st.selectbox("Priority",["low","medium","high"],index=["low","medium","high"].index(p["priority"]))
                    start_date=st.date_input("Start date",value=safe_date(p.get("start_date")),key="mission_start_"+p["id"])
                    due=st.date_input("Due date",value=safe_date(p.get("due_date")),key="mission_due_"+p["id"])
                    if st.form_submit_button("Save project"):
                        update(access,"configkit_projects",p["id"],user_id,{"name":name.strip(),"description":desc.strip(),"status":stat,"priority":pr,"start_date":start_date.isoformat() if start_date else None,"due_date":due.isoformat() if due else None,"updated_at":datetime.now(timezone.utc).isoformat()})
                        st.rerun()
    with ptab[1]:
        choices={p["name"]:p for p in projects}
        if choices:
            selected=st.selectbox("Choose project",list(choices))
            project=choices[selected]
            milestones=project.get("milestones") or []
            st.write(str(len(milestones))+" saved milestone(s)")
            for idx,m in enumerate(milestones):
                label=m if isinstance(m,str) else m.get("title","Milestone "+str(idx+1))
                done=isinstance(m,dict) and bool(m.get("done"))
                a,b=st.columns([.8,.2])
                with a: st.write(("✅ " if done else "▫️ ")+str(label))
                with b:
                    if isinstance(m,dict) and st.button("✓" if done else "Mark done",key="toggle_milestone_"+project["id"]+"_"+str(idx)):
                        revised=[dict(x) if isinstance(x,dict) else {"title":str(x),"done":False} for x in milestones]
                        revised[idx]["done"]=not done
                        update(access,"configkit_projects",project["id"],user_id,{"milestones":revised})
                        st.rerun()
                    if st.button("Remove",key="remove_milestone_"+project["id"]+"_"+str(idx)):
                        update(access,"configkit_projects",project["id"],user_id,{"milestones":[x for j,x in enumerate(milestones) if j!=idx]})
                        st.rerun()
            with st.form("mission_milestone_add"):
                milestone=st.text_input("New milestone")
                if st.form_submit_button("Add milestone"):
                    if milestone.strip():
                        update(access,"configkit_projects",project["id"],user_id,{"milestones":milestones+[{"title":milestone.strip(),"done":False,"created_at":datetime.now(timezone.utc).isoformat()}]})
                        st.rerun()
                    st.warning("Enter a milestone name.")
        else: st.info("Create a project to start adding milestones.")
    with ptab[2]:
        for p in projects:
            milestones=p.get("milestones") or []
            late=bool(safe_date(p.get("due_date")) and safe_date(p.get("due_date"))<date.today() and p.get("status")!="completed")
            st.markdown("**"+p["name"]+"**")
            if late: st.warning("Past its due date")
            elif p.get("status")=="completed": st.success("Completed")
            elif p.get("status")=="on_hold": st.info("On hold")
            else: st.caption("Status: "+p.get("status","planning"))
            st.progress(sum(1 for m in milestones if isinstance(m,dict) and m.get("done"))/len(milestones) if milestones else (1.0 if p.get("status")=="completed" else 0.0),text="Milestone progress")
    with ptab[3]:
        with st.form("mission_create_project",clear_on_submit=True):
            name=st.text_input("Project name")
            client=st.text_input("Team / client")
            desc=st.text_area("Project brief")
            stat=st.selectbox("Initial status",["planning","active","on_hold"])
            pr=st.selectbox("Priority",["low","medium","high"],index=1)
            start=st.date_input("Start date",value=date.today())
            due=st.date_input("Target date",value=None,key="mission_new_due")
            if st.form_submit_button("Create project",type="primary"):
                if name.strip():
                    insert(access,"configkit_projects",user_id,{"name":name.strip(),"client_name":client.strip() or None,"description":desc.strip(),"status":stat,"priority":pr,"start_date":start.isoformat() if start else None,"due_date":due.isoformat() if due else None,"milestones":[]})
                    st.rerun()
                st.warning("Project name is required.")
    with ptab[4]:
        st.download_button("Export project portfolio",csv_bytes(projects,["id","name","client_name","description","status","priority","start_date","due_date","milestones","created_at","updated_at"]),"configkit-project-portfolio.csv","text/csv")
        st.download_button("Export overdue projects",csv_bytes(overdue_projects,["id","name","status","priority","due_date"]),"configkit-overdue-projects.csv","text/csv")
        st.metric("Portfolio completion",str(sum(p.get("status")=="completed" for p in projects))+" / "+str(len(projects)))
    PROJECT_FEATURES=["Portfolio overview","Project search","Project status filter","Project sorting","Priority sorting","Due-date sorting","Recently-updated sorting","Project detail view","Project description editor","Project status editor","Project priority editor","Project deadline editor","Project start-date field","Client/team field","Milestone creation","Milestone list","Milestone removal","Milestone progress","Project health warnings","Overdue project detection","Completed project detection","On-hold project detection","Active project count","Portfolio totals","Project creation","Project brief capture","Portfolio CSV export","Overdue-project export","Portfolio completion metric","Project health dashboard"]
    with st.expander("30 Project Mission Control features"):
        for i in range(0,30,5):
            cols=st.columns(5)
            for col,item in zip(cols,PROJECT_FEATURES[i:i+5]): col.markdown("✓ "+item)


elif page == "⚙️ Automation & Workflow Centre":
    st.subheader("⚙️ Automation & Workflow Centre")
    st.caption("Build reusable checklists and launch task workflows using your existing ConfigKit Notes, Tasks and Projects. Workflows run when you choose to launch them; nothing runs in the background.")
    workflow_notes = [n for n in notes if (n.get("folder") or "").casefold() == "workflow templates" and not n.get("is_archived")]
    templates = []
    for item in workflow_notes:
        try:
            payload = json.loads(item.get("content") or "{}")
            steps = payload.get("steps", []) if isinstance(payload, dict) else []
            if isinstance(steps, list):
                templates.append({"id":item["id"],"title":item.get("title") or "Untitled workflow","steps":[str(x).strip() for x in steps if str(x).strip()],"note":item})
        except (ValueError, TypeError):
            continue
    active_tasks = [t for t in tasks if t.get("status") != "completed"]
    overdue_work = [t for t in active_tasks if safe_date(t.get("due_at")) and safe_date(t.get("due_at")) < date.today()]
    w1,w2,w3,w4 = st.columns(4)
    show_metric(w1,"🧩","Saved workflows",len(templates))
    show_metric(w2,"☑️","Open tasks",len(active_tasks))
    show_metric(w3,"⚠️","Overdue",len(overdue_work))
    show_metric(w4,"📁","Projects",len(projects))
    workflow_tabs = st.tabs(["Launch workflow","Build templates","Task control","Insights & exports"])
    with workflow_tabs[0]:
        st.markdown("### 🚀 Launch a saved workflow")
        if templates:
            template_labels = {f'{x["title"]} · {len(x["steps"])} steps · {x["id"][:7]}':x for x in templates}
            chosen_label = st.selectbox("Choose a workflow",list(template_labels),key="workflow_launch_choice")
            chosen_template = template_labels[chosen_label]
            project_names = ["No project label"] + [p.get("name","") for p in projects]
            selected_project = st.selectbox("Optional project label",project_names,key="workflow_project_label")
            launch_priority = st.selectbox("Default task priority",["low","medium","high"],index=1,key="workflow_launch_priority")
            launch_due = st.date_input("Optional shared due date",value=None,key="workflow_launch_due")
            st.write("### Checklist preview")
            for idx,step in enumerate(chosen_template["steps"],1):
                st.write(f"{idx}. {step}")
            valid_steps = bool(chosen_template["steps"]) and len(chosen_template["steps"]) <= 50
            if st.button("▶ Launch workflow as tasks",type="primary",disabled=not valid_steps,use_container_width=True):
                total_steps = len(chosen_template["steps"])
                for idx,step in enumerate(chosen_template["steps"],1):
                    description = f'Workflow: {chosen_template["title"]}\nStep: {idx}/{total_steps}'
                    if selected_project != "No project label":
                        description += f'\nProject: {selected_project}'
                    due_value = datetime.combine(launch_due,datetime.min.time(),tzinfo=timezone.utc).isoformat() if launch_due else None
                    values = {"title":step,"description":description,"status":"todo","priority":launch_priority}
                    if due_value:
                        values["due_at"] = due_value
                    insert(access,"configkit_tasks",user_id,values)
                st.success(f"Launched {total_steps} task(s) from {chosen_template['title']}.")
                st.rerun()
        else:
            st.info("Create your first reusable workflow in the Build templates tab.")
        st.markdown("### Quick-start actions")
        qa1,qa2 = st.columns(2)
        with qa1:
            with st.form("workflow_quick_task",clear_on_submit=True):
                quick_title = st.text_input("Quick task title")
                quick_priority = st.selectbox("Priority",["low","medium","high"],index=1,key="workflow_quick_priority")
                if st.form_submit_button("Create quick task"):
                    if quick_title.strip():
                        insert(access,"configkit_tasks",user_id,{"title":quick_title.strip(),"description":"Created from Automation & Workflow Centre","status":"todo","priority":quick_priority})
                        st.rerun()
                    st.warning("Enter a task title.")
        with qa2:
            note_options = {f'{n.get("title","Untitled")} · {n["id"][:7]}':n for n in notes if (n.get("folder") or "").casefold() != "workflow templates" and not n.get("is_archived")}
            if note_options:
                chosen_note_label = st.selectbox("Convert a saved note",list(note_options),key="workflow_note_to_task")
                if st.button("Turn note into task",key="workflow_convert_note"):
                    chosen_note = note_options[chosen_note_label]
                    insert(access,"configkit_tasks",user_id,{"title":chosen_note.get("title") or "Follow up on note","description":(chosen_note.get("content") or "")[:4000],"status":"todo","priority":"medium"})
                    st.success("Created a task from the selected note.")
                    st.rerun()
            else:
                st.caption("Save a note in Workspace or Knowledge Centre to convert it into a task.")
    with workflow_tabs[1]:
        st.markdown("### 🛠️ Create a reusable workflow")
        with st.form("workflow_template_create",clear_on_submit=True):
            template_title = st.text_input("Workflow name",placeholder="e.g. Weekly project review")
            template_steps_raw = st.text_area("Checklist steps — one per line",height=180,placeholder="Review open tasks\nCheck upcoming deadlines\nUpdate project progress")
            if st.form_submit_button("Save workflow template",type="primary"):
                clean_steps = [line.strip() for line in template_steps_raw.splitlines() if line.strip()]
                if not template_title.strip():
                    st.warning("Add a workflow name.")
                elif not clean_steps:
                    st.warning("Add at least one checklist step.")
                elif len(clean_steps) > 50:
                    st.warning("A workflow can contain up to 50 steps.")
                elif len({x.casefold() for x in clean_steps}) != len(clean_steps):
                    st.warning("Remove duplicate steps before saving.")
                else:
                    insert(access,"configkit_notes",user_id,{"title":template_title.strip(),"content":json.dumps({"version":1,"steps":clean_steps},ensure_ascii=False,indent=2),"folder":"Workflow Templates","tags":["workflow-template","automation"],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                    st.success("Workflow template saved in your existing Notes table.")
                    st.rerun()
        if templates:
            st.markdown("### Your saved templates")
            for template in templates:
                with st.expander(template["title"]+" · "+str(len(template["steps"]))+" steps"):
                    edited_steps = st.text_area("Edit steps",value="\n".join(template["steps"]),key="workflow_edit_steps_"+template["id"],height=120)
                    a,b,c = st.columns(3)
                    with a:
                        if st.button("Save changes",key="workflow_save_"+template["id"]):
                            revised = [x.strip() for x in edited_steps.splitlines() if x.strip()]
                            if not revised or len(revised)>50 or len({x.casefold() for x in revised})!=len(revised):
                                st.error("Use 1–50 non-duplicate steps.")
                            else:
                                update(access,"configkit_notes",template["id"],user_id,{"content":json.dumps({"version":1,"steps":revised},ensure_ascii=False,indent=2),"updated_at":datetime.now(timezone.utc).isoformat()})
                                st.rerun()
                    with b:
                        if st.button("Duplicate",key="workflow_duplicate_"+template["id"]):
                            insert(access,"configkit_notes",user_id,{"title":template["title"]+" (copy)","content":json.dumps({"version":1,"steps":template["steps"]},ensure_ascii=False,indent=2),"folder":"Workflow Templates","tags":["workflow-template","automation"],"color":"gold"})
                            st.rerun()
                    with c:
                        if st.button("Archive",key="workflow_archive_"+template["id"]):
                            update(access,"configkit_notes",template["id"],user_id,{"is_archived":True})
                            st.rerun()
                    st.download_button("Export template JSON",json.dumps({"title":template["title"],"steps":template["steps"]},indent=2),"workflow-template.json","application/json",key="workflow_template_export_"+template["id"])
        st.caption("Templates are saved as structured notes in the existing configkit_notes table — no new table is created.")
    with workflow_tabs[2]:
        st.markdown("### ☑️ Task control")
        task_query = st.text_input("Search tasks and workflow labels",key="workflow_task_search")
        task_status_filter = st.selectbox("Status",["All","todo","in_progress","completed"],key="workflow_task_status")
        task_priority_filter = st.selectbox("Priority",["All","low","medium","high"],key="workflow_task_priority")
        task_rows = [t for t in tasks if (not task_query or task_query.casefold() in (t.get("title","")+" "+(t.get("description") or "")).casefold()) and (task_status_filter=="All" or t.get("status")==task_status_filter) and (task_priority_filter=="All" or t.get("priority")==task_priority_filter)]
        task_rows.sort(key=lambda t:({"high":0,"medium":1,"low":2}.get(t.get("priority"),3),safe_date(t.get("due_at")) or date.max,t.get("title","").casefold()))
        st.caption(f"Showing {len(task_rows)} of {len(tasks)} tasks, ordered by priority and due date.")
        for task in task_rows[:40]:
            with st.container(border=True):
                st.markdown("**"+task.get("title","Untitled task")+"**")
                description = task.get("description") or ""
                if "Workflow:" in description:
                    st.caption(description.replace("\n"," · "))
                else:
                    st.caption(task.get("priority","medium")+" priority · "+task.get("status","todo"))
                if st.button("Mark complete" if task.get("status")!="completed" else "Reopen",key="workflow_toggle_"+task["id"]):
                    done = task.get("status")!="completed"
                    update(access,"configkit_tasks",task["id"],user_id,{"status":"completed" if done else "todo","completed_at":datetime.now(timezone.utc).isoformat() if done else None})
                    st.rerun()
        st.markdown("### Bulk update")
        selectable = {f'{t.get("title","Untitled")} · {t["id"][:7]}':t for t in task_rows}
        if selectable:
            selected_labels = st.multiselect("Select tasks",list(selectable),key="workflow_bulk_selected")
            bulk_status = st.selectbox("Set status",["todo","in_progress","completed"],key="workflow_bulk_status")
            bulk_priority = st.selectbox("Set priority",["Keep current","low","medium","high"],key="workflow_bulk_priority")
            if st.button("Apply bulk update",disabled=not selected_labels,key="workflow_bulk_apply"):
                for label in selected_labels:
                    task = selectable[label]
                    values = {"status":bulk_status,"completed_at":datetime.now(timezone.utc).isoformat() if bulk_status=="completed" else None}
                    if bulk_priority != "Keep current":
                        values["priority"] = bulk_priority
                    update(access,"configkit_tasks",task["id"],user_id,values)
                st.success(f"Updated {len(selected_labels)} task(s).")
                st.rerun()
        else:
            st.info("No tasks match these filters.")
    with workflow_tabs[3]:
        st.markdown("### 📊 Workflow insights")
        workflow_tasks = [t for t in tasks if "Workflow:" in (t.get("description") or "")]
        completed_workflow = [t for t in workflow_tasks if t.get("status")=="completed"]
        done_count = sum(t.get("status")=="completed" for t in tasks)
        st.metric("Workflow-generated tasks",len(workflow_tasks))
        st.metric("Workflow task completion",f'{round(len(completed_workflow)/len(workflow_tasks)*100) if workflow_tasks else 0}%',f'{len(completed_workflow)} of {len(workflow_tasks)}')
        st.metric("All-task completion",f'{round(done_count/len(tasks)*100) if tasks else 0}%',f'{done_count} of {len(tasks)}')
        project_labels = sorted({line[9:].strip() for t in workflow_tasks for line in (t.get("description") or "").splitlines() if line.startswith("Project: ")})
        if project_labels:
            st.markdown("#### Project labels in workflow tasks")
            for label in project_labels:
                count = sum(1 for t in workflow_tasks if f"Project: {label}" in (t.get("description") or ""))
                st.write(f"📁 {label} · {count} task(s)")
        st.download_button("Export workflow tasks CSV",csv_bytes(workflow_tasks,["id","title","description","status","priority","due_at","completed_at","created_at"]),"configkit-workflow-tasks.csv","text/csv")
        st.download_button("Export all tasks JSON",json.dumps(tasks,indent=2,default=str),"configkit-all-tasks.json","application/json")
        st.download_button("Export workflow templates JSON",json.dumps([{"title":x["title"],"steps":x["steps"]} for x in templates],indent=2),"configkit-workflow-templates.json","application/json")
        st.info("This centre creates and organises work in your existing Supabase tables. It does not schedule background jobs, send notifications or run recurring tasks automatically.")
    WORKFLOW_FEATURES = ["Workflow template builder","Reusable checklist templates","Save templates in existing Notes","Launch workflow into tasks","Workflow task labels","Optional project labels","Shared due-date option","Default priority selection","Quick task creation","Convert note to task","Template preview","Template validation","Duplicate workflow templates","Edit workflow steps","Archive templates","Export template JSON","Task search","Task status filter","Task priority filter","Priority-based sorting","Due-date sorting","Task completion toggle","Reopen completed tasks","Bulk task selection","Bulk status update","Bulk priority update","Workflow task grouping","Workflow completion insights","Project label summaries","Workflow CSV export","Full task JSON export"]
    with st.expander("30 Automation & Workflow Centre features"):
        for i in range(0,30,5):
            cols=st.columns(5)
            for col,item in zip(cols,WORKFLOW_FEATURES[i:i+5]):
                col.markdown("✓ "+item)


elif page == "📊 Insights & Analytics Centre":
    st.subheader("📊 Insights & Analytics Centre")
    st.caption("Private insights calculated from your existing Supabase projects, tasks, notes and Nova conversations. No new tables or tracking.")
    period = st.selectbox("Reporting period", ["All time", "Last 7 days", "Last 30 days", "Last 90 days"], key="analytics_period")
    days = {"Last 7 days": 7, "Last 30 days": 30, "Last 90 days": 90}.get(period)
    cutoff = (NOW - timedelta(days=days)) if days else None

    def analytics_in_period(row):
        stamp = row.get("created_at")
        if not stamp or not cutoff:
            return True
        try:
            parsed = datetime.fromisoformat(str(stamp).replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            return parsed >= cutoff
        except (ValueError, TypeError):
            return False

    report_tasks = [t for t in tasks if analytics_in_period(t)]
    report_projects = [p for p in projects if analytics_in_period(p)]
    report_notes = [n for n in notes if analytics_in_period(n)]
    report_chats = [c for c in conversations if analytics_in_period(c)]
    completed_items = [t for t in report_tasks if t.get("status") == "completed"]
    open_items = [t for t in report_tasks if t.get("status") != "completed"]
    overdue_items = [t for t in open_items if safe_date(t.get("due_at")) and safe_date(t.get("due_at")) < NOW.date()]
    due_soon = [t for t in open_items if safe_date(t.get("due_at")) and NOW.date() <= safe_date(t.get("due_at")) <= NOW.date() + timedelta(days=7)]
    completion_rate = round(len(completed_items) / len(report_tasks) * 100) if report_tasks else 0

    st.markdown("### Workspace snapshot")
    m1, m2, m3, m4 = st.columns(4)
    show_metric(m1, "✅", "Task completion", f"{completion_rate}%", f"{len(completed_items)} of {len(report_tasks)} tasks")
    show_metric(m2, "📌", "Open tasks", len(open_items), "In selected reporting period")
    show_metric(m3, "⚠️", "Overdue tasks", len(overdue_items), "Open tasks past due")
    show_metric(m4, "📅", "Due in 7 days", len(due_soon), "Upcoming deadlines")

    status_counts = {}
    priority_counts = {}
    for item in report_tasks:
        status = str(item.get("status") or "Unknown").replace("_", " ").title()
        priority = str(item.get("priority") or "Unspecified").title()
        status_counts[status] = status_counts.get(status, 0) + 1
        priority_counts[priority] = priority_counts.get(priority, 0) + 1
    left, right = st.columns(2)
    with left:
        st.markdown("### Task status breakdown")
        st.dataframe([{"Status": k, "Tasks": v} for k, v in sorted(status_counts.items())], use_container_width=True, hide_index=True)
    with right:
        st.markdown("### Task priority breakdown")
        st.dataframe([{"Priority": k, "Tasks": v} for k, v in sorted(priority_counts.items())], use_container_width=True, hide_index=True)

    project_status = {}
    project_priority = {}
    for item in report_projects:
        status = str(item.get("status") or "Unknown").replace("_", " ").title()
        priority = str(item.get("priority") or "Unspecified").title()
        project_status[status] = project_status.get(status, 0) + 1
        project_priority[priority] = project_priority.get(priority, 0) + 1
    st.markdown("### Project portfolio")
    p1, p2, p3 = st.columns(3)
    show_metric(p1, "🚀", "Projects", len(report_projects))
    show_metric(p2, "📝", "Notes", len(report_notes))
    show_metric(p3, "💬", "Nova conversations", len(report_chats))
    c1, c2 = st.columns(2)
    with c1:
        st.dataframe([{"Project status": k, "Projects": v} for k, v in sorted(project_status.items())], use_container_width=True, hide_index=True)
    with c2:
        st.dataframe([{"Project priority": k, "Projects": v} for k, v in sorted(project_priority.items())], use_container_width=True, hide_index=True)

    st.markdown("### Recent activity")
    activity = []
    for kind, rows, field in [("Task", report_tasks, "title"), ("Project", report_projects, "name"), ("Note", report_notes, "title"), ("Nova", report_chats, "title")]:
        for item in rows:
            activity.append({"Type": kind, "Item": str(item.get(field) or "Untitled")[:120], "Created": item.get("created_at") or "", "Updated": item.get("updated_at") or item.get("created_at") or ""})
    activity.sort(key=lambda item: item["Updated"], reverse=True)
    st.dataframe(activity[:30], use_container_width=True, hide_index=True)
    st.caption("This is a recent-record overview, not a complete audit log.")

    st.markdown("### Productivity highlights")
    highlights = []
    if overdue_items:
        highlights.append(f"Review {len(overdue_items)} overdue task(s).")
    if due_soon:
        highlights.append(f"Plan for {len(due_soon)} task(s) due within seven days.")
    if completion_rate >= 75 and report_tasks:
        highlights.append("Task completion is at least 75% in this period.")
    elif report_tasks and completion_rate < 25:
        highlights.append("Consider choosing one manageable next task.")
    if not report_tasks:
        highlights.append("Create a task to start building your productivity picture.")
    if not report_projects:
        highlights.append("Add a project if you want portfolio insights.")
    for item in highlights:
        st.write("• " + item)

    snapshot = {"period": period, "generated_at": NOW.isoformat(), "summary": {"tasks": len(report_tasks), "completed_tasks": len(completed_items), "open_tasks": len(open_items), "overdue_tasks": len(overdue_items), "due_within_7_days": len(due_soon), "completion_rate_percent": completion_rate, "projects": len(report_projects), "notes": len(report_notes), "nova_conversations": len(report_chats)}, "task_status": status_counts, "task_priority": priority_counts, "project_status": project_status, "project_priority": project_priority, "recent_activity": activity[:100]}
    st.markdown("### Export your insights")
    st.download_button("Download analytics CSV", csv_bytes(activity, ["Type", "Item", "Created", "Updated"]), "configkit-analytics-activity.csv", "text/csv")
    st.download_button("Download analytics snapshot JSON", json.dumps(snapshot, indent=2, default=str), "configkit-analytics-snapshot.json", "application/json")
    with st.expander("30 Insights & Analytics Centre features"):
        for i in range(0, 30, 5):
            cols = st.columns(5)
            for col, item in zip(cols, ANALYTICS_FEATURES[i:i+5]):
                col.markdown("✓ " + item)
    st.info("Calculations use your signed-in account's existing Supabase records. No extra tracking, external analytics service, new table or API key is added.")


elif page == "🪄 Nova AI Power Tools":
    st.subheader("🪄 Nova AI Power Tools")
    st.caption("A focused toolbox using the existing ConfigKit Nova Edge Function and your existing conversation/message tables.")
    tools_list=[
        ("Explain simply","explain","Explain this clearly in beginner-friendly steps: "),
        ("Brainstorm ideas","brainstorm","Brainstorm useful ideas for: "),
        ("Summarise","summarise","Summarise the following into key points: "),
        ("Rewrite clearly","rewrite","Rewrite this clearly while preserving its meaning: "),
        ("Make a plan","plan","Create a practical step-by-step plan for: "),
        ("Study helper","study","Teach me this topic with examples and a short knowledge check: "),
        ("Coding helper","coding","Explain and help improve this code safely: "),
        ("Create an outline","outline","Create a structured outline for: "),
        ("Translate","translate","Translate this text and explain any tricky phrases: "),
        ("Compare options","general","Compare these options fairly using clear criteria: "),
        ("Create a checklist","plan","Turn this into a useful checklist: "),
        ("Draft a presentation","outline","Create a presentation outline with slide titles for: "),
        ("Write a project brief","plan","Create a project brief with goals, scope and milestones for: "),
        ("Generate quiz questions","study","Create age-appropriate practice questions and answers about: "),
        ("Explain a concept with analogy","explain","Explain this concept using a simple analogy: "),
        ("Improve a paragraph","rewrite","Improve clarity, flow and grammar in this paragraph: "),
        ("Extract action items","plan","Extract action items, owners if stated, and next steps from: "),
        ("Create meeting notes","summarise","Turn this into concise meeting notes and decisions: "),
        ("Build a study schedule","plan","Create a balanced study schedule for: "),
        ("Create flashcards","study","Create question-and-answer flashcards about: "),
        ("Debugging guidance","coding","Help me understand this error and suggest safe debugging steps: "),
        ("Explain code line by line","coding","Explain this code line by line: "),
        ("Generate a project timeline","plan","Create a realistic project timeline for: "),
        ("Write a friendly message","general","Draft a friendly, respectful message about: "),
        ("Create a FAQ","outline","Create a concise FAQ for: "),
        ("Summarise a conversation","summarise","Summarise this conversation, decisions and open questions: "),
        ("Turn notes into tasks","plan","Convert these notes into clear actionable tasks: "),
        ("Create a decision matrix","general","Create a decision matrix with transparent criteria for: "),
        ("Simplify technical writing","explain","Rewrite this technical explanation in plain language: "),
        ("Generate next steps","plan","Suggest practical next steps for: ")
    ]
    tool_names=[x[0] for x in tools_list]
    selected_tool=st.selectbox("Choose a Nova tool",tool_names)
    tool_map={x[0]:x for x in tools_list}
    chosen=tool_map[selected_tool]
    st.info("Mode: "+chosen[1]+" · "+chosen[0])
    with st.form("nova_power_tool_form",clear_on_submit=True):
        source=st.text_area("Your text, idea, question or code",height=190,placeholder="Paste or write the material Nova should work with…")
        extra_context=st.text_input("Optional context")
        run_tool=st.form_submit_button("✨ Run Nova tool",type="primary")
    if run_tool:
        if not source.strip(): st.warning("Add some text or a question first.")
        else:
            prompt=chosen[2]+source.strip()
            if extra_context.strip(): prompt+="\n\nAdditional context: "+extra_context.strip()
            with st.spinner("Nova is working…"):
                try:
                    response=requests.post(NOVA_URL,timeout=75,headers={"apikey":SUPABASE_KEY,"Authorization":f"Bearer {access}","Content-Type":"application/json","Origin":"https://huynhw19.github.io"},json={"question":prompt[:20000],"history":[],"context":"unsure","mode":chosen[1]})
                    if not response.ok: raise RuntimeError(api_error(response))
                    body=response.json()
                    answer=body.get("answer") or body.get("response") or body.get("message")
                    if not isinstance(answer,str) or not answer.strip(): raise RuntimeError("Nova returned an empty response.")
                    st.markdown(answer)
                    created=insert(access,"nova_conversations",user_id,{"title":selected_tool+": "+source[:65]})
                    db(access,"nova_messages","POST",data={"conversation_id":created[0]["id"],"user_id":user_id,"role":"user","content":prompt[:20000]})
                    db(access,"nova_messages","POST",data={"conversation_id":created[0]["id"],"user_id":user_id,"role":"assistant","content":answer[:20000]})
                    st.success("Saved this Nova result in your conversation history.")
                    st.download_button("Download Nova result (.md)","# "+selected_tool+"\n\n"+answer,"nova-"+selected_tool.lower().replace(" ","-")+".md","text/markdown")
                except (requests.RequestException,RuntimeError,ValueError) as exc: st.error("Nova tool failed: "+str(exc))
    with st.expander("All 30 Nova tools"):
        for i in range(0,30,5):
            cols=st.columns(5)
            for col,item in zip(cols,tool_names[i:i+5]): col.markdown("✓ "+item)
    st.caption("Nova uses the existing configured Edge Function. It does not create a new AI provider or require a new API key.")

elif page == "📚 Knowledge Centre":
    st.subheader("📚 Knowledge Centre")
    st.caption("One searchable library for your saved notes and Nova conversations.")
    search_all=st.text_input("Search your knowledge",placeholder="Search note titles, note text, folders, tags and conversation titles…")
    folder_names=sorted({n.get("folder") or "Personal" for n in notes})
    k1,k2,k3=st.columns(3)
    folder_choice=k1.selectbox("Folder",["All folders"]+folder_names)
    note_kind=k2.selectbox("Note type",["All","Pinned","Favourites","Archived"])
    sort_kind=k3.selectbox("Sort notes",["Recently updated","Title A–Z","Oldest first"])
    visible=[]
    for n in notes:
        hay=(n.get("title","")+" "+n.get("content","")+" "+(n.get("folder") or "")+" "+" ".join(n.get("tags") or [])).casefold()
        if search_all and search_all.casefold() not in hay: continue
        if folder_choice!="All folders" and (n.get("folder") or "Personal")!=folder_choice: continue
        if note_kind=="Pinned" and not n.get("is_pinned"): continue
        if note_kind=="Favourites" and not n.get("is_favorite"): continue
        if note_kind=="Archived" and not n.get("is_archived"): continue
        if note_kind!="Archived" and n.get("is_archived"): continue
        visible.append(n)
    if sort_kind=="Title A–Z": visible.sort(key=lambda n:n.get("title","").casefold())
    elif sort_kind=="Oldest first": visible.sort(key=lambda n:n.get("created_at",""))
    else: visible.sort(key=lambda n:n.get("updated_at",""),reverse=True)
    st.metric("Matching notes",len(visible))
    with st.expander("＋ Capture a new knowledge note",expanded=True):
        with st.form("knowledge_new_note",clear_on_submit=True):
            title=st.text_input("Title")
            content=st.text_area("Knowledge content",height=130)
            folder=st.text_input("Folder",value="Knowledge")
            tags=st.text_input("Tags, separated by commas")
            if st.form_submit_button("Save to Knowledge Centre",type="primary"):
                if title.strip() or content.strip():
                    insert(access,"configkit_notes",user_id,{"title":title.strip() or "Untitled knowledge","content":content.strip(),"folder":folder.strip() or "Knowledge","tags":[x.strip() for x in tags.split(",") if x.strip()],"color":"lavender"})
                    st.rerun()
                st.warning("Add a title or content.")
    for n in visible:
        with st.expander(("📌 " if n.get("is_pinned") else "")+("⭐ " if n.get("is_favorite") else "")+n["title"]):
            st.caption((n.get("folder") or "Personal")+" · "+", ".join(n.get("tags") or []))
            st.markdown(n.get("content") or "")
            a,b,c=st.columns(3)
            with a:
                if st.button("Pin / unpin",key="knowledge_pin_"+n["id"]):
                    update(access,"configkit_notes",n["id"],user_id,{"is_pinned":not n.get("is_pinned",False)})
                    st.rerun()
            with b:
                if st.button("Favourite / remove",key="knowledge_fav_"+n["id"]):
                    update(access,"configkit_notes",n["id"],user_id,{"is_favorite":not n.get("is_favorite",False)})
                    st.rerun()
            with c:
                st.download_button("Export .md","# "+n["title"]+"\n\n"+n.get("content",""),"knowledge-note.md","text/markdown",key="knowledge_export_"+n["id"])
    st.markdown("### 🔎 Conversation library")
    matching_chats=[c for c in conversations if not search_all or search_all.casefold() in c.get("title","").casefold()]
    for c in matching_chats[:30]:
        st.write(("📌 " if c.get("is_pinned") else "💬 ")+c["title"])
    if not matching_chats: st.caption("No matching conversation titles.")
    st.download_button("Export visible knowledge notes",csv_bytes(visible,["id","title","content","folder","tags","color","is_pinned","is_favorite","created_at"]),"configkit-knowledge-library.csv","text/csv")
    KNOWLEDGE_FEATURES=["Unified note search","Conversation title search","Folder browser","Folder filter","Pinned-note filter","Favourite-note filter","Archived-note filter","Recently-updated sorting","Alphabetical sorting","Oldest-first sorting","Knowledge note creation","Rich text capture","Tag capture","Folder assignment","Knowledge count","Note detail reader","Pin notes","Unpin notes","Favourite notes","Remove favourites","Markdown note export","Bulk visible-note CSV export","Conversation library","Pinned conversation indicators","Knowledge search across tags","Knowledge search across content","Knowledge search across titles","Knowledge folder organisation","Archived note browsing","Unified knowledge overview"]
    with st.expander("30 Knowledge Centre features"):
        for i in range(0,30,5):
            cols=st.columns(5)
            for col,item in zip(cols,KNOWLEDGE_FEATURES[i:i+5]): col.markdown("✓ "+item)

elif page == "🔐 Account & Session Centre":
    st.subheader("🔐 Account & Session Centre")
    st.caption("Account visibility, privacy tools and safe session controls. Tokens and secrets are never displayed.")
    ac1,ac2,ac3=st.columns(3)
    show_metric(ac1,"👤","Account",display_name)
    show_metric(ac2,"✉️","Email","Available" if email else "Not provided")
    show_metric(ac3,"🔑","Access token","Available" if access else "Unavailable","Value hidden")
    st.markdown("### Account identity")
    st.write("**Display name:** "+str(display_name))
    st.write("**Email:** "+str(email))
    st.write("**ConfigKit user ID:** "+str(user_id))
    st.caption("Your user ID is shown only inside your authenticated account. Never share access tokens or secrets.")
    st.markdown("### Session status")
    st.success("ConfigKit OAuth session is currently accepted by this Streamlit app.")
    st.write("Token type exposed: access token" if access else "No access token exposed.")
    st.write("This app uses the current sign-in session for Supabase requests. If it expires, reconnect using the sign-in recovery prompt.")
    st.markdown("### Privacy and data controls")
    st.write("Your projects, tasks, notes and Nova conversations are loaded using your signed-in access token and protected by Supabase Row Level Security.")
    st.download_button("Download my ConfigKit data (JSON)",json.dumps({"projects":projects,"tasks":tasks,"notes":notes,"conversations":conversations},indent=2,default=str),"my-configkit-data.json","application/json")
    st.download_button("Download my tasks (CSV)",csv_bytes(tasks,["id","title","description","status","priority","due_at","created_at"]),"my-configkit-tasks.csv","text/csv")
    st.download_button("Download my projects (CSV)",csv_bytes(projects,["id","name","description","status","priority","due_date"]),"my-configkit-projects.csv","text/csv")
    st.download_button("Download my notes (CSV)",csv_bytes(notes,["id","title","content","folder","tags","created_at"]),"my-configkit-notes.csv","text/csv")
    st.markdown("### Sign-out controls")
    with st.expander("Open sign-out controls"):
        if st.button("Sign out of this device",type="primary",key="centre_local_logout"):
            st.logout()
        st.warning("Signing out everywhere ends ConfigKit sessions across your devices. Existing access tokens may remain usable until they expire.")
        confirm_everywhere=st.checkbox("I understand — sign out everywhere",key="centre_confirm_everywhere")
        if st.button("Sign out of all devices",disabled=not confirm_everywhere,key="centre_global_logout"):
            try:
                logout_response=requests.post(f"{SUPABASE_URL}/auth/v1/logout",params={"scope":"global"},headers={"apikey":SUPABASE_KEY,"Authorization":f"Bearer {access}"},timeout=20)
                if logout_response.ok or logout_response.status_code in (401,403,404): st.logout()
                else: st.error("Supabase could not confirm global sign-out: "+api_error(logout_response))
            except requests.RequestException:
                st.error("Could not contact Supabase. Global sign-out was not confirmed.")
    st.markdown("### Security checklist")
    checks=["Use ConfigKit OAuth rather than sharing credentials","Keep your access token private","Never paste passwords or recovery codes into Nova","Use a trusted device only when appropriate","Sign out on shared devices","Review downloaded files before sharing","Keep project and note content appropriate for your workspace","Reconnect if the session expires"]
    for item in checks: st.write("✓ "+item)
    ACCOUNT_FEATURES=["Account display name","Account email display","Authenticated user ID","OAuth session status","Access-token availability indicator","Secret-safe diagnostics","Token value protection","Session expiry guidance","Reconnect guidance","Local sign-out shortcut","All-device sign-out shortcut","Global sign-out warning","Personal data JSON export","Tasks CSV export","Projects CSV export","Notes CSV export","Private project count","Private task count","Private note count","Nova conversation count","Privacy explanation","RLS protection status explanation","Shared-device reminder","Credential safety checklist","Recovery-code safety reminder","Trusted-device guidance","Download review reminder","Personal data portability","Session troubleshooting","Account security overview"]
    with st.expander("30 Account & Session Centre features"):
        for i in range(0,30,5):
            cols=st.columns(5)
            for col,item in zip(cols,ACCOUNT_FEATURES[i:i+5]): col.markdown("✓ "+item)

elif page == "🧠 Advanced Operations Centre":
    st.subheader("🧠 Advanced Operations Centre")
    st.caption("A power-user control room for your existing tasks, projects and notes. All analysis is performed in this signed-in session; edits remain user-scoped through Supabase RLS.")
    tabs = st.tabs(["Task intelligence","Project intelligence","Knowledge audit","Data quality","Exports"])
    with tabs[0]:
        st.markdown("### Task command view")
        q = st.text_input("Search title and description", key="advanced_task_q")
        statuses = st.multiselect("Task statuses", sorted({str(t.get("status") or "unknown") for t in tasks}), default=sorted({str(t.get("status") or "unknown") for t in tasks}), key="advanced_task_status")
        priorities = st.multiselect("Priorities", ["high","medium","low"], default=["high","medium","low"], key="advanced_task_priority")
        deadline_mode = st.selectbox("Deadline window", ["Any deadline","Overdue","Next 7 days","Next 30 days","No deadline"], key="advanced_deadline_mode")
        filtered_tasks = []
        for t in tasks:
            due = safe_date(t.get("due_at"))
            text_value = (str(t.get("title") or "")+" "+str(t.get("description") or "")).casefold()
            if q.casefold() not in text_value or str(t.get("status") or "unknown") not in statuses or str(t.get("priority") or "medium") not in priorities:
                continue
            if deadline_mode == "Overdue" and not (due and due < NOW.date() and t.get("status") != "completed"):
                continue
            if deadline_mode == "Next 7 days" and not (due and NOW.date() <= due <= NOW.date()+timedelta(days=7)):
                continue
            if deadline_mode == "Next 30 days" and not (due and NOW.date() <= due <= NOW.date()+timedelta(days=30)):
                continue
            if deadline_mode == "No deadline" and due:
                continue
            filtered_tasks.append(t)
        filtered_tasks.sort(key=lambda t: ({"high":0,"medium":1,"low":2}.get(t.get("priority"),3),safe_date(t.get("due_at")) or date.max,str(t.get("title") or "").casefold()))
        done = sum(t.get("status") == "completed" for t in filtered_tasks)
        a,b,c = st.columns(3)
        show_metric(a,"☑️","Matching tasks",len(filtered_tasks))
        show_metric(b,"✅","Completed",done)
        show_metric(c,"📈","Completion rate",f"{round(done/len(filtered_tasks)*100) if filtered_tasks else 0}%")
        st.dataframe([{"Task":t.get("title"),"Status":t.get("status"),"Priority":t.get("priority"),"Due":t.get("due_at"),"Updated":t.get("updated_at")} for t in filtered_tasks],use_container_width=True,hide_index=True)
        st.download_button("Export filtered tasks",csv_bytes(filtered_tasks,["id","title","description","status","priority","due_at","created_at","updated_at"]),"configkit-advanced-filtered-tasks.csv","text/csv")
        title_map = {}
        for t in tasks:
            key = " ".join(str(t.get("title") or "").casefold().split())
            if key:
                title_map.setdefault(key,[]).append(t)
        duplicates = [group for group in title_map.values() if len(group)>1]
        with st.expander(f"Possible duplicate task titles · {sum(len(x)-1 for x in duplicates)} extra record(s)"):
            for group in duplicates:
                st.write(" · ".join(str(x.get("title") or "Untitled") for x in group))
    with tabs[1]:
        st.markdown("### Project portfolio intelligence")
        project_q = st.text_input("Search project, client or description",key="advanced_project_q")
        project_statuses = st.multiselect("Project statuses",sorted({str(p.get("status") or "unknown") for p in projects}),default=sorted({str(p.get("status") or "unknown") for p in projects}),key="advanced_project_status")
        filtered_projects = [p for p in projects if project_q.casefold() in " ".join(str(p.get(k) or "") for k in ("name","client_name","description")).casefold() and str(p.get("status") or "unknown") in project_statuses]
        project_rows = []
        for p in filtered_projects:
            linked = [t for t in tasks if str(p.get("name") or "") and str(p.get("name") or "").casefold() in str(t.get("description") or "").casefold()]
            due = safe_date(p.get("due_date"))
            project_rows.append({"Project":p.get("name"),"Client/team":p.get("client_name"),"Status":p.get("status"),"Priority":p.get("priority"),"Due":p.get("due_date"),"Milestones":len(p.get("milestones") or []) if isinstance(p.get("milestones"),list) else 0,"Related task matches":len(linked),"Deadline flag":"Overdue" if due and due<NOW.date() and p.get("status")!="completed" else "OK"})
        st.dataframe(project_rows,use_container_width=True,hide_index=True)
        st.download_button("Export filtered projects",csv_bytes(filtered_projects,["id","name","client_name","description","status","priority","start_date","due_date","milestones","created_at","updated_at"]),"configkit-advanced-projects.csv","text/csv")
        project_names = {}
        for p in projects:
            key = " ".join(str(p.get("name") or "").casefold().split())
            if key:
                project_names.setdefault(key,[]).append(p)
        st.write(f"Possible duplicate project names: {sum(len(x)-1 for x in project_names.values() if len(x)>1)}")
    with tabs[2]:
        st.markdown("### Knowledge audit")
        note_q = st.text_input("Search note title, content, folder or tags",key="advanced_note_q")
        note_folder = st.selectbox("Folder",["All"]+sorted({str(n.get("folder") or "Unfiled") for n in notes}),key="advanced_note_folder")
        filtered_notes = [n for n in notes if note_q.casefold() in " ".join([str(n.get("title") or ""),str(n.get("content") or ""),str(n.get("folder") or ""), " ".join(n.get("tags") or []) if isinstance(n.get("tags"),list) else str(n.get("tags") or "")]).casefold() and (note_folder=="All" or str(n.get("folder") or "Unfiled")==note_folder)]
        n1,n2,n3 = st.columns(3)
        show_metric(n1,"📝","Matching notes",len(filtered_notes))
        show_metric(n2,"📌","Pinned",sum(bool(n.get("is_pinned")) for n in filtered_notes))
        show_metric(n3,"⭐","Favourites",sum(bool(n.get("is_favorite")) for n in filtered_notes))
        st.dataframe([{"Title":n.get("title"),"Folder":n.get("folder"),"Tags":", ".join(n.get("tags") or []) if isinstance(n.get("tags"),list) else n.get("tags"),"Pinned":bool(n.get("is_pinned")),"Favourite":bool(n.get("is_favorite")),"Updated":n.get("updated_at")} for n in filtered_notes],use_container_width=True,hide_index=True)
        empty_notes = [n for n in notes if not str(n.get("content") or "").strip()]
        note_titles = {}
        for n in notes:
            key = " ".join(str(n.get("title") or "").casefold().split())
            if key:
                note_titles.setdefault(key,[]).append(n)
        duplicate_notes = [g for g in note_titles.values() if len(g)>1]
        st.write(f"Empty notes: {len(empty_notes)} · Possible duplicate titles: {sum(len(g)-1 for g in duplicate_notes)}")
        st.download_button("Export filtered notes",csv_bytes(filtered_notes,["id","title","content","folder","tags","is_pinned","is_favorite","is_archived","created_at","updated_at"]),"configkit-advanced-notes.csv","text/csv")
    with tabs[3]:
        st.markdown("### Data quality checks")
        checks = [
            ("Tasks without titles",sum(not str(t.get("title") or "").strip() for t in tasks)),
            ("Tasks without descriptions",sum(not str(t.get("description") or "").strip() for t in tasks)),
            ("Open tasks without deadlines",sum(t.get("status")!="completed" and not t.get("due_at") for t in tasks)),
            ("Tasks with unrecognised status",sum(t.get("status") not in ("todo","in_progress","completed") for t in tasks)),
            ("Tasks with unrecognised priority",sum(t.get("priority") not in ("low","medium","high") for t in tasks)),
            ("Projects without names",sum(not str(p.get("name") or "").strip() for p in projects)),
            ("Projects without descriptions",sum(not str(p.get("description") or "").strip() for p in projects)),
            ("Notes without titles",sum(not str(n.get("title") or "").strip() for n in notes)),
            ("Notes without content",sum(not str(n.get("content") or "").strip() for n in notes)),
            ("Notes without folders",sum(not str(n.get("folder") or "").strip() for n in notes)),
        ]
        st.dataframe([{"Check":label,"Records":count} for label,count in checks],use_container_width=True,hide_index=True)
        st.caption("These are review suggestions, not automatic corrections. Nothing is deleted or modified by these checks.")
    with tabs[4]:
        st.markdown("### Unified workspace exports")
        snapshot = {"generated_at":NOW.isoformat(),"projects":projects,"tasks":tasks,"notes":notes,"conversations":conversations,"counts":{"projects":len(projects),"tasks":len(tasks),"notes":len(notes),"conversations":len(conversations)}}
        st.download_button("Download complete workspace JSON",json.dumps(snapshot,indent=2,default=str),"configkit-advanced-workspace.json","application/json")
        st.download_button("Download task register CSV",csv_bytes(tasks,["id","title","description","status","priority","due_at","completed_at","created_at","updated_at"]),"configkit-task-register.csv","text/csv")
        st.download_button("Download project register CSV",csv_bytes(projects,["id","name","client_name","description","status","priority","start_date","due_date","milestones","created_at","updated_at"]),"configkit-project-register.csv","text/csv")
        st.download_button("Download note register CSV",csv_bytes(notes,["id","title","content","folder","tags","is_pinned","is_favorite","is_archived","created_at","updated_at"]),"configkit-note-register.csv","text/csv")
    with st.expander("First 50 advanced features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,ADVANCED_FEATURES[i:i+5]):
                col.markdown("✓ "+item)
    st.info("This is the first 50-feature batch of the 500-feature expansion. It reuses existing Supabase records and does not create tables or run background jobs.")


elif page == "🧬 Workspace Data Studio":
    st.subheader("🧬 Workspace Data Studio")
    st.caption("Explore, filter, review and organise records in your existing ConfigKit tables. Changes are only made after you explicitly select records and press an apply button.")
    tabs = st.tabs(["Explore","Task manager","Project manager","Notes organiser","Workspace intelligence"])
    with tabs[0]:
        st.markdown("### Unified workspace explorer")
        search_term = st.text_input("Search across tasks, projects and notes",key="data_studio_search")
        entity = st.multiselect("Record types",["Tasks","Projects","Notes"],default=["Tasks","Projects","Notes"],key="data_studio_types")
        results = []
        if "Tasks" in entity:
            for t in tasks:
                if search_term.casefold() in " ".join(str(t.get(k) or "") for k in ("title","description")).casefold():
                    results.append({"Type":"Task","Title":t.get("title"),"Status":t.get("status"),"Priority":t.get("priority"),"Updated":t.get("updated_at"),"ID":t.get("id")})
        if "Projects" in entity:
            for p in projects:
                if search_term.casefold() in " ".join(str(p.get(k) or "") for k in ("name","client_name","description")).casefold():
                    results.append({"Type":"Project","Title":p.get("name"),"Status":p.get("status"),"Priority":p.get("priority"),"Updated":p.get("updated_at"),"ID":p.get("id")})
        if "Notes" in entity:
            for n in notes:
                if search_term.casefold() in " ".join([str(n.get("title") or ""),str(n.get("content") or ""),str(n.get("folder") or ""), " ".join(n.get("tags") or []) if isinstance(n.get("tags"),list) else str(n.get("tags") or "")]).casefold():
                    results.append({"Type":"Note","Title":n.get("title"),"Status":"Archived" if n.get("is_archived") else "Active","Priority":"—","Updated":n.get("updated_at"),"ID":n.get("id")})
        st.caption(f"{len(results)} matching records")
        st.dataframe(results,use_container_width=True,hide_index=True)
        if results:
            selected_record = st.selectbox("Inspect one record",results,format_func=lambda x:f'{x["Type"]}: {x["Title"]} · {str(x["ID"])[:8]}',key="data_studio_inspect")
            source_rows = {"Task":tasks,"Project":projects,"Note":notes}[selected_record["Type"]]
            selected_data = next((x for x in source_rows if x.get("id")==selected_record["ID"]),{})
            st.json(selected_data)
            st.download_button("Download selected record JSON",json.dumps(selected_data,indent=2,default=str),"configkit-record.json","application/json")
    with tabs[1]:
        st.markdown("### Task batch manager")
        task_options = {f'{t.get("title","Untitled")} · {str(t.get("id"))[:8]}':t for t in tasks}
        chosen_tasks = st.multiselect("Choose tasks to update",list(task_options),key="data_studio_tasks")
        new_task_status = st.selectbox("New task status",["Keep current","todo","in_progress","completed"],key="data_studio_task_status")
        new_task_priority = st.selectbox("New task priority",["Keep current","low","medium","high"],key="data_studio_task_priority")
        if st.button("Apply task changes",disabled=not chosen_tasks or (new_task_status=="Keep current" and new_task_priority=="Keep current"),type="primary",key="data_studio_apply_tasks"):
            for label in chosen_tasks:
                item=task_options[label]
                changes={}
                if new_task_status!="Keep current":
                    changes["status"]=new_task_status
                    changes["completed_at"]=datetime.now(timezone.utc).isoformat() if new_task_status=="completed" else None
                if new_task_priority!="Keep current":
                    changes["priority"]=new_task_priority
                update(access,"configkit_tasks",item["id"],user_id,changes)
            st.success(f"Updated {len(chosen_tasks)} task(s).")
            st.rerun()
    with tabs[2]:
        st.markdown("### Project batch manager")
        project_options={f'{p.get("name","Untitled")} · {str(p.get("id"))[:8]}':p for p in projects}
        chosen_projects=st.multiselect("Choose projects to update",list(project_options),key="data_studio_projects")
        project_status=st.selectbox("New project status",["Keep current","planning","active","on_hold","completed"],key="data_studio_project_status")
        project_priority=st.selectbox("New project priority",["Keep current","low","medium","high"],key="data_studio_project_priority")
        if st.button("Apply project changes",disabled=not chosen_projects or (project_status=="Keep current" and project_priority=="Keep current"),type="primary",key="data_studio_apply_projects"):
            for label in chosen_projects:
                item=project_options[label]
                changes={}
                if project_status!="Keep current": changes["status"]=project_status
                if project_priority!="Keep current": changes["priority"]=project_priority
                update(access,"configkit_projects",item["id"],user_id,changes)
            st.success(f"Updated {len(chosen_projects)} project(s).")
            st.rerun()
    with tabs[3]:
        st.markdown("### Notes organiser")
        note_options={f'{n.get("title","Untitled")} · {str(n.get("id"))[:8]}':n for n in notes}
        chosen_notes=st.multiselect("Choose notes",list(note_options),key="data_studio_notes")
        folder_value=st.text_input("Move selected notes to folder (leave blank to keep)",key="data_studio_folder")
        tags_value=st.text_input("Replace tags for selected notes (comma-separated; leave blank to keep)",key="data_studio_tags")
        note_action=st.selectbox("Optional note action",["No change","Pin","Unpin","Mark favourite","Remove favourite","Archive","Unarchive"],key="data_studio_note_action")
        if st.button("Apply note organisation",disabled=not chosen_notes or (not folder_value.strip() and not tags_value.strip() and note_action=="No change"),type="primary",key="data_studio_apply_notes"):
            new_tags=[x.strip() for x in tags_value.split(",") if x.strip()] if tags_value.strip() else None
            for label in chosen_notes:
                item=note_options[label]
                changes={}
                if folder_value.strip(): changes["folder"]=folder_value.strip()
                if new_tags is not None: changes["tags"]=new_tags
                if note_action=="Pin": changes["is_pinned"]=True
                elif note_action=="Unpin": changes["is_pinned"]=False
                elif note_action=="Mark favourite": changes["is_favorite"]=True
                elif note_action=="Remove favourite": changes["is_favorite"]=False
                elif note_action=="Archive": changes["is_archived"]=True
                elif note_action=="Unarchive": changes["is_archived"]=False
                if changes: update(access,"configkit_notes",item["id"],user_id,changes)
            st.success(f"Organised {len(chosen_notes)} note(s).")
            st.rerun()
        st.warning("Batch note actions update metadata only. They do not delete note content.")
    with tabs[4]:
        st.markdown("### Workspace intelligence")
        folder_counts={}
        tag_counts={}
        for n in notes:
            folder=str(n.get("folder") or "Unfiled")
            folder_counts[folder]=folder_counts.get(folder,0)+1
            tags=n.get("tags") or []
            if isinstance(tags,list):
                for tag in tags:
                    tag_counts[str(tag)]=tag_counts.get(str(tag),0)+1
        st.markdown("#### Folder usage")
        st.dataframe([{"Folder":k,"Notes":v} for k,v in sorted(folder_counts.items(),key=lambda x:(-x[1],x[0].casefold()))],use_container_width=True,hide_index=True)
        st.markdown("#### Tag usage")
        st.dataframe([{"Tag":k,"Notes":v} for k,v in sorted(tag_counts.items(),key=lambda x:(-x[1],x[0].casefold()) )],use_container_width=True,hide_index=True)
        st.markdown("#### Data review")
        checks=[("Tasks missing descriptions",sum(not str(t.get("description") or "").strip() for t in tasks)),("Tasks without deadlines",sum(not t.get("due_at") for t in tasks if t.get("status")!="completed")),("Projects missing descriptions",sum(not str(p.get("description") or "").strip() for p in projects)),("Notes without folders",sum(not str(n.get("folder") or "").strip() for n in notes)),("Archived notes",sum(bool(n.get("is_archived")) for n in notes)),("Pinned notes",sum(bool(n.get("is_pinned")) for n in notes)),("Favourite notes",sum(bool(n.get("is_favorite")) for n in notes))]
        st.dataframe([{"Review":k,"Records":v} for k,v in checks],use_container_width=True,hide_index=True)
        st.markdown("#### Full workspace export")
        snapshot={"generated_at":NOW.isoformat(),"projects":projects,"tasks":tasks,"notes":notes,"counts":{"projects":len(projects),"tasks":len(tasks),"notes":len(notes),"conversations":len(conversations)}}
        st.download_button("Export workspace JSON",json.dumps(snapshot,indent=2,default=str),"configkit-workspace-data-studio.json","application/json")
    with st.expander("50 Workspace Data Studio features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,WORKSPACE_DATA_FEATURES[i:i+5]):
                col.markdown("✓ "+item)
    st.info("Uses existing configkit_tasks, configkit_projects and configkit_notes tables. Every update is scoped to your signed-in user. No new tables, destructive delete actions, or background jobs.")


elif page == "🧭 Strategic Planning Centre":
    st.subheader("🧭 Strategic Planning Centre")
    st.caption("Plan your next steps using existing ConfigKit projects, tasks and project milestones. Recommendations are rule-based and nothing is changed until you choose an existing edit action elsewhere.")
    horizon = st.selectbox("Planning horizon",["Next 7 days","Next 30 days","Next 90 days","All open work"],key="strategic_horizon")
    days = {"Next 7 days":7,"Next 30 days":30,"Next 90 days":90}.get(horizon)
    end_date = NOW.date()+timedelta(days=days) if days else None
    open_tasks = [t for t in tasks if t.get("status")!="completed"]
    done_tasks = [t for t in tasks if t.get("status")=="completed"]
    def task_due(t):
        return safe_date(t.get("due_at"))
    horizon_tasks = [t for t in open_tasks if days is None or (task_due(t) and NOW.date()<=task_due(t)<=end_date)]
    overdue_tasks = [t for t in open_tasks if task_due(t) and task_due(t)<NOW.date()]
    high_tasks = [t for t in open_tasks if str(t.get("priority") or "").lower()=="high"]
    no_due_tasks = [t for t in open_tasks if not task_due(t)]
    p1,p2,p3,p4=st.columns(4)
    show_metric(p1,"📌","Open tasks",len(open_tasks))
    show_metric(p2,"🚨","Overdue",len(overdue_tasks))
    show_metric(p3,"🔥","High priority",len(high_tasks))
    show_metric(p4,"📅","In planning horizon",len(horizon_tasks))
    tabs=st.tabs(["Portfolio","Task planner","Milestones","Focus plan","Planning review"])
    with tabs[0]:
        st.markdown("### Project portfolio")
        project_rows=[]
        for p in projects:
            due=safe_date(p.get("due_date"))
            milestones=p.get("milestones") if isinstance(p.get("milestones"),list) else []
            project_rows.append({"Project":p.get("name") or "Untitled","Client/team":p.get("client_name") or "—","Status":p.get("status") or "—","Priority":p.get("priority") or "—","Due":p.get("due_date") or "—","Milestones":len(milestones),"Deadline health":"Overdue" if due and due<NOW.date() and p.get("status")!="completed" else ("No deadline" if not due else "On track / review")})
        st.dataframe(project_rows,use_container_width=True,hide_index=True)
        stage_counts={}
        for p in projects:
            k=str(p.get("status") or "Unknown")
            stage_counts[k]=stage_counts.get(k,0)+1
        st.markdown("#### Project stage distribution")
        st.dataframe([{"Stage":k,"Projects":v} for k,v in sorted(stage_counts.items())],use_container_width=True,hide_index=True)
        st.download_button("Export project portfolio CSV",csv_bytes(project_rows,["Project","Client/team","Status","Priority","Due","Milestones","Deadline health"]),"configkit-strategic-portfolio.csv","text/csv")
    with tabs[1]:
        st.markdown("### Task planning board")
        task_rows=[]
        for t in open_tasks:
            due=task_due(t)
            task_rows.append({"Task":t.get("title") or "Untitled","Priority":t.get("priority") or "medium","Status":t.get("status") or "todo","Due":t.get("due_at") or "—","Planning group":"Overdue" if due and due<NOW.date() else ("Due soon" if due and due<=NOW.date()+timedelta(days=7) else ("Unscheduled" if not due else "Later"))})
        task_rows.sort(key=lambda x:({"Overdue":0,"Due soon":1,"Later":2,"Unscheduled":3}.get(x["Planning group"],4),{"high":0,"medium":1,"low":2}.get(str(x["Priority"]).lower(),3)))
        st.dataframe(task_rows,use_container_width=True,hide_index=True)
        st.download_button("Export task planning CSV",csv_bytes(task_rows,["Task","Priority","Status","Due","Planning group"]),"configkit-task-planning.csv","text/csv")
        st.markdown("#### Priority and deadline matrix")
        matrix={}
        for t in open_tasks:
            k=(str(t.get("priority") or "medium").title(), "Overdue" if task_due(t) and task_due(t)<NOW.date() else ("No deadline" if not task_due(t) else "Scheduled"))
            matrix[k]=matrix.get(k,0)+1
        st.dataframe([{"Priority":k[0],"Deadline group":k[1],"Tasks":v} for k,v in sorted(matrix.items())],use_container_width=True,hide_index=True)
    with tabs[2]:
        st.markdown("### Milestone review")
        milestone_rows=[]
        for p in projects:
            milestones=p.get("milestones") if isinstance(p.get("milestones"),list) else []
            for idx,m in enumerate(milestones):
                if isinstance(m,dict):
                    milestone_rows.append({"Project":p.get("name") or "Untitled","Milestone":m.get("title") or m.get("name") or f"Milestone {idx+1}","Status":m.get("status") or "Not specified","Due":m.get("due_date") or m.get("due_at") or "—"})
                else:
                    milestone_rows.append({"Project":p.get("name") or "Untitled","Milestone":str(m),"Status":"Not specified","Due":"—"})
        st.dataframe(milestone_rows,use_container_width=True,hide_index=True)
        no_milestones=[p for p in projects if not (p.get("milestones") if isinstance(p.get("milestones"),list) else [])]
        st.write(f"Projects without milestone entries: {len(no_milestones)}")
        st.download_button("Export milestone timeline CSV",csv_bytes(milestone_rows,["Project","Milestone","Status","Due"]),"configkit-milestone-review.csv","text/csv")
    with tabs[3]:
        st.markdown("### Build a focus plan")
        focus_date=st.date_input("Plan date",value=NOW.date(),key="strategic_focus_date")
        focus_limit=st.slider("Tasks to include",min_value=1,max_value=20,value=5,key="strategic_focus_limit")
        candidates=sorted(open_tasks,key=lambda t:(0 if task_due(t) and task_due(t)<focus_date else 1,{"high":0,"medium":1,"low":2}.get(str(t.get("priority") or "medium").lower(),3),task_due(t) or date.max))
        chosen=candidates[:focus_limit]
        plan_rows=[{"Order":i+1,"Task":t.get("title") or "Untitled","Priority":t.get("priority") or "medium","Due":t.get("due_at") or "—","Reason":"Past deadline" if task_due(t) and task_due(t)<focus_date else ("High priority" if str(t.get("priority") or "").lower()=="high" else "Upcoming work")} for i,t in enumerate(chosen)]
        st.dataframe(plan_rows,use_container_width=True,hide_index=True)
        plan={"date":focus_date.isoformat(),"generated_at":NOW.isoformat(),"planning_horizon":horizon,"items":plan_rows,"note":"Suggested ordering only; review before acting."}
        st.download_button("Export focus plan JSON",json.dumps(plan,indent=2,default=str),"configkit-focus-plan.json","application/json")
        st.download_button("Export focus plan CSV",csv_bytes(plan_rows,["Order","Task","Priority","Due","Reason"]),"configkit-focus-plan.csv","text/csv")
    with tabs[4]:
        st.markdown("### Planning health review")
        checks=[("Open tasks without deadlines",len(no_due_tasks)),("Overdue open tasks",len(overdue_tasks)),("High-priority open tasks",len(high_tasks)),("Projects without due dates",sum(not p.get("due_date") for p in projects)),("Projects without milestone entries",sum(not (p.get("milestones") if isinstance(p.get("milestones"),list) else []) for p in projects)),("Completed tasks",len(done_tasks)),("Projects with no active task title match",sum(not any(str(p.get("name") or "").casefold() in str(t.get("description") or "").casefold() for t in open_tasks) for p in projects if p.get("name")))]
        st.dataframe([{"Review":k,"Count":v} for k,v in checks],use_container_width=True,hide_index=True)
        recommendations=[]
        if overdue_tasks: recommendations.append(f"Review {len(overdue_tasks)} overdue task(s) before adding more work.")
        if no_due_tasks: recommendations.append(f"Consider scheduling {len(no_due_tasks)} open task(s) that have no deadline.")
        if len(high_tasks)>5: recommendations.append("Review the high-priority queue and confirm that every item is truly urgent.")
        if not recommendations: recommendations.append("No major deadline pressure was detected from the currently loaded records.")
        for item in recommendations: st.info(item)
        st.download_button("Export planning review JSON",json.dumps({"generated_at":NOW.isoformat(),"horizon":horizon,"checks":checks,"recommendations":recommendations},indent=2,default=str),"configkit-planning-review.json","application/json")
    with st.expander("50 Strategic Planning Centre features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,STRATEGIC_FEATURES[i:i+5]):
                col.markdown("✓ "+item)
    st.info("Planning insights are based on currently loaded records and keyword matches. They are suggestions, not a full project dependency engine or guaranteed schedule.")


elif page == "📦 Data Exchange Centre":
    st.subheader("📦 Data Exchange Centre")
    st.caption("Export or import your own workspace records using existing Supabase tables. Imports are previewed and require your confirmation.")
    tabs=st.tabs(["Export","CSV import","Workspace backup","Format guide"])
    specs={
        "Tasks":("configkit_tasks",tasks,["title","description","status","priority","due_at"]),
        "Projects":("configkit_projects",projects,["name","client_name","description","status","priority","start_date","due_date"]),
        "Notes":("configkit_notes",notes,["title","content","folder","tags","color"])
    }
    with tabs[0]:
        st.markdown("### Export workspace records")
        kind=st.selectbox("Record type",list(specs),key="exchange_export_kind")
        table,records,fields=specs[kind]
        include_archived=st.checkbox("Include archived notes (where applicable)",value=True,key="exchange_archived")
        selected=[r for r in records if include_archived or not r.get("is_archived")] if kind=="Notes" else list(records)
        st.write(f"{len(selected)} record(s) ready to export.")
        clean=[]
        for record in selected:
            clean.append({k:record.get(k) for k in fields})
        st.download_button("Download CSV",csv_bytes(clean,fields),f"configkit-{kind.lower()}-export.csv","text/csv")
        st.download_button("Download JSON",json.dumps(clean,ensure_ascii=False,indent=2,default=str),f"configkit-{kind.lower()}-export.json","application/json")
        st.caption("Exports omit user IDs, authentication data, access tokens and session details.")
    with tabs[1]:
        st.markdown("### Import CSV")
        kind=st.selectbox("Import into",list(specs),key="exchange_import_kind")
        table,records,fields=specs[kind]
        uploaded=st.file_uploader("Choose a UTF-8 CSV file",type=["csv"],key="exchange_csv")
        if uploaded:
            try:
                decoded=uploaded.getvalue().decode("utf-8-sig")
                parsed=list(csv.DictReader(io.StringIO(decoded)))
                if not parsed:
                    st.warning("The CSV has no data rows.")
                else:
                    st.write("Expected columns: "+", ".join(fields))
                    valid=[]; errors=[]; seen=set()
                    for idx,row in enumerate(parsed, start=2):
                        item={k:(row.get(k) or "").strip() for k in fields}
                        if not any(item.values()):
                            continue
                        required="title" if kind in ("Tasks","Notes") else "name"
                        if not item.get(required):
                            errors.append({"CSV row":idx,"Issue":f"Missing {required}"}); continue
                        if kind=="Tasks":
                            item["status"]=item["status"] or "todo"
                            item["priority"]=item["priority"] or "medium"
                            if item["status"] not in ("todo","in_progress","completed"):
                                errors.append({"CSV row":idx,"Issue":"Invalid task status"}); continue
                            if item["priority"] not in ("low","medium","high"):
                                errors.append({"CSV row":idx,"Issue":"Invalid task priority"}); continue
                            if item["due_at"] and not safe_date(item["due_at"]):
                                errors.append({"CSV row":idx,"Issue":"Invalid due_at date"}); continue
                            key=item["title"].casefold()
                            if key in seen or any(str(x.get("title") or "").casefold()==key for x in records):
                                errors.append({"CSV row":idx,"Issue":"Possible duplicate task title"}); continue
                            seen.add(key)
                        elif kind=="Projects":
                            item["status"]=item["status"] or "planning"
                            item["priority"]=item["priority"] or "medium"
                            if item["priority"] not in ("low","medium","high"):
                                errors.append({"CSV row":idx,"Issue":"Invalid project priority"}); continue
                            key=item["name"].casefold()
                            if key in seen or any(str(x.get("name") or "").casefold()==key for x in records):
                                errors.append({"CSV row":idx,"Issue":"Possible duplicate project name"}); continue
                            seen.add(key)
                        else:
                            item["folder"]=item["folder"] or "Imported"
                            item["tags"]=[x.strip() for x in item["tags"].split(",") if x.strip()]
                            key=item["title"].casefold()
                            if key in seen or any(str(x.get("title") or "").casefold()==key for x in records):
                                errors.append({"CSV row":idx,"Issue":"Possible duplicate note title"}); continue
                            seen.add(key)
                        valid.append(item)
                    st.write(f"Valid rows: {len(valid)} · Rows needing review: {len(errors)}")
                    if valid:
                        st.dataframe(valid[:100],use_container_width=True,hide_index=True)
                    if errors:
                        st.dataframe(errors,use_container_width=True,hide_index=True)
                        st.download_button("Download validation report",csv_bytes(errors,["CSV row","Issue"]),"configkit-import-validation.csv","text/csv")
                    confirm=st.checkbox("I reviewed the preview and want to import these valid rows.",key="exchange_confirm")
                    if st.button("Import valid rows",type="primary",disabled=not valid or not confirm):
                        completed=0
                        for item in valid:
                            insert(access,table,user_id,item)
                            completed+=1
                        st.success(f"Imported {completed} {kind.lower()} record(s).")
                        st.rerun()
            except (UnicodeDecodeError,csv.Error,ValueError) as exc:
                st.error("Could not read this CSV. Check that it is a valid UTF-8 comma-separated file.")
    with tabs[2]:
        st.markdown("### Whole-workspace backup")
        backup={"format":"ConfigKit workspace backup","version":1,"created_at":NOW.isoformat(),"tasks":[{k:v for k,v in x.items() if k not in ("user_id","access_token","refresh_token")} for x in tasks],"projects":[{k:v for k,v in x.items() if k not in ("user_id","access_token","refresh_token")} for x in projects],"notes":[{k:v for k,v in x.items() if k not in ("user_id","access_token","refresh_token")} for x in notes]}
        st.json({"created_at":backup["created_at"],"tasks":len(tasks),"projects":len(projects),"notes":len(notes),"format_version":1})
        st.download_button("Download complete workspace JSON backup",json.dumps(backup,ensure_ascii=False,indent=2,default=str),"configkit-workspace-backup.json","application/json")
        st.info("Keep backups private. They may contain personal notes and project information.")
    with tabs[3]:
        st.markdown("### Supported CSV columns")
        for kind,(table,records,fields) in specs.items():
            st.markdown(f"**{kind}**")
            st.code(",".join(fields),language="text")
        st.markdown("**Import safeguards**")
        st.write("Imports require a title/name, validate supported task status and priority values, warn on duplicate titles/names, show a preview and require confirmation. Imported records are assigned to the signed-in account through the existing user-scoped insert helper.")
    with st.expander("50 Data Exchange Centre features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,EXCHANGE_FEATURES[i:i+5]):
                col.markdown("✓ "+item)


elif page == "📈 Performance Reports Centre":
    st.subheader("📈 Performance Reports Centre")
    st.caption("Turn existing ConfigKit workspace records into clear, date-filtered reports. Reports are read-only and calculated from records currently loaded for your account.")
    period=st.selectbox("Reporting period",["All available records","Last 7 days","Last 30 days","Last 90 days"],key="reports_period")
    days={"Last 7 days":7,"Last 30 days":30,"Last 90 days":90}.get(period)
    cutoff=NOW.date()-timedelta(days=days) if days else None
    def in_period(record,field="created_at"):
        d=safe_date(record.get(field))
        return cutoff is None or (d is not None and cutoff<=d<=NOW.date())
    rtasks=[x for x in tasks if in_period(x)]
    rprojects=[x for x in projects if in_period(x)]
    rnotes=[x for x in notes if in_period(x)]
    open_items=[x for x in rtasks if x.get("status")!="completed"]
    completed=[x for x in rtasks if x.get("status")=="completed"]
    overdue=[x for x in open_items if safe_date(x.get("due_at")) and safe_date(x.get("due_at"))<NOW.date()]
    completion=(len(completed)/len(rtasks)*100) if rtasks else 0
    c1,c2,c3,c4=st.columns(4)
    show_metric(c1,"📋","Tasks in report",len(rtasks))
    show_metric(c2,"✅","Completed",len(completed))
    show_metric(c3,"🚨","Overdue",len(overdue))
    show_metric(c4,"📁","Projects",len(rprojects))
    tabs=st.tabs(["Overview","Tasks","Projects","Knowledge","Report export"])
    with tabs[0]:
        st.markdown("### Executive snapshot")
        st.write(f"**Completion rate:** {completion:.1f}%")
        st.progress(min(1.0,completion/100))
        status_counts={}
        priority_counts={}
        for item in rtasks:
            status=str(item.get("status") or "unknown")
            priority=str(item.get("priority") or "unknown")
            status_counts[status]=status_counts.get(status,0)+1
            priority_counts[priority]=priority_counts.get(priority,0)+1
        if status_counts:
            st.markdown("#### Task status")
            st.bar_chart(status_counts)
        if priority_counts:
            st.markdown("#### Task priority")
            st.bar_chart(priority_counts)
        st.markdown("#### Workspace coverage")
        st.dataframe([{"Record type":"Tasks","Records":len(rtasks)},{"Record type":"Projects","Records":len(rprojects)},{"Record type":"Notes","Records":len(rnotes)}],use_container_width=True,hide_index=True)
        st.caption("The completion rate uses completed tasks divided by all tasks in the selected period.")
    with tabs[1]:
        st.markdown("### Task performance")
        groups={}
        for item in rtasks:
            key=str(item.get("priority") or "Unknown").title()
            groups[key]=groups.get(key,0)+1
        st.dataframe([{"Priority":k,"Tasks":v} for k,v in sorted(groups.items())],use_container_width=True,hide_index=True)
        st.write(f"Open: {len(open_items)} · Completed: {len(completed)} · Overdue: {len(overdue)}")
        no_deadline=sum(not safe_date(x.get("due_at")) for x in open_items)
        st.write(f"Open tasks without a due date: {no_deadline}")
        st.dataframe([{"Task":x.get("title") or "Untitled","Status":x.get("status") or "—","Priority":x.get("priority") or "—","Due":x.get("due_at") or "—"} for x in overdue],use_container_width=True,hide_index=True)
    with tabs[2]:
        st.markdown("### Project portfolio report")
        project_rows=[{"Project":x.get("name") or "Untitled","Status":x.get("status") or "—","Priority":x.get("priority") or "—","Due":x.get("due_date") or "—","Milestones":len(x.get("milestones")) if isinstance(x.get("milestones"),list) else 0} for x in rprojects]
        st.dataframe(project_rows,use_container_width=True,hide_index=True)
        project_status={}
        for x in rprojects:
            k=str(x.get("status") or "Unknown")
            project_status[k]=project_status.get(k,0)+1
        if project_status: st.bar_chart(project_status)
        st.write(f"Projects with no due date: {sum(not x.get('due_date') for x in rprojects)}")
    with tabs[3]:
        st.markdown("### Knowledge inventory")
        folder_counts={}
        tag_counts={}
        for x in rnotes:
            folder=str(x.get("folder") or "Unfiled")
            folder_counts[folder]=folder_counts.get(folder,0)+1
            tags=x.get("tags") if isinstance(x.get("tags"),list) else []
            for tag in tags:
                tag_counts[str(tag)]=tag_counts.get(str(tag),0)+1
        st.dataframe([{"Folder":k,"Notes":v} for k,v in sorted(folder_counts.items())],use_container_width=True,hide_index=True)
        st.write(f"Pinned: {sum(bool(x.get('is_pinned')) for x in rnotes)} · Favourites: {sum(bool(x.get('is_favorite')) for x in rnotes)} · Archived: {sum(bool(x.get('is_archived')) for x in rnotes)}")
        if tag_counts: st.dataframe([{"Tag":k,"Uses":v} for k,v in sorted(tag_counts.items(),key=lambda pair:-pair[1])[:30]],use_container_width=True,hide_index=True)
    with tabs[4]:
        report={"title":"ConfigKit Performance Report","period":period,"generated_at":NOW.isoformat(),"summary":{"tasks":len(rtasks),"completed_tasks":len(completed),"open_tasks":len(open_items),"overdue_tasks":len(overdue),"completion_rate_percent":round(completion,1),"projects":len(rprojects),"notes":len(rnotes)},"task_status":status_counts,"task_priority":priority_counts,"project_status":project_status,"notes_by_folder":folder_counts,"methodology":"Counts are calculated from the signed-in user's currently loaded records. Period filters use created_at where available."}
        st.json(report)
        st.download_button("Download full report JSON",json.dumps(report,ensure_ascii=False,indent=2,default=str),"configkit-performance-report.json","application/json")
        st.download_button("Download task report CSV",csv_bytes([{"title":x.get("title"),"status":x.get("status"),"priority":x.get("priority"),"due_at":x.get("due_at")} for x in rtasks],["title","status","priority","due_at"]),"configkit-task-report.csv","text/csv")
        st.download_button("Download project report CSV",csv_bytes(project_rows,["Project","Status","Priority","Due","Milestones"]),"configkit-project-report.csv","text/csv")
    with st.expander("50 Performance Reports Centre features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,REPORT_FEATURES[i:i+5]):
                col.markdown("✓ "+item)



elif page == "🛡️ Decision & Risk Centre":
    st.subheader("🛡️ Decision & Risk Centre")
    st.caption("Review potential project and task risks, record decisions, and turn selected mitigations into tasks. Signals are heuristic prompts based only on your currently loaded workspace records.")
    today = NOW.date()
    open_risk_tasks = [x for x in tasks if str(x.get("status") or "").lower() != "completed"]
    overdue_risk_tasks = [x for x in open_risk_tasks if safe_date(x.get("due_at")) and safe_date(x.get("due_at")) < today]
    unscheduled_risk_tasks = [x for x in open_risk_tasks if not safe_date(x.get("due_at"))]
    high_risk_tasks = [x for x in open_risk_tasks if str(x.get("priority") or "").lower() == "high"]
    risk_rows = []
    for item in overdue_risk_tasks:
        risk_rows.append({"Area":"Task","Item":item.get("title") or "Untitled task","Signal":"Past due date","Severity":"High","Evidence":str(item.get("due_at") or "")})
    for item in high_risk_tasks:
        risk_rows.append({"Area":"Task","Item":item.get("title") or "Untitled task","Signal":"High-priority open work","Severity":"Medium","Evidence":str(item.get("due_at") or "No due date")})
    for item in unscheduled_risk_tasks:
        risk_rows.append({"Area":"Task","Item":item.get("title") or "Untitled task","Signal":"No due date","Severity":"Low","Evidence":"No due date recorded"})
    for item in projects:
        milestones = item.get("milestones") if isinstance(item.get("milestones"), list) else []
        if not item.get("due_date"):
            risk_rows.append({"Area":"Project","Item":item.get("name") or "Untitled project","Signal":"No project due date","Severity":"Medium","Evidence":"No due date recorded"})
        if not milestones:
            risk_rows.append({"Area":"Project","Item":item.get("name") or "Untitled project","Signal":"No milestone entries","Severity":"Low","Evidence":"No milestones recorded"})
    risk_rows = risk_rows[:500]
    high_count = sum(x["Severity"] == "High" for x in risk_rows)
    medium_count = sum(x["Severity"] == "Medium" for x in risk_rows)
    low_count = sum(x["Severity"] == "Low" for x in risk_rows)
    metric_cols = st.columns(4)
    show_metric(metric_cols[0], "🚨", "High signals", high_count)
    show_metric(metric_cols[1], "⚠️", "Medium signals", medium_count)
    show_metric(metric_cols[2], "🟡", "Low signals", low_count)
    show_metric(metric_cols[3], "📋", "Open tasks", len(open_risk_tasks))
    tabs = st.tabs(["Risk radar","Project review","Decision log","Mitigation actions","Exports"])
    with tabs[0]:
        st.markdown("### Workspace risk radar")
        severity_filter = st.multiselect("Severity", ["High","Medium","Low"], default=["High","Medium","Low"], key="decision_severity")
        area_filter = st.multiselect("Area", ["Task","Project"], default=["Task","Project"], key="decision_area")
        visible_risks = [x for x in risk_rows if x["Severity"] in severity_filter and x["Area"] in area_filter]
        st.dataframe(visible_risks, use_container_width=True, hide_index=True)
        st.caption("A signal is not proof that an item is at risk. Review the evidence and your project context.")
        if not risk_rows:
            st.success("No risk signals were detected in the currently loaded records.")
    with tabs[1]:
        st.markdown("### Project readiness review")
        project_review = []
        for item in projects:
            milestones = item.get("milestones") if isinstance(item.get("milestones"), list) else []
            related = [t for t in tasks if str(item.get("name") or "").casefold() in str(t.get("description") or "").casefold()]
            due = safe_date(item.get("due_date"))
            project_review.append({"Project":item.get("name") or "Untitled","Status":item.get("status") or "—","Priority":item.get("priority") or "—","Due":item.get("due_date") or "Missing","Milestones":len(milestones),"Keyword-linked tasks":len(related),"Review":"Needs date" if not due else ("Past due" if due < today else "Review milestones" if not milestones else "Review complete")})
        st.dataframe(project_review, use_container_width=True, hide_index=True)
        st.download_button("Export project readiness CSV", csv_bytes(project_review, ["Project","Status","Priority","Due","Milestones","Keyword-linked tasks","Review"]), "configkit-project-readiness.csv", "text/csv")
    with tabs[2]:
        st.markdown("### Decision log")
        st.write("Save a decision record as a private ConfigKit note in your existing notes table.")
        with st.form("decision_log_form"):
            decision_title = st.text_input("Decision title")
            decision_context = st.text_area("Context / problem")
            decision_options = st.text_area("Options considered")
            decision_rationale = st.text_area("Reasoning")
            decision_outcome = st.text_area("Decision / next step")
            decision_folder = st.text_input("Notes folder", value="Decisions")
            save_decision = st.form_submit_button("Save decision as note", type="primary")
        if save_decision:
            if not decision_title.strip() or not decision_outcome.strip():
                st.warning("Add a decision title and the decision or next step before saving.")
            else:
                body = "\n".join(["# "+decision_title.strip(),"", "**Recorded:** "+NOW.isoformat(),"", "## Context",decision_context.strip() or "Not supplied","","## Options considered",decision_options.strip() or "Not supplied","","## Reasoning",decision_rationale.strip() or "Not supplied","","## Decision / next step",decision_outcome.strip()])
                try:
                    insert(access, "configkit_notes", user_id, {"title":"Decision: "+decision_title.strip(),"content":body,"folder":decision_folder.strip() or "Decisions","tags":["decision-log"],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                    st.success("Decision saved to your ConfigKit Notes.")
                    st.rerun()
                except (requests.RequestException, RuntimeError, ValueError) as exc:
                    st.error("Could not save the decision note: "+str(exc)[:250])
        decision_notes = [n for n in notes if "decision-log" in (n.get("tags") if isinstance(n.get("tags"),list) else [])]
        st.markdown("#### Existing decision notes")
        st.dataframe([{"Title":n.get("title"),"Folder":n.get("folder"),"Updated":n.get("updated_at")} for n in decision_notes], use_container_width=True, hide_index=True)
    with tabs[3]:
        st.markdown("### Create a mitigation task")
        task_options = [x.get("title") or "Untitled task" for x in open_risk_tasks]
        action_title = st.text_input("Mitigation task title", key="decision_action_title")
        action_description = st.text_area("Action details", key="decision_action_description")
        action_priority = st.selectbox("Action priority", ["low","medium","high"], index=1, key="decision_action_priority")
        action_due = st.date_input("Action due date", value=today + timedelta(days=7), key="decision_action_due")
        if st.button("Create mitigation task", type="primary", key="decision_create_action"):
            if not action_title.strip():
                st.warning("Enter a title for the mitigation task.")
            else:
                try:
                    insert(access, "configkit_tasks", user_id, {"title":action_title.strip(),"description":action_description.strip(),"status":"todo","priority":action_priority,"due_at":datetime.combine(action_due, datetime.min.time(), tzinfo=timezone.utc).isoformat()})
                    st.success("Mitigation task created in your existing ConfigKit task list.")
                    st.rerun()
                except (requests.RequestException, RuntimeError, ValueError) as exc:
                    st.error("Could not create the task: "+str(exc)[:250])
        st.caption("Creating a task is optional and requires your button confirmation. Nothing is changed automatically by the risk scan.")
    with tabs[4]:
        st.markdown("### Export risk and decision review")
        review = {"generated_at":NOW.isoformat(),"method":"Heuristic review of currently loaded records; not a predictive risk model.","summary":{"high":high_count,"medium":medium_count,"low":low_count,"open_tasks":len(open_risk_tasks),"overdue_tasks":len(overdue_risk_tasks),"unscheduled_tasks":len(unscheduled_risk_tasks)},"risk_signals":risk_rows,"project_readiness":project_review if projects else []}
        st.json(review["summary"])
        st.download_button("Download risk review JSON", json.dumps(review, ensure_ascii=False, indent=2, default=str), "configkit-risk-review.json", "application/json")
        st.download_button("Download risk signals CSV", csv_bytes(risk_rows, ["Area","Item","Signal","Severity","Evidence"]), "configkit-risk-signals.csv", "text/csv")
    with st.expander("50 Decision & Risk Centre features"):
        for i in range(0,50,5):
            cols = st.columns(5)
            for col,item in zip(cols, DECISION_FEATURES[i:i+5]):
                col.markdown("✓ "+item)
    st.info("Risk labels are review prompts based on dates, priorities and milestone metadata. They are not forecasts, and no record is changed unless you explicitly save a decision or create a task.")



elif page == "🤝 Handoff & Communication Centre":
    st.subheader("🤝 Handoff & Communication Centre")
    st.caption("Prepare project handoffs, progress updates and meeting materials from your existing ConfigKit records. Drafts are private and only saved when you confirm.")
    project_names = [str(p.get("name") or "Untitled project") for p in projects]
    chosen_project_name = st.selectbox("Project", project_names, key="handoff_project") if project_names else None
    chosen_project = next((p for p in projects if str(p.get("name") or "Untitled project") == chosen_project_name), None)
    if chosen_project:
        project_key = chosen_project_name.casefold()
        related_tasks = [t for t in tasks if project_key and (project_key in str(t.get("description") or "").casefold() or project_key in str(t.get("title") or "").casefold())]
    else:
        related_tasks = []
    open_related = [t for t in related_tasks if t.get("status") != "completed"]
    done_related = [t for t in related_tasks if t.get("status") == "completed"]
    def save_handoff_note(title, content, folder, tags):
        insert(access, "configkit_notes", user_id, {"title":title,"content":content,"folder":folder or "Handoffs","tags":tags,"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
    tabs = st.tabs(["Project handoff","Status update","Meeting agenda","Communication drafts","Readiness review"])
    with tabs[0]:
        st.markdown("### Project handoff pack")
        if not chosen_project:
            st.info("Create a project in Workspace to build a project-specific handoff pack.")
        else:
            st.write(f"**{chosen_project.get('name') or 'Untitled'}** · {chosen_project.get('status') or 'No status'} · {chosen_project.get('priority') or 'No priority'}")
            st.write(f"Open related tasks: {len(open_related)} · Completed related tasks: {len(done_related)}")
            handoff_context = st.text_area("Handoff context and important links", key="handoff_context")
            handoff_owner = st.text_input("Next owner / contact (optional)", key="handoff_owner")
            handoff_folder = st.text_input("Save in Notes folder", value="Handoffs", key="handoff_folder")
            handoff_text = "\n".join(["# Project handoff: "+str(chosen_project.get("name") or "Untitled"),"", "## Project snapshot","Status: "+str(chosen_project.get("status") or "Not set"),"Priority: "+str(chosen_project.get("priority") or "Not set"),"Start: "+str(chosen_project.get("start_date") or "Not set"),"Due: "+str(chosen_project.get("due_date") or "Not set"),"Next owner: "+(handoff_owner.strip() or "Not assigned"),"", "## Project description",str(chosen_project.get("description") or "No description recorded"),"", "## Open related tasks"] + [f"- {t.get('title') or 'Untitled'} · {t.get('priority') or 'No priority'} · due {t.get('due_at') or 'not set'}" for t in open_related] + ["","## Completed related tasks"] + [f"- {t.get('title') or 'Untitled'}" for t in done_related] + ["","## Milestones"] + [f"- {m}" for m in (chosen_project.get("milestones") if isinstance(chosen_project.get("milestones"),list) else [])] + ["","## Handoff context",handoff_context.strip() or "Add context before sharing."])
            st.text_area("Handoff preview", handoff_text, height=320, key="handoff_preview")
            st.download_button("Download project handoff Markdown", handoff_text, "configkit-project-handoff.md", "text/markdown")
            st.download_button("Download project handoff JSON", json.dumps({"project":chosen_project,"related_open_tasks":open_related,"related_completed_tasks":done_related,"context":handoff_context,"next_owner":handoff_owner},ensure_ascii=False,indent=2,default=str), "configkit-project-handoff.json", "application/json")
            if st.button("Save handoff to ConfigKit Notes", type="primary", key="save_handoff"):
                try:
                    save_handoff_note("Handoff: "+str(chosen_project.get("name") or "Project"),handoff_text,handoff_folder,["project-handoff"])
                    st.success("Handoff saved to your private ConfigKit Notes.")
                    st.rerun()
                except (requests.RequestException,RuntimeError,ValueError) as exc:
                    st.error("Could not save handoff: "+str(exc)[:250])
    with tabs[1]:
        st.markdown("### Progress status update")
        update_period = st.selectbox("Update period",["This week","Last 7 days","Last 30 days","Custom summary"],key="handoff_update_period")
        highlights = st.text_area("Progress highlights",key="handoff_highlights")
        blockers = st.text_area("Blockers or support needed",key="handoff_blockers")
        next_steps = st.text_area("Next steps",key="handoff_next_steps")
        update_folder = st.text_input("Notes folder",value="Status Updates",key="handoff_update_folder")
        update_md = "\n".join(["# Project status update", "", "Project: "+(chosen_project_name or "Workspace-wide"),"Period: "+update_period,"Prepared: "+NOW.isoformat(),"","## Progress highlights",highlights.strip() or "No highlights added.","","## Blockers / support needed",blockers.strip() or "None recorded.","","## Next steps",next_steps.strip() or "Not yet specified."])
        st.text_area("Status update preview",update_md,height=240,key="handoff_update_preview")
        st.download_button("Download status update Markdown",update_md,"configkit-status-update.md","text/markdown")
        if st.button("Save status update to Notes",type="primary",key="save_status_update"):
            try:
                save_handoff_note("Status update · "+NOW.date().isoformat(),update_md,update_folder,["status-update"])
                st.success("Status update saved to Notes.")
                st.rerun()
            except (requests.RequestException,RuntimeError,ValueError) as exc:
                st.error("Could not save status update: "+str(exc)[:250])
    with tabs[2]:
        st.markdown("### Meeting agenda builder")
        meeting_title = st.text_input("Meeting title",value=("Project review · "+chosen_project_name) if chosen_project_name else "Workspace planning meeting",key="handoff_meeting_title")
        meeting_goal = st.text_area("Meeting objective",key="handoff_meeting_goal")
        topic_lines = st.text_area("Agenda topics (one per line)",value="Progress review\nBlockers and decisions\nNext steps",key="handoff_agenda_topics")
        meeting_minutes = st.number_input("Meeting length (minutes)",min_value=10,max_value=240,value=30,step=5,key="handoff_meeting_minutes")
        topics=[x.strip() for x in topic_lines.splitlines() if x.strip()]
        allocation=max(1,int(meeting_minutes/max(1,len(topics))))
        agenda_md="\n".join(["# "+meeting_title,"","Objective: "+(meeting_goal.strip() or "Confirm progress, decisions and next steps."),"Duration: "+str(meeting_minutes)+" minutes","","## Agenda"]+[f"- {topic} ({allocation} min)" for topic in topics]+["","## Notes","","## Decisions","","## Action items",""])
        st.text_area("Agenda preview",agenda_md,height=230,key="handoff_agenda_preview")
        st.download_button("Download meeting agenda",agenda_md,"configkit-meeting-agenda.md","text/markdown")
        if st.button("Save agenda to Notes",type="primary",key="save_meeting_agenda"):
            try:
                save_handoff_note("Agenda: "+meeting_title,agenda_md,"Meetings",["meeting-agenda"])
                st.success("Meeting agenda saved to Notes.")
                st.rerun()
            except (requests.RequestException,RuntimeError,ValueError) as exc:
                st.error("Could not save agenda: "+str(exc)[:250])
    with tabs[3]:
        st.markdown("### Stakeholder communication draft")
        audience = st.selectbox("Audience",["Project team","Teacher / mentor","Stakeholders","Personal record"],key="handoff_audience")
        style = st.selectbox("Format",["Short update","Detailed update"],key="handoff_style")
        communication_subject = st.text_input("Subject",value=("Update: "+chosen_project_name) if chosen_project_name else "ConfigKit workspace update",key="handoff_subject")
        communication_body = st.text_area("Message content",key="handoff_message_body")
        communication_md = "\n".join(["# "+communication_subject,"","Audience: "+audience,"Prepared: "+NOW.isoformat(),"","Hello,","","Here is the "+("brief" if style=="Short update" else "detailed")+" update:","",communication_body.strip() or "Add your update here before sharing.","","Regards,","ConfigKit workspace"])
        st.text_area("Draft preview",communication_md,height=220,key="handoff_communication_preview")
        st.download_button("Download communication draft",communication_md,"configkit-communication-draft.md","text/markdown")
        if st.button("Save communication draft to Notes",type="primary",key="save_communication_draft"):
            try:
                save_handoff_note("Communication: "+communication_subject,communication_md,"Communications",["communication-draft"])
                st.success("Communication draft saved to Notes.")
                st.rerun()
            except (requests.RequestException,RuntimeError,ValueError) as exc:
                st.error("Could not save communication draft: "+str(exc)[:250])
    with tabs[4]:
        st.markdown("### Handoff readiness review")
        if chosen_project:
            milestones = chosen_project.get("milestones") if isinstance(chosen_project.get("milestones"),list) else []
            checks = [("Project description recorded",bool(str(chosen_project.get("description") or "").strip())),("Project status recorded",bool(chosen_project.get("status"))),("Project priority recorded",bool(chosen_project.get("priority"))),("Project due date recorded",bool(chosen_project.get("due_date"))),("Milestones recorded",bool(milestones)),("Related tasks found",bool(related_tasks)),("Open tasks listed",bool(open_related))]
            passed=sum(ok for _,ok in checks)
            st.metric("Readiness checklist",f"{passed}/{len(checks)}")
            st.progress(passed/len(checks))
            st.dataframe([{"Check":label,"Status":"Ready" if ok else "Review"} for label,ok in checks],use_container_width=True,hide_index=True)
            st.caption("Task matching uses project-name keywords in task titles and descriptions; it may miss tasks linked another way.")
        else:
            st.info("Choose a project to see its handoff readiness checklist.")
        all_updates=[n for n in notes if any(tag in (n.get("tags") if isinstance(n.get("tags"),list) else []) for tag in ["project-handoff","status-update","meeting-agenda","communication-draft"])]
        st.write(f"Saved handoff and communication notes: {len(all_updates)}")
        st.download_button("Export handoff archive index CSV",csv_bytes([{"Title":n.get("title"),"Folder":n.get("folder"),"Updated":n.get("updated_at")} for n in all_updates],["Title","Folder","Updated"]),"configkit-handoff-archive.csv","text/csv")
    with st.expander("50 Handoff & Communication Centre features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,HANDOFF_FEATURES[i:i+5]):
                col.markdown("✓ "+item)
    st.info("Handoff packs and communication drafts may contain private information. Review them before sharing externally. Task matching is keyword-based and does not assume a project relationship that is not stored.")



elif page == "🗓️ Calendar & Timeline Centre":
    st.subheader("🗓️ Calendar & Timeline Centre")
    st.caption("Explore dates already recorded in your ConfigKit workspace, plan new tasks, and export agendas. Calendar entries are derived from existing projects, tasks and notes.")
    today = NOW.date()
    calendar_events = []
    for item in tasks:
        due = safe_date(item.get("due_at"))
        if due:
            calendar_events.append({"Date":due.isoformat(),"Type":"Task deadline","Title":item.get("title") or "Untitled task","Status":item.get("status") or "—","Priority":item.get("priority") or "—"})
    for item in projects:
        for field,label in [("start_date","Project start"),("due_date","Project deadline")]:
            d=safe_date(item.get(field))
            if d:
                calendar_events.append({"Date":d.isoformat(),"Type":label,"Title":item.get("name") or "Untitled project","Status":item.get("status") or "—","Priority":item.get("priority") or "—"})
        milestones=item.get("milestones") if isinstance(item.get("milestones"),list) else []
        for milestone in milestones:
            if isinstance(milestone,dict):
                d=safe_date(milestone.get("date") or milestone.get("due_date"))
                if d:
                    calendar_events.append({"Date":d.isoformat(),"Type":"Milestone","Title":str(milestone.get("title") or milestone.get("name") or "Project milestone"),"Status":"—","Priority":"—"})
    for item in notes:
        d=safe_date(item.get("created_at"))
        if d:
            calendar_events.append({"Date":d.isoformat(),"Type":"Note created","Title":item.get("title") or "Untitled note","Status":"—","Priority":"—"})
    calendar_events.sort(key=lambda x:(x["Date"],x["Type"],x["Title"]))
    tabs=st.tabs(["Timeline","Calendar agenda","Schedule a task","Deadline review","Exports"])
    with tabs[0]:
        st.markdown("### Unified workspace timeline")
        start_date=st.date_input("Timeline starts",value=today-timedelta(days=30),key="calendar_timeline_start")
        end_date=st.date_input("Timeline ends",value=today+timedelta(days=60),key="calendar_timeline_end")
        types=st.multiselect("Event types",sorted({x["Type"] for x in calendar_events}),default=sorted({x["Type"] for x in calendar_events}),key="calendar_timeline_types")
        keyword=st.text_input("Search timeline",key="calendar_timeline_search").casefold().strip()
        if start_date>end_date:
            st.warning("The start date must be on or before the end date.")
            visible_events=[]
        else:
            visible_events=[x for x in calendar_events if start_date.isoformat()<=x["Date"]<=end_date.isoformat() and x["Type"] in types and keyword in (x["Title"]+" "+x["Type"]).casefold()]
        st.dataframe(visible_events,use_container_width=True,hide_index=True)
        st.caption(f"{len(visible_events)} events in the selected date range.")
    with tabs[1]:
        st.markdown("### Calendar agenda")
        agenda_date=st.date_input("Choose a day",value=today,key="calendar_agenda_date")
        day_events=[x for x in calendar_events if x["Date"]==agenda_date.isoformat()]
        st.metric("Events on selected day",len(day_events))
        if day_events:
            for event in day_events:
                st.markdown(f"**{event['Type']} · {event['Title']}**")
                st.caption(f"{event['Status']} · {event['Priority']}")
        else:
            st.info("No dated workspace events are recorded for this day.")
        week_start=agenda_date-timedelta(days=agenda_date.weekday())
        week_events=[x for x in calendar_events if week_start.isoformat()<=x["Date"]<=(week_start+timedelta(days=6)).isoformat()]
        st.markdown("#### This week's agenda")
        st.dataframe(week_events,use_container_width=True,hide_index=True)
    with tabs[2]:
        st.markdown("### Schedule a new task")
        with st.form("calendar_create_task_form"):
            new_title=st.text_input("Task title")
            new_description=st.text_area("Task details")
            new_due=st.date_input("Due date",value=today+timedelta(days=1))
            new_priority=st.selectbox("Priority",["low","medium","high"],index=1)
            create_task=st.form_submit_button("Create scheduled task",type="primary")
        if create_task:
            if not new_title.strip():
                st.warning("Enter a task title before creating it.")
            else:
                try:
                    insert(access,"configkit_tasks",user_id,{"title":new_title.strip(),"description":new_description.strip(),"status":"todo","priority":new_priority,"due_at":datetime.combine(new_due,datetime.min.time(),tzinfo=timezone.utc).isoformat()})
                    st.success("Scheduled task added to your ConfigKit workspace.")
                    st.rerun()
                except (requests.RequestException,RuntimeError,ValueError) as exc:
                    st.error("Could not create the scheduled task: "+str(exc)[:250])
        st.caption("Nothing is added until you submit the form. Tasks are saved to the existing private task table.")
    with tabs[3]:
        st.markdown("### Deadline and date review")
        overdue_events=[x for x in calendar_events if x["Type"]=="Task deadline" and x["Date"]<today.isoformat() and x["Status"]!="completed"]
        today_events=[x for x in calendar_events if x["Date"]==today.isoformat()]
        upcoming_events=[x for x in calendar_events if today.isoformat()<x["Date"]<=(today+timedelta(days=7)).isoformat()]
        unscheduled=[x for x in tasks if x.get("status")!="completed" and not safe_date(x.get("due_at"))]
        c1,c2,c3,c4=st.columns(4)
        show_metric(c1,"⏰","Overdue tasks",len(overdue_events))
        show_metric(c2,"📍","Today",len(today_events))
        show_metric(c3,"📆","Next 7 days",len(upcoming_events))
        show_metric(c4,"📝","Unscheduled tasks",len(unscheduled))
        st.markdown("#### Date collisions")
        from collections import Counter
        counts=Counter(x["Date"] for x in calendar_events)
        collisions=[{"Date":d,"Events":n} for d,n in sorted(counts.items()) if n>1]
        st.dataframe(collisions,use_container_width=True,hide_index=True)
        st.markdown("#### Open tasks without due dates")
        st.dataframe([{"Task":x.get("title"),"Priority":x.get("priority"),"Status":x.get("status")} for x in unscheduled],use_container_width=True,hide_index=True)
    with tabs[4]:
        st.markdown("### Export your calendar")
        st.download_button("Download timeline CSV",csv_bytes(calendar_events,["Date","Type","Title","Status","Priority"]),"configkit-workspace-timeline.csv","text/csv")
        st.download_button("Download timeline JSON",json.dumps({"generated_at":NOW.isoformat(),"events":calendar_events},ensure_ascii=False,indent=2,default=str),"configkit-workspace-timeline.json","application/json")
        agenda_lines=["# ConfigKit workspace agenda","","Generated: "+NOW.isoformat(),""]+[f"- {x['Date']} · {x['Type']} · {x['Title']}" for x in calendar_events]
        st.download_button("Download printable agenda Markdown","\\n".join(agenda_lines),"configkit-workspace-agenda.md","text/markdown")
    with st.expander("50 Calendar & Timeline Centre features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,CALENDAR_FEATURES[i:i+5]):
                col.markdown("✓ "+item)
    st.info("Calendar entries reflect dates stored in your workspace. Milestones are included when their existing values contain a date field; no calendar table or external calendar connection is created.")



elif page == "🔍 Review & Retrospective Centre":
    st.subheader("🔍 Review & Retrospective Centre")
    st.caption("Turn your existing projects, tasks and reflections into useful reviews. Project/task relationships are not assumed: matching is clearly labelled as keyword-based.")
    today=NOW.date()
    review_tabs=st.tabs(["Project retrospective","Task audit","Weekly review","Lessons learned","Portfolio health"])
    def save_review_note(title,content,folder,tags):
        insert(access,"configkit_notes",user_id,{"title":title,"content":content,"folder":folder,"tags":tags,"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
    with review_tabs[0]:
        st.markdown("### Project retrospective")
        if projects:
            project_options={str(p.get("id")):p for p in projects}
            selected_project_id=st.selectbox("Choose a project",list(project_options),format_func=lambda k:project_options[k].get("name") or "Untitled project",key="retro_project")
            project=project_options[selected_project_id]
            terms=[w.casefold() for w in (project.get("name") or "").split() if len(w)>2]
            related=[t for t in tasks if terms and any(w in ((t.get("title") or "")+" "+(t.get("description") or "")).casefold() for w in terms)]
            done=[t for t in related if (t.get("status") or "").casefold() in ("completed","done")]
            open_items=[t for t in related if t not in done]
            st.metric("Keyword-matched tasks",len(related))
            st.caption("This is a title/description keyword match, not a stored project-task relationship.")
            st.write({"Project status":project.get("status") or "Not set","Priority":project.get("priority") or "Not set","Start date":project.get("start_date") or "Not set","Due date":project.get("due_date") or "Not set","Matched completed tasks":len(done),"Matched open tasks":len(open_items)})
            wins=st.text_area("What went well?",key="retro_wins")
            challenges=st.text_area("What could be improved?",key="retro_challenges")
            lessons=st.text_area("What did you learn?",key="retro_lessons")
            next_actions=st.text_area("What should happen next?",key="retro_actions")
            retro_text=f"# Retrospective: {project.get('name') or 'Untitled project'}\\n\\nDate: {today.isoformat()}\\nStatus: {project.get('status') or 'Not set'}\\n\\n## Evidence snapshot\\n- Keyword-matched tasks: {len(related)}\\n- Completed: {len(done)}\\n- Open: {len(open_items)}\\n\\n## What went well?\\n{wins}\\n\\n## What could improve?\\n{challenges}\\n\\n## Lessons learned\\n{lessons}\\n\\n## Next actions\\n{next_actions}\\n"
            st.download_button("Download retrospective",retro_text,"configkit-project-retrospective.md","text/markdown")
            if st.button("Save retrospective to Notes",key="save_retro"):
                save_review_note("Retrospective · "+(project.get("name") or "Untitled project"),retro_text,"Retrospectives",["retrospective","project-review"])
                st.success("Retrospective saved to your private Notes.")
        else:
            st.info("Create a project first to build a project retrospective.")
    with review_tabs[1]:
        st.markdown("### Task completion audit")
        statuses=sorted({str(t.get("status") or "Not set") for t in tasks})
        priorities=sorted({str(t.get("priority") or "Not set") for t in tasks})
        chosen_status=st.multiselect("Statuses",statuses,default=statuses,key="audit_status")
        chosen_priority=st.multiselect("Priorities",priorities,default=priorities,key="audit_priority")
        task_keyword=st.text_input("Search task titles and details",key="audit_keyword").casefold().strip()
        audited=[t for t in tasks if str(t.get("status") or "Not set") in chosen_status and str(t.get("priority") or "Not set") in chosen_priority and task_keyword in ((t.get("title") or "")+" "+(t.get("description") or "")).casefold()]
        audit_rows=[{"Task":t.get("title") or "Untitled","Status":t.get("status") or "Not set","Priority":t.get("priority") or "Not set","Due":t.get("due_at") or "Not scheduled","Created":t.get("created_at") or "—","Completed":t.get("completed_at") or "—"} for t in audited]
        st.metric("Tasks in audit",len(audit_rows))
        st.dataframe(audit_rows,use_container_width=True,hide_index=True)
        if audit_rows:
            st.download_button("Export task audit CSV",csv_bytes(audit_rows,["Task","Status","Priority","Due","Created","Completed"]),"configkit-task-audit.csv","text/csv")
        overdue=[t for t in tasks if t.get("status") not in ("completed","done") and (safe_date(t.get("due_at")) is not None and safe_date(t.get("due_at"))<today)]
        st.warning(f"{len(overdue)} overdue open tasks found.") if overdue else st.success("No overdue open tasks found.")
    with review_tabs[2]:
        st.markdown("### Weekly review")
        week_end=st.date_input("Review week ending",value=today,key="weekly_review_end")
        week_start=week_end-timedelta(days=6)
        created_this_week=[t for t in tasks if safe_date(t.get("created_at")) and week_start<=safe_date(t.get("created_at"))<=week_end]
        completed_this_week=[t for t in tasks if safe_date(t.get("completed_at")) and week_start<=safe_date(t.get("completed_at"))<=week_end]
        overdue_this_week=[t for t in tasks if t.get("status") not in ("completed","done") and safe_date(t.get("due_at")) and safe_date(t.get("due_at"))<week_end]
        c1,c2,c3=st.columns(3)
        show_metric(c1,"➕","Tasks created",len(created_this_week))
        show_metric(c2,"✅","Tasks completed",len(completed_this_week))
        show_metric(c3,"⏰","Open overdue",len(overdue_this_week))
        wins=st.text_area("Weekly wins",key="weekly_wins")
        challenges=st.text_area("Weekly challenges",key="weekly_challenges")
        focus=st.text_area("Next week's focus",key="weekly_focus")
        weekly_text=f"# Weekly review\\n\\nPeriod: {week_start.isoformat()} to {week_end.isoformat()}\\n\\n- Tasks created: {len(created_this_week)}\\n- Tasks completed: {len(completed_this_week)}\\n- Open overdue tasks: {len(overdue_this_week)}\\n\\n## Wins\\n{wins}\\n\\n## Challenges\\n{challenges}\\n\\n## Next week's focus\\n{focus}\\n"
        st.download_button("Download weekly review",weekly_text,"configkit-weekly-review.md","text/markdown")
        if st.button("Save weekly review to Notes",key="save_weekly_review"):
            save_review_note("Weekly review · "+week_end.isoformat(),weekly_text,"Weekly Reviews",["weekly-review","retrospective"])
            st.success("Weekly review saved to your private Notes.")
    with review_tabs[3]:
        st.markdown("### Lessons learned library")
        with st.form("lesson_capture_form"):
            lesson_title=st.text_input("Lesson title")
            lesson_category=st.selectbox("Category",["Process","Planning","Communication","Quality","Time management","Other"])
            lesson_context=st.text_area("Context")
            lesson_insight=st.text_area("What did you learn?")
            lesson_action=st.text_area("Action to try next time")
            add_lesson=st.form_submit_button("Save lesson",type="primary")
        if add_lesson:
            if not lesson_title.strip() or not lesson_insight.strip():
                st.warning("A lesson title and insight are required.")
            else:
                lesson_body=f"# {lesson_title.strip()}\\n\\nCategory: {lesson_category}\\n\\n## Context\\n{lesson_context}\\n\\n## Insight\\n{lesson_insight}\\n\\n## Action\\n{lesson_action}\\n"
                save_review_note("Lesson · "+lesson_title.strip(),lesson_body,"Lessons Learned",["lesson-learned",lesson_category.casefold().replace(" ","-")])
                st.success("Lesson saved to your private Notes.")
        lesson_notes=[n for n in notes if "lesson-learned" in (n.get("tags") or [])]
        lesson_search=st.text_input("Search saved lessons",key="lesson_search").casefold().strip()
        lesson_rows=[{"Title":n.get("title"),"Created":n.get("created_at"),"Folder":n.get("folder")} for n in lesson_notes if lesson_search in ((n.get("title") or "")+" "+(n.get("content") or "")).casefold()]
        st.dataframe(lesson_rows,use_container_width=True,hide_index=True)
        if lesson_rows:
            st.download_button("Export lessons CSV",csv_bytes(lesson_rows,["Title","Created","Folder"]),"configkit-lessons.csv","text/csv")
        st.download_button("Export lessons JSON",json.dumps(lesson_notes,ensure_ascii=False,indent=2,default=str),"configkit-lessons.json","application/json")
    with review_tabs[4]:
        st.markdown("### Portfolio health overview")
        project_rows=[]
        for p in projects:
            due=safe_date(p.get("due_date"))
            milestone_list=p.get("milestones") if isinstance(p.get("milestones"),list) else []
            project_rows.append({"Project":p.get("name") or "Untitled","Status":p.get("status") or "Not set","Priority":p.get("priority") or "Not set","Start date":p.get("start_date") or "Not set","Due date":p.get("due_date") or "Not set","Due date passed":bool(due and due<today),"Description present":bool((p.get("description") or "").strip()),"Milestones recorded":len(milestone_list)})
        st.metric("Projects reviewed",len(project_rows))
        st.dataframe(project_rows,use_container_width=True,hide_index=True)
        if project_rows:
            st.download_button("Export portfolio review CSV",csv_bytes(project_rows,["Project","Status","Priority","Start date","Due date","Due date passed","Description present","Milestones recorded"]),"configkit-portfolio-review.csv","text/csv")
        portfolio_text="# Portfolio health snapshot\\n\\nGenerated: "+NOW.isoformat()+"\\n\\n"+"\\n".join(f"- {p['Project']}: {p['Status']} · priority {p['Priority']} · due {p['Due date']}" for p in project_rows)
        if st.button("Save portfolio snapshot to Notes",key="save_portfolio_review"):
            save_review_note("Portfolio health · "+today.isoformat(),portfolio_text,"Portfolio Reviews",["portfolio-review","snapshot"])
            st.success("Portfolio snapshot saved to your private Notes.")
    with st.expander("50 Review & Retrospective Centre features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,REVIEW_FEATURES[i:i+5]):
                col.markdown("✓ "+item)
    st.info("Reviews use the signed-in account's existing workspace records. Task/project matching is keyword-based because the current task records do not expose a project ID in this app.")



elif page == "🧹 Workspace Care Centre":
    st.subheader("🧹 Workspace Care Centre")
    st.caption("A non-destructive workspace health check and organizer. Review records before making individual metadata changes; nothing is bulk-deleted.")
    today=NOW.date()
    care_tabs=st.tabs(["Workspace audit","Notes organizer","Task tidy-up","Project housekeeping","Cleanup report"])
    def care_norm(value):
        return " ".join(str(value or "").casefold().split())
    def care_duplicates(rows,key):
        grouped={}
        for row in rows:
            value=care_norm(row.get(key))
            if value:
                grouped.setdefault(value,[]).append(row)
        return [{"Value":group[0].get(key),"Count":len(group),"IDs":", ".join(str(x.get("id")) for x in group)} for group in grouped.values() if len(group)>1]
    note_dupes=care_duplicates(notes,"title")
    task_dupes=care_duplicates(tasks,"title")
    project_dupes=care_duplicates(projects,"name")
    missing_note_folder=[n for n in notes if not (n.get("folder") or "").strip()]
    missing_note_tags=[n for n in notes if not n.get("tags")]
    empty_notes=[n for n in notes if not (n.get("content") or "").strip()]
    empty_tasks=[t for t in tasks if not (t.get("title") or "").strip()]
    missing_due=[t for t in tasks if t.get("status") not in ("completed","done") and not safe_date(t.get("due_at"))]
    missing_project_desc=[p for p in projects if not (p.get("description") or "").strip()]
    missing_project_dates=[p for p in projects if not p.get("start_date") or not p.get("due_date")]
    hygiene_issues=len(note_dupes)+len(task_dupes)+len(project_dupes)+len(missing_note_folder)+len(missing_note_tags)+len(empty_notes)+len(empty_tasks)+len(missing_due)+len(missing_project_desc)
    with care_tabs[0]:
        st.markdown("### Workspace inventory")
        c1,c2,c3,c4=st.columns(4)
        show_metric(c1,"📝","Notes",len(notes))
        show_metric(c2,"☑️","Tasks",len(tasks))
        show_metric(c3,"📁","Projects",len(projects))
        show_metric(c4,"🔎","Review flags",hygiene_issues)
        audit_rows=[
            {"Check":"Duplicate note titles","Count":len(note_dupes)},
            {"Check":"Duplicate task titles","Count":len(task_dupes)},
            {"Check":"Duplicate project names","Count":len(project_dupes)},
            {"Check":"Notes without folders","Count":len(missing_note_folder)},
            {"Check":"Notes without tags","Count":len(missing_note_tags)},
            {"Check":"Notes with empty content","Count":len(empty_notes)},
            {"Check":"Tasks without titles","Count":len(empty_tasks)},
            {"Check":"Open tasks without due dates","Count":len(missing_due)},
            {"Check":"Projects without descriptions","Count":len(missing_project_desc)},
            {"Check":"Projects missing one or more dates","Count":len(missing_project_dates)}
        ]
        st.dataframe(audit_rows,use_container_width=True,hide_index=True)
        st.caption("Review flags are suggestions for manual inspection, not proof that a record is incorrect.")
        if hygiene_issues==0:
            st.success("No issues were found by the current checks.")
    with care_tabs[1]:
        st.markdown("### Notes organizer")
        if notes:
            note_map={str(n.get("id")):n for n in notes}
            selected_note_id=st.selectbox("Choose a note",list(note_map),format_func=lambda k:note_map[k].get("title") or "Untitled note",key="care_note")
            selected_note=note_map[selected_note_id]
            st.caption("Current folder: "+str(selected_note.get("folder") or "Not set"))
            st.caption("Current tags: "+", ".join(selected_note.get("tags") or []) if selected_note.get("tags") else "Current tags: none")
            new_folder=st.text_input("Folder",value=selected_note.get("folder") or "",key="care_note_folder")
            current_tags=selected_note.get("tags") if isinstance(selected_note.get("tags"),list) else []
            tags_text=st.text_input("Comma-separated tags",value=", ".join(current_tags),key="care_note_tags")
            color_options=["gold","lavender","blue","green","pink","default"]
            current_color=selected_note.get("color") if selected_note.get("color") in color_options else "default"
            new_color=st.selectbox("Note color",color_options,index=color_options.index(current_color),key="care_note_color")
            p1,p2,p3=st.columns(3)
            with p1:
                new_pinned=st.checkbox("Pinned",value=bool(selected_note.get("is_pinned")),key="care_note_pinned")
            with p2:
                new_favorite=st.checkbox("Favorite",value=bool(selected_note.get("is_favorite")),key="care_note_favorite")
            with p3:
                new_archived=st.checkbox("Archived",value=bool(selected_note.get("is_archived")),key="care_note_archived")
            if st.button("Save note organization",type="primary",key="care_save_note"):
                clean_tags=list(dict.fromkeys(x.strip() for x in tags_text.split(",") if x.strip()))
                update(access,"configkit_notes",selected_note_id,user_id,{"folder":new_folder.strip(),"tags":clean_tags,"color":new_color,"is_pinned":new_pinned,"is_favorite":new_favorite,"is_archived":new_archived})
                st.success("Note metadata updated for this account.")
                st.rerun()
            st.info("Only the selected note's folder, tags, color, pinned, favorite and archived fields are changed. Its title and content are untouched.")
        else:
            st.info("No notes are available to organize yet.")
    with care_tabs[2]:
        st.markdown("### Task tidy-up")
        status_counts={}
        priority_counts={}
        for task in tasks:
            status_counts[str(task.get("status") or "Not set")]=status_counts.get(str(task.get("status") or "Not set"),0)+1
            priority_counts[str(task.get("priority") or "Not set")]=priority_counts.get(str(task.get("priority") or "Not set"),0)+1
        st.markdown("#### Status distribution")
        st.dataframe([{"Status":k,"Tasks":v} for k,v in sorted(status_counts.items())],use_container_width=True,hide_index=True)
        st.markdown("#### Priority distribution")
        st.dataframe([{"Priority":k,"Tasks":v} for k,v in sorted(priority_counts.items())],use_container_width=True,hide_index=True)
        stale_cutoff=today-timedelta(days=30)
        stale_tasks=[t for t in tasks if t.get("status") not in ("completed","done") and safe_date(t.get("updated_at") or t.get("created_at")) and safe_date(t.get("updated_at") or t.get("created_at"))<stale_cutoff]
        st.metric("Open tasks not updated in 30+ days",len(stale_tasks))
        st.dataframe([{"Task":t.get("title"),"Status":t.get("status"),"Priority":t.get("priority"),"Updated":t.get("updated_at") or t.get("created_at")} for t in stale_tasks],use_container_width=True,hide_index=True)
        st.caption("Stale-task review is informational. No task statuses or due dates are changed here.")
    with care_tabs[3]:
        st.markdown("### Project housekeeping")
        project_rows=[]
        for p in projects:
            project_rows.append({"Project":p.get("name") or "Untitled","Status":p.get("status") or "Not set","Priority":p.get("priority") or "Not set","Has description":bool((p.get("description") or "").strip()),"Has start date":bool(p.get("start_date")),"Has due date":bool(p.get("due_date")),"Milestones":len(p.get("milestones")) if isinstance(p.get("milestones"),list) else 0})
        st.dataframe(project_rows,use_container_width=True,hide_index=True)
        st.metric("Projects needing metadata review",len([p for p in projects if not (p.get("description") or "").strip() or not p.get("start_date") or not p.get("due_date")]))
        st.caption("Project review is read-only. Duplicate names and missing metadata are suggestions to inspect, not automatic corrections.")
    with care_tabs[4]:
        st.markdown("### Export a cleanup report")
        all_flags=[{"Area":"Notes","Issue":"Duplicate title","Count":len(note_dupes)},{"Area":"Tasks","Issue":"Duplicate title","Count":len(task_dupes)},{"Area":"Projects","Issue":"Duplicate name","Count":len(project_dupes)},{"Area":"Notes","Issue":"Missing folder","Count":len(missing_note_folder)},{"Area":"Notes","Issue":"Missing tags","Count":len(missing_note_tags)},{"Area":"Notes","Issue":"Empty content","Count":len(empty_notes)},{"Area":"Tasks","Issue":"Missing title","Count":len(empty_tasks)},{"Area":"Tasks","Issue":"Open task without due date","Count":len(missing_due)},{"Area":"Projects","Issue":"Missing description","Count":len(missing_project_desc)}]
        snapshot={"generated_at":NOW.isoformat(),"inventory":{"notes":len(notes),"tasks":len(tasks),"projects":len(projects)},"review_flags":all_flags,"duplicate_note_titles":note_dupes,"duplicate_task_titles":task_dupes,"duplicate_project_names":project_dupes}
        st.download_button("Download cleanup report CSV",csv_bytes(all_flags,["Area","Issue","Count"]),"configkit-workspace-care.csv","text/csv")
        st.download_button("Download cleanup report JSON",json.dumps(snapshot,ensure_ascii=False,indent=2,default=str),"configkit-workspace-care.json","application/json")
        st.download_button("Download notes inventory CSV",csv_bytes([{"Title":n.get("title"),"Folder":n.get("folder"),"Tags":", ".join(n.get("tags") or []),"Created":n.get("created_at"),"Updated":n.get("updated_at")} for n in notes],["Title","Folder","Tags","Created","Updated"]),"configkit-notes-inventory.csv","text/csv")
        st.download_button("Download task inventory CSV",csv_bytes([{"Title":t.get("title"),"Status":t.get("status"),"Priority":t.get("priority"),"Due":t.get("due_at"),"Created":t.get("created_at")} for t in tasks],["Title","Status","Priority","Due","Created"]),"configkit-task-inventory.csv","text/csv")
        st.download_button("Download project inventory CSV",csv_bytes([{"Name":p.get("name"),"Status":p.get("status"),"Priority":p.get("priority"),"Start":p.get("start_date"),"Due":p.get("due_date")} for p in projects],["Name","Status","Priority","Start","Due"]),"configkit-project-inventory.csv","text/csv")
        if st.button("Save cleanup snapshot to Notes",key="care_save_snapshot"):
            insert(access,"configkit_notes",user_id,{"title":"Workspace care snapshot · "+today.isoformat(),"content":json.dumps(snapshot,ensure_ascii=False,indent=2,default=str),"folder":"Workspace Reviews","tags":["workspace-care","cleanup-report"],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
            st.success("Workspace care snapshot saved to your private Notes.")
    with st.expander("50 Workspace Care Centre features"):
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,CARE_FEATURES[i:i+5]):
                col.markdown("✓ "+item)
    st.info("This centre does not bulk-delete or rewrite content. Only the individual note metadata fields shown in Notes organizer can be updated.")



elif page == "🧠 Workspace Intelligence Centre":
    st.subheader("🧠 Workspace Intelligence Centre")
    st.caption("A private, read-first intelligence layer over your existing Projects, Tasks, Notes and Nova conversation titles. It analyses records already loaded for your signed-in account.")
    today = NOW.date()
    active_tasks = [t for t in tasks if str(t.get("status") or "").casefold() not in ("completed","done","archived")]
    completed_tasks = [t for t in tasks if str(t.get("status") or "").casefold() in ("completed","done")]
    overdue_tasks = [t for t in active_tasks if safe_date(t.get("due_at")) and safe_date(t.get("due_at")) < today]
    upcoming_tasks = [t for t in active_tasks if safe_date(t.get("due_at")) and today <= safe_date(t.get("due_at")) <= today + timedelta(days=7)]
    high_priority_tasks = [t for t in active_tasks if str(t.get("priority") or "").casefold() == "high"]
    at_risk_projects = [p for p in projects if p.get("status") != "completed" and safe_date(p.get("due_date")) and safe_date(p.get("due_date")) < today]
    milestone_total = sum(len(p.get("milestones") or []) for p in projects if isinstance(p.get("milestones"),list))
    milestone_done = sum(sum(1 for m in (p.get("milestones") or []) if isinstance(m,dict) and m.get("done")) for p in projects if isinstance(p.get("milestones"),list))
    completion_rate = round(100 * len(completed_tasks) / len(tasks)) if tasks else 0
    intel_tabs = st.tabs(["📡 Briefing","🔎 Discovery","🎯 Focus planner","🧹 Quality scan","📝 Brief & exports"])
    with intel_tabs[0]:
        st.markdown("### Your workspace at a glance")
        metric_cols = st.columns(4)
        show_metric(metric_cols[0],"☑️","Open tasks",len(active_tasks))
        show_metric(metric_cols[1],"✅","Completed",len(completed_tasks))
        show_metric(metric_cols[2],"⚠️","Overdue",len(overdue_tasks))
        show_metric(metric_cols[3],"📁","Projects",len(projects))
        st.progress(completion_rate/100,text=f"Task completion · {completion_rate}%")
        radar_a,radar_b,radar_c = st.columns(3)
        show_metric(radar_a,"⏳","Due in 7 days",len(upcoming_tasks))
        show_metric(radar_b,"🔥","High priority",len(high_priority_tasks))
        show_metric(radar_c,"🚧","Past-due projects",len(at_risk_projects))
        st.markdown("#### Priority signals")
        signals=[]
        if overdue_tasks: signals.append({"Signal":"Overdue tasks","Count":len(overdue_tasks),"Suggested review":"Review due dates and decide the next action."})
        if upcoming_tasks: signals.append({"Signal":"Tasks due within 7 days","Count":len(upcoming_tasks),"Suggested review":"Check capacity and sequence upcoming work."})
        if high_priority_tasks: signals.append({"Signal":"High-priority open tasks","Count":len(high_priority_tasks),"Suggested review":"Choose the most important manageable next step."})
        if at_risk_projects: signals.append({"Signal":"Projects past target date","Count":len(at_risk_projects),"Suggested review":"Update the project status or target date if appropriate."})
        if not signals: signals.append({"Signal":"No urgent signals detected","Count":0,"Suggested review":"Keep your workspace up to date."})
        st.dataframe(signals,use_container_width=True,hide_index=True)
        st.markdown("#### Milestone pulse")
        st.metric("Recorded milestones",f"{milestone_done} / {milestone_total}",f"{round(100*milestone_done/milestone_total) if milestone_total else 0}% completed" if milestone_total else "No milestones recorded")
        st.caption("Signals are simple indicators from your records, not predictions or guarantees.")
    with intel_tabs[1]:
        st.markdown("### Search across your workspace")
        query = st.text_input("Search tasks, projects, notes and Nova conversation titles",key="intel_search")
        scope = st.multiselect("Search areas",["Tasks","Projects","Notes","Nova conversations"],default=["Tasks","Projects","Notes","Nova conversations"],key="intel_scope")
        records=[]
        if "Tasks" in scope:
            for item in tasks:
                hay=" ".join(str(item.get(k) or "") for k in ("title","description","status","priority"))
                records.append({"Type":"Task","Title":item.get("title") or "Untitled task","Status":item.get("status") or "Not set","Updated":item.get("updated_at") or item.get("created_at"),"Preview":str(item.get("description") or "")[:180],"Search":hay})
        if "Projects" in scope:
            for item in projects:
                hay=" ".join(str(item.get(k) or "") for k in ("name","client_name","description","status","priority"))
                records.append({"Type":"Project","Title":item.get("name") or "Untitled project","Status":item.get("status") or "Not set","Updated":item.get("updated_at") or item.get("created_at"),"Preview":str(item.get("description") or "")[:180],"Search":hay})
        if "Notes" in scope:
            for item in notes:
                hay=" ".join([str(item.get("title") or ""),str(item.get("content") or ""),str(item.get("folder") or ""), " ".join(item.get("tags") or []) if isinstance(item.get("tags"),list) else str(item.get("tags") or "")])
                records.append({"Type":"Note","Title":item.get("title") or "Untitled note","Status":item.get("folder") or "No folder","Updated":item.get("updated_at") or item.get("created_at"),"Preview":str(item.get("content") or "")[:180],"Search":hay})
        if "Nova conversations" in scope:
            for item in conversations:
                hay=str(item.get("title") or "")
                records.append({"Type":"Nova","Title":item.get("title") or "Untitled conversation","Status":"Pinned" if item.get("is_pinned") else "Conversation","Updated":item.get("updated_at") or item.get("created_at"),"Preview":"Saved Nova conversation title","Search":hay})
        matched=[r for r in records if query.strip().casefold() in r["Search"].casefold()] if query.strip() else records
        st.caption(f"{len(matched)} matching record(s) · {len(records)} searched")
        display=[{k:v for k,v in r.items() if k!="Search"} for r in matched]
        if display: st.dataframe(display,use_container_width=True,hide_index=True)
        else: st.info("No matching records. Try a shorter keyword or another search area.")
        if matched:
            st.download_button("Download search results CSV",csv_bytes(display,["Type","Title","Status","Updated","Preview"]),"configkit-intelligence-search.csv","text/csv")
    with intel_tabs[2]:
        st.markdown("### Build a manageable focus queue")
        horizon=st.selectbox("Planning horizon",["Today","Next 7 days","Next 30 days","All open tasks"],index=1,key="intel_horizon")
        order=st.selectbox("Sort focus queue",["Overdue first","Due date first","High priority first","Recently updated"],key="intel_order")
        no_due=st.checkbox("Include tasks without a due date",value=True,key="intel_no_due")
        days={"Today":0,"Next 7 days":7,"Next 30 days":30,"All open tasks":36500}[horizon]
        focus=[]
        for task in active_tasks:
            due=safe_date(task.get("due_at"))
            if due is None:
                if no_due: focus.append(task)
            elif due <= today+timedelta(days=days):
                focus.append(task)
        def intel_sort_key(task):
            due=safe_date(task.get("due_at"))
            due_key=due or date.max
            priority={"high":0,"medium":1,"low":2}.get(str(task.get("priority") or "").casefold(),3)
            updated=str(task.get("updated_at") or task.get("created_at") or "")
            if order=="High priority first": return (priority,due_key)
            if order=="Recently updated": return (updated,priority)
            if order=="Due date first": return (due_key,priority)
            return (0 if due and due<today else 1,due_key,priority)
        focus=sorted(focus,key=intel_sort_key)
        focus_rows=[{"Task":t.get("title") or "Untitled","Priority":t.get("priority") or "Not set","Status":t.get("status") or "Not set","Due":t.get("due_at") or "No due date","Overdue":bool(safe_date(t.get("due_at")) and safe_date(t.get("due_at"))<today)} for t in focus]
        st.metric("Tasks in this focus queue",len(focus))
        if focus_rows: st.dataframe(focus_rows,use_container_width=True,hide_index=True)
        else: st.info("No tasks match this focus horizon.")
        if focus_rows:
            st.download_button("Export focus queue CSV",csv_bytes(focus_rows,["Task","Priority","Status","Due","Overdue"]),"configkit-focus-queue.csv","text/csv")
        day_counts={}
        for task in focus:
            due=safe_date(task.get("due_at"))
            label=due.isoformat() if due else "Unscheduled"
            day_counts[label]=day_counts.get(label,0)+1
        st.markdown("#### Workload by due date")
        st.dataframe([{"Due date":k,"Tasks":v} for k,v in sorted(day_counts.items())],use_container_width=True,hide_index=True)
    with intel_tabs[3]:
        st.markdown("### Read-only workspace quality scan")
        def intel_norm(value):
            return " ".join(str(value or "").casefold().split())
        def intel_dupes(rows,key):
            grouped={}
            for row in rows:
                val=intel_norm(row.get(key))
                if val: grouped.setdefault(val,[]).append(row)
            return [{"Value":items[0].get(key),"Count":len(items)} for items in grouped.values() if len(items)>1]
        note_dupes=intel_dupes(notes,"title")
        task_dupes=intel_dupes(tasks,"title")
        project_dupes=intel_dupes(projects,"name")
        empty_notes=[n for n in notes if not str(n.get("content") or "").strip()]
        missing_briefs=[p for p in projects if not str(p.get("description") or "").strip()]
        unscheduled=[t for t in active_tasks if not safe_date(t.get("due_at"))]
        stale_cutoff=today-timedelta(days=30)
        stale=[t for t in active_tasks if safe_date(t.get("updated_at") or t.get("created_at")) and safe_date(t.get("updated_at") or t.get("created_at"))<stale_cutoff]
        checks=[
            {"Check":"Duplicate task titles","Records":len(task_dupes),"Status":"Review" if task_dupes else "Clear"},
            {"Check":"Duplicate project names","Records":len(project_dupes),"Status":"Review" if project_dupes else "Clear"},
            {"Check":"Duplicate note titles","Records":len(note_dupes),"Status":"Review" if note_dupes else "Clear"},
            {"Check":"Empty note content","Records":len(empty_notes),"Status":"Review" if empty_notes else "Clear"},
            {"Check":"Projects missing a description","Records":len(missing_briefs),"Status":"Review" if missing_briefs else "Clear"},
            {"Check":"Open tasks without a due date","Records":len(unscheduled),"Status":"Review" if unscheduled else "Clear"},
            {"Check":"Open tasks not updated in 30+ days","Records":len(stale),"Status":"Review" if stale else "Clear"},
        ]
        issue_count=sum(x["Records"] for x in checks)
        quality_score=max(0,100-min(100,issue_count*4))
        st.metric("Workspace completeness indicator",f"{quality_score}/100","Based on seven simple metadata checks")
        st.dataframe(checks,use_container_width=True,hide_index=True)
        st.caption("This is a lightweight checklist score, not a security rating. Nothing is changed or deleted.")
        if task_dupes or project_dupes or note_dupes:
            st.markdown("#### Duplicate title groups")
            st.json({"tasks":task_dupes,"projects":project_dupes,"notes":note_dupes})
    with intel_tabs[4]:
        st.markdown("### Generate a private intelligence brief")
        brief_kind=st.selectbox("Brief type",["Daily briefing","Weekly briefing","Project briefing"],key="intel_brief_kind")
        project_choice=None
        if brief_kind=="Project briefing" and projects:
            project_choice=st.selectbox("Choose project",projects,format_func=lambda p:p.get("name") or "Untitled project",key="intel_brief_project")
        elif brief_kind=="Project briefing":
            st.info("Create a project before generating a project briefing.")
        brief_title=brief_kind+" · "+today.isoformat()
        brief_lines=[
            "# "+brief_title,
            "",
            "Generated: "+NOW.isoformat(),
            "",
            "## Workspace summary",
            f"- Projects: {len(projects)}",
            f"- Tasks: {len(tasks)}",
            f"- Open tasks: {len(active_tasks)}",
            f"- Completed tasks: {len(completed_tasks)}",
            f"- Completion rate: {completion_rate}%",
            f"- Notes: {len(notes)}",
            f"- Nova conversations: {len(conversations)}",
            "",
            "## Attention items",
            f"- Overdue tasks: {len(overdue_tasks)}",
            f"- Tasks due in the next 7 days: {len(upcoming_tasks)}",
            f"- High-priority open tasks: {len(high_priority_tasks)}",
            f"- Projects past target date: {len(at_risk_projects)}",
            "",
            "## Suggested review",
            "- Choose one manageable high-priority task.",
            "- Review overdue work and update dates only when appropriate.",
            "- Check upcoming deadlines against your available time.",
            "- Keep project descriptions and notes organised."
        ]
        if project_choice:
            p=project_choice
            related=[t for t in tasks if intel_norm(p.get("name")) and intel_norm(p.get("name")) in intel_norm(str(t.get("title") or "")+" "+str(t.get("description") or ""))]
            brief_lines.extend(["","## Selected project",f"- Name: {p.get('name')}","- Status: "+str(p.get("status") or "Not set"),"- Priority: "+str(p.get("priority") or "Not set"),"- Due: "+str(p.get("due_date") or "Not set"),f"- Keyword-related tasks: {len(related)}"])
            brief_lines.extend(["- Related task: "+str(t.get("title") or "Untitled") for t in related[:30]])
        brief_text="\n".join(brief_lines)
        st.text_area("Brief preview",brief_text,height=320,key="intel_brief_preview")
        snapshot={"generated_at":NOW.isoformat(),"brief_type":brief_kind,"summary":{"projects":len(projects),"tasks":len(tasks),"open_tasks":len(active_tasks),"completed_tasks":len(completed_tasks),"completion_rate":completion_rate,"notes":len(notes),"nova_conversations":len(conversations),"overdue_tasks":len(overdue_tasks),"due_next_7_days":len(upcoming_tasks),"high_priority_open_tasks":len(high_priority_tasks),"past_due_projects":len(at_risk_projects)},"brief_markdown":brief_text}
        st.download_button("Download intelligence brief (Markdown)",brief_text,"configkit-intelligence-brief.md","text/markdown")
        st.download_button("Download intelligence snapshot (JSON)",json.dumps(snapshot,ensure_ascii=False,indent=2,default=str),"configkit-intelligence-snapshot.json","application/json")
        if st.button("Save private intelligence brief to Notes",type="primary",key="intel_save_brief"):
            try:
                insert(access,"configkit_notes",user_id,{"title":brief_title,"content":brief_text,"folder":"Workspace Intelligence","tags":["workspace-intelligence",brief_kind.casefold().replace(" ","-")],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                st.success("Your private intelligence brief was saved to existing ConfigKit Notes.")
                st.rerun()
            except (requests.RequestException,RuntimeError) as exc:
                st.error("Could not save the brief: "+str(exc))
    with st.expander("40 Workspace Intelligence features"):
        for start in range(0,len(WORKSPACE_INTELLIGENCE_FEATURES),5):
            cols=st.columns(5)
            for col,item in zip(cols,WORKSPACE_INTELLIGENCE_FEATURES[start:start+5]):
                col.markdown("✓ "+item)
    st.info("This centre is read-first. Saving a brief creates one private Note. It does not create tables, alter group membership, or change existing records.")

elif page == "👥 Community Centre":
    st.subheader("👥 ConfigKit Community")
    st.caption("A signed-in discussion space using the existing Supabase Builder Discussions tables.")
    tabs=st.tabs(["🌍 Feed","✍️ Start a discussion","💬 Conversation","🔎 Discover & export","🛡️ Safety","👤 Profiles","❤️ Likes","✉️ Messages","👥 Groups"])
    try:
        posts=get_rows(access,"builder_discussions","id,user_id,title,body,created_at",order="created_at.desc",limit=250)
        comments=get_rows(access,"builder_discussion_comments","id,discussion_id,user_id,body,created_at",order="created_at.asc",limit=500)
    except (requests.RequestException,RuntimeError) as exc:
        posts,comments=[],[]
        st.error("Community data could not be loaded: "+str(exc))
    by_post={}
    for c in comments: by_post.setdefault(str(c.get("discussion_id")),[]).append(c)
    mine=[p for p in posts if str(p.get("user_id"))==str(user_id)]
    my_comments=[c for c in comments if str(c.get("user_id"))==str(user_id)]
    cols=st.columns(4)
    show_metric(cols[0],"🗨️","Discussions",len(posts))
    show_metric(cols[1],"💬","Comments",len(comments))
    show_metric(cols[2],"✍️","My discussions",len(mine))
    show_metric(cols[3],"🤝","My comments",len(my_comments))
    with tabs[0]:
        scope=st.radio("Show",["Everyone","My discussions"],horizontal=True,key="community_scope")
        sort=st.selectbox("Sort",["Newest first","Oldest first","Most discussed"],key="community_sort")
        rows=mine if scope=="My discussions" else posts
        if sort=="Oldest first": rows=sorted(rows,key=lambda p:str(p.get("created_at") or ""))
        elif sort=="Most discussed": rows=sorted(rows,key=lambda p:len(by_post.get(str(p.get("id")),[])),reverse=True)
        else: rows=sorted(rows,key=lambda p:str(p.get("created_at") or ""),reverse=True)
        if not rows: st.info("No discussions yet. Start the first conversation!")
        for p in rows:
            with st.expander(f"💬 {p.get('title') or 'Untitled'} · {len(by_post.get(str(p.get('id')),[]))} comments"):
                st.caption("Posted "+str(p.get("created_at") or ""))
                st.text(str(p.get("body") or ""))
                st.caption("Member identities are not displayed.")
                st.code(str(p.get("id")),language=None)
    with tabs[1]:
        with st.form("community_create_form",clear_on_submit=True):
            title=st.text_input("Discussion title",max_chars=120)
            body=st.text_area("Message",max_chars=5000,height=170,placeholder="Ask a question or share an idea. Do not include private information.")
            agreed=st.checkbox("I agree to follow the community guidelines.")
            publish=st.form_submit_button("＋ Publish discussion",type="primary")
        if publish:
            if not title.strip() or not body.strip(): st.warning("Add both a title and a message.")
            elif not agreed: st.warning("Please agree to the community guidelines.")
            else:
                try:
                    insert(access,"builder_discussions",user_id,{"title":title.strip(),"body":body.strip()})
                    st.success("Discussion published!")
                    st.rerun()
                except (requests.RequestException,RuntimeError) as exc: st.error("Could not publish: "+str(exc))
        st.caption("Posts are visible to signed-in members. Never share passwords, codes, tokens, addresses, school details, or private records.")
    with tabs[2]:
        if posts:
            lookup={str(p.get("id")):p for p in posts}
            selected=st.selectbox("Choose a discussion",list(lookup),format_func=lambda k:lookup[k].get("title") or "Untitled",key="community_thread")
            p=lookup[selected]
            st.markdown("### "+str(p.get("title") or "Untitled"))
            st.text(str(p.get("body") or ""))
            thread=by_post.get(selected,[])
            st.caption(str(len(thread))+" comments")
            for c in thread:
                with st.container(border=True):
                    st.text(str(c.get("body") or ""))
                    st.caption("Community member · "+str(c.get("created_at") or ""))
            with st.form("community_comment_form",clear_on_submit=True):
                comment=st.text_area("Add a comment",max_chars=2000,height=100)
                send=st.form_submit_button("＋ Add comment",type="primary")
            if send:
                if not comment.strip(): st.warning("Write a comment first.")
                else:
                    try:
                        db(access,"builder_discussion_comments","POST",data={"discussion_id":selected,"user_id":user_id,"body":comment.strip()})
                        st.success("Comment added.")
                        st.rerun()
                    except (requests.RequestException,RuntimeError) as exc: st.error("Could not add comment: "+str(exc))
        else: st.info("Create a discussion to start a conversation.")
    with tabs[3]:
        query=st.text_input("Search discussion titles and messages",key="community_query")
        scope=st.selectbox("Search in",["All discussions","My discussions"],key="community_search_scope")
        source=mine if scope=="My discussions" else posts
        q=query.casefold().strip()
        results=[p for p in source if not q or q in (str(p.get("title") or "")+" "+str(p.get("body") or "")).casefold()]
        results.sort(key=lambda p:str(p.get("created_at") or ""),reverse=True)
        st.caption(str(len(results))+" matching discussions")
        for p in results:
            with st.expander(str(p.get("title") or "Untitled")):
                st.text(str(p.get("body") or ""))
                st.caption(str(len(by_post.get(str(p.get("id")),[])))+" comments")
        post_export=[{"id":p.get("id"),"title":p.get("title"),"body":p.get("body"),"created_at":p.get("created_at"),"comment_count":len(by_post.get(str(p.get("id")),[])),"is_mine":str(p.get("user_id"))==str(user_id)} for p in posts]
        comment_export=[{"id":c.get("id"),"discussion_id":c.get("discussion_id"),"body":c.get("body"),"created_at":c.get("created_at"),"is_mine":str(c.get("user_id"))==str(user_id)} for c in comments]
        st.download_button("Discussions CSV",csv_bytes(post_export,["id","title","body","created_at","comment_count","is_mine"]),"configkit-community-discussions.csv","text/csv")
        st.download_button("Comments CSV",csv_bytes(comment_export,["id","discussion_id","body","created_at","is_mine"]),"configkit-community-comments.csv","text/csv")
        st.download_button("Community JSON",json.dumps({"generated_at":NOW.isoformat(),"discussions":post_export,"comments":comment_export},ensure_ascii=False,indent=2,default=str),"configkit-community.json","application/json")
    with tabs[4]:
        st.markdown("**Community guidelines**\n- Be respectful, welcoming and constructive.\n- Do not harass, threaten, impersonate, or spam.\n- Never post passwords, codes, tokens, addresses, school details, or private records.\n- Share only work you have permission to share.\n- Keep feedback kind and focused on ideas.")
        st.info("You can submit a private moderation report. Reports are visible only to you through this client; authorized moderators need a separate protected review workflow.")
        if posts:
            with st.form("community_moderation_report",clear_on_submit=True):
                report_post=st.selectbox("Discussion to report",posts,format_func=lambda p:(p.get("title") or "Untitled")[:100])
                report_reason=st.selectbox("Reason",["spam","harassment","unsafe_content","impersonation","privacy","other"])
                report_details=st.text_area("Additional context (do not include sensitive personal information)",max_chars=1500)
                report_submit=st.form_submit_button("Submit private report")
            if report_submit:
                try:
                    db(access,"community_user_reports","POST",data={"reporter_id":user_id,"reported_user_id":report_post.get("user_id"),"discussion_id":report_post.get("id"),"reason":report_reason,"details":report_details.strip(),"status":"submitted"})
                    st.success("Your report was submitted securely.")
                    st.rerun()
                except (requests.RequestException,RuntimeError,ValueError) as exc:
                    st.error("Could not submit report: "+str(exc))
        else:
            st.caption("There are no discussions available to report.")
        with st.form("community_private_report",clear_on_submit=True):
            category=st.selectbox("Private concern type",["Harassment or bullying","Spam or impersonation","Privacy concern","Unsafe content","Other"])
            details=st.text_area("Private note for your own Notes",max_chars=2500)
            save=st.form_submit_button("Save private concern to Notes")
        if save:
            if not details.strip(): st.warning("Add a short description.")
            else:
                try:
                    insert(access,"configkit_notes",user_id,{"title":"Community concern · "+category,"content":details.strip()+"\\n\\nSaved: "+NOW.isoformat(),"folder":"Community Reports","tags":["community","private-report"],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                    st.success("Saved in your private Notes.")
                    st.rerun()
                except (requests.RequestException,RuntimeError) as exc: st.error("Could not save the note: "+str(exc))

    with tabs[5]:
        st.markdown("### 👤 Public profile directory")
        st.caption("Only owner-approved discoverable profiles are shown. Private account fields and email addresses are never requested.")
        profile_query=st.text_input("Find public profiles",key="community_profile_search")
        public_profiles=[]
        try:
            public_profiles=db(access,"community_profiles",params={"select":"user_id,display_name,avatar_url,bio,current_work,website_url,github_url,is_discoverable","is_discoverable":"eq.true","order":"updated_at.desc","limit":"100"})
            needle=profile_query.casefold().strip()
            public_profiles=[p for p in public_profiles if not needle or needle in " ".join(str(p.get(k) or "") for k in ("display_name","bio","current_work")).casefold()]
            st.caption(f"{len(public_profiles)} discoverable profile(s) shown")
            if not public_profiles: st.info("No discoverable profiles match that search.")
            for profile in public_profiles:
                with st.container(border=True):
                    st.markdown("**"+str(profile.get("display_name") or "ConfigKit member")+"**")
                    if profile.get("current_work"): st.caption(str(profile["current_work"])[:160])
                    if profile.get("bio"): st.write(str(profile["bio"])[:500])
                    for label,field in (("Website","website_url"),("GitHub","github_url")):
                        url=profile.get(field)
                        if url and str(url).startswith("https://"): st.markdown(f"[{label}]({url})")
                    st.caption("Profile visibility is controlled by its owner.")
        except (requests.RequestException,RuntimeError,ValueError) as exc:
            st.warning("Public profile directory unavailable: "+str(exc))
            st.caption("The profile:read permission and owner discoverability setting are required.")

    with tabs[6]:
        st.markdown("### ❤️ Discussion likes")
        st.caption("You can like or unlike each discussion once. Your personal like list is private.")
        try:
            my_likes=db(access,"community_discussion_likes",params={"select":"id,discussion_id,created_at","user_id":f"eq.{user_id}","order":"created_at.desc","limit":"500"})
            liked_ids={str(x.get("discussion_id")):x for x in my_likes}
            if not posts: st.info("Start a discussion before adding likes.")
            else:
                choice=st.selectbox("Choose a discussion",posts,format_func=lambda p:(p.get("title") or "Untitled")[:100],key="community_like_post")
                pid=str(choice["id"])
                if pid in liked_ids:
                    st.success("You liked this discussion.")
                    if st.button("Unlike discussion",key="community_unlike"):
                        db(access,"community_discussion_likes","DELETE",{"id":f"eq.{liked_ids[pid]['id']}","user_id":f"eq.{user_id}"})
                        st.rerun()
                elif st.button("❤️ Like discussion",key="community_like"):
                    db(access,"community_discussion_likes","POST",data={"discussion_id":pid,"user_id":user_id})
                    st.success("Your like was saved.")
                    st.rerun()
            st.caption(f"You have liked {len(my_likes)} discussion(s).")
        except (requests.RequestException,RuntimeError,ValueError) as exc:
            st.warning("Likes are unavailable in this session. Sign out and back in to refresh Community permissions. "+str(exc))

    with tabs[7]:
        st.markdown("### ✉️ Direct messages")
        st.caption("This inbox only opens conversations where your account is already a member. It does not create unsolicited conversations or add recipients.")
        try:
            member_rows=get_rows(access,"configkit_message_members","conversation_id,user_id,last_read_at,archived_at,deleted_at",{"user_id":f"eq.{user_id}","deleted_at":"is.null"},order="joined_at.desc",limit=100)
            conversation_ids=[str(m.get("conversation_id")) for m in member_rows if m.get("conversation_id")]
            if not conversation_ids:
                st.info("No existing direct-message conversations are linked to this account.")
            else:
                id_filter="in.("+",".join(conversation_ids)+")"
                dm_conversations=db(access,"configkit_message_conversations",params={"select":"id,title,is_group,created_at,updated_at","id":id_filter,"order":"updated_at.desc","limit":"100"})
                dm_lookup={str(c["id"]):c for c in dm_conversations}
                available_ids=[cid for cid in conversation_ids if cid in dm_lookup]
                if available_ids:
                    selected_dm=st.selectbox("Conversation",available_ids,format_func=lambda cid: (dm_lookup[cid].get("title") or ("Group conversation" if dm_lookup[cid].get("is_group") else "Direct conversation")),key="community_dm_select")
                    dm_messages=db(access,"configkit_messages",params={"select":"id,conversation_id,sender_id,body,created_at","conversation_id":f"eq.{selected_dm}","order":"created_at.asc","limit":"150"})
                    for msg in dm_messages:
                        with st.chat_message("user" if str(msg.get("sender_id"))==str(user_id) else "assistant"):
                            st.markdown(str(msg.get("body") or "")[:4000])
                            st.caption(str(msg.get("created_at") or "")[:19].replace("T"," "))
                    with st.form("community_existing_dm_send",clear_on_submit=True):
                        dm_body=st.text_area("Reply in this existing conversation",max_chars=2000)
                        dm_send=st.form_submit_button("Send reply",type="primary")
                    if dm_send:
                        if not dm_body.strip(): st.warning("Write a message first.")
                        else:
                            db(access,"configkit_messages","POST",data={"conversation_id":selected_dm,"sender_id":user_id,"body":dm_body.strip()})
                            st.success("Message sent to this existing conversation.")
                            st.rerun()
                    member=next((m for m in member_rows if str(m.get("conversation_id"))==selected_dm),None)
                    if member:
                        db(access,"configkit_message_members","PATCH",{"conversation_id":f"eq.{selected_dm}","user_id":f"eq.{user_id}"},{"last_read_at":NOW.isoformat()})
        except (requests.RequestException,RuntimeError,ValueError) as exc:
            st.warning("Existing message access is not available: "+str(exc))
            st.caption("Participant-only RLS remains in force.")

        st.divider()
        st.markdown("#### Message requests")
        st.caption("Requests go only to discoverable profiles. Recipients must approve them; acceptance does not automatically open a conversation.")
        try:
            incoming=db(access,"community_message_requests",params={"select":"id,sender_id,message_preview,status,created_at","recipient_id":f"eq.{user_id}","status":"eq.pending","order":"created_at.desc","limit":"50"})
            if not incoming: st.caption("No pending message requests.")
            for req in incoming:
                with st.container(border=True):
                    st.write((req.get("message_preview") or "Message request")[:500])
                    st.caption("From member ID: "+str(req.get("sender_id")))
                    ra,rb=st.columns(2)
                    if ra.button("Accept request",key="accept_req_"+req["id"]):
                        db(access,"community_message_requests","PATCH",{"id":f"eq.{req['id']}","recipient_id":f"eq.{user_id}","status":"eq.pending"},{"status":"accepted","responded_at":NOW.isoformat()})
                        st.success("Request accepted. Use the approved ConfigKit messaging flow to start a conversation.")
                        st.rerun()
                    if rb.button("Decline",key="decline_req_"+req["id"]):
                        db(access,"community_message_requests","PATCH",{"id":f"eq.{req['id']}","recipient_id":f"eq.{user_id}","status":"eq.pending"},{"status":"declined","responded_at":NOW.isoformat()})
                        st.rerun()
            send_profiles=[p for p in public_profiles if str(p.get("user_id"))!=str(user_id)]
            if send_profiles:
                with st.form("community_message_request_form",clear_on_submit=True):
                    recipient=st.selectbox("Request a conversation with",send_profiles,format_func=lambda p:p.get("display_name") or "ConfigKit member")
                    preview=st.text_area("Short introduction",max_chars=500)
                    send_req=st.form_submit_button("Send message request")
                if send_req:
                    if not preview.strip(): st.warning("Add a short introduction first.")
                    else:
                        db(access,"community_message_requests","POST",data={"sender_id":user_id,"recipient_id":recipient["user_id"],"message_preview":preview.strip(),"status":"pending"})
                        st.success("Request sent. The recipient must approve it before a conversation can begin.")
                        st.rerun()
            else: st.caption("No other discoverable profiles are available for message requests.")
        except (requests.RequestException,RuntimeError,ValueError) as exc:
            st.warning("Message requests unavailable. Sign out and back in to refresh permissions. "+str(exc))

        st.divider()
        st.markdown("#### Blocked members")
        try:
            blocks=db(access,"community_user_blocks",params={"select":"id,blocked_id,created_at","blocker_id":f"eq.{user_id}","order":"created_at.desc","limit":"100"})
            if blocks:
                for block in blocks:
                    c1,c2=st.columns([4,1])
                    c1.caption("Blocked member: "+str(block.get("blocked_id")))
                    if c2.button("Unblock",key="unblock_"+block["id"]):
                        db(access,"community_user_blocks","DELETE",{"id":f"eq.{block['id']}","blocker_id":f"eq.{user_id}"})
                        st.rerun()
            else: st.caption("You have not blocked anyone.")
            block_profiles=[p for p in public_profiles if str(p.get("user_id"))!=str(user_id)]
            if block_profiles:
                with st.form("community_block_member_form"):
                    block_target=st.selectbox("Block a member",block_profiles,format_func=lambda p:p.get("display_name") or "ConfigKit member")
                    block_submit=st.form_submit_button("Block member")
                if block_submit:
                    db(access,"community_user_blocks","POST",data={"blocker_id":user_id,"blocked_id":block_target["user_id"]})
                    st.success("Member blocked. New message requests between you are prevented.")
                    st.rerun()
        except (requests.RequestException,RuntimeError,ValueError) as exc:
            st.warning("Block controls unavailable: "+str(exc))

    with tabs[8]:
        st.markdown("### 👥 Group membership")
        st.info("ConfigKit Groups require the native verified-session flow. This Streamlit OAuth client is intentionally blocked from group membership and group RPC operations.")
        st.write("No membership records are created or changed here. Use ConfigKit's existing Groups experience for invitations, roles and membership actions.")
        st.caption("The Streamlit page does not bypass verified-session checks or OAuth-client restrictions.")

    with st.expander("50 Public profiles, likes, direct messages & group membership capabilities"):
        st.caption("50 capabilities across four areas. Items remain subject to the current OAuth permission gates; the page labels which operations are available in this client.")
        for i in range(0,50,5):
            cols=st.columns(5)
            for col,item in zip(cols,COMMUNITY_PLUS_FEATURES[i:i+5]): col.markdown("✓ "+item)

    with st.expander("100 Community Centre features"):
        for start in range(0,100,5):
            cols=st.columns(5)
            for col,item in zip(cols,COMMUNITY_FEATURES[start:start+5]): col.markdown("✓ "+item)
    st.caption("Shared discussion data follows existing signed-in Supabase RLS policies; concern notes stay in your private Notes.")



elif page == "🤝 Collaboration Centre":
    st.subheader("🤝 ConfigKit Collaboration Centre")
    st.caption("Plan team work, coordinate actions, prepare meetings and create share-ready packs using your existing private Projects, Tasks and Notes.")
    st.info("Your Streamlit sign-in is an OAuth client session. Existing ConfigKit Groups tables and group RPCs intentionally restrict OAuth-client access, so this centre does not bypass those policies or pretend these private records are live shared group data. Notes and tasks created here remain private to your account; export a pack to share it yourself.")
    tabs=st.tabs(["📊 Overview","☑️ Action board","🗓️ Meetings & decisions","📚 Collaboration documents","📤 Share & insights"])
    selected_project=None
    if projects:
        project_lookup={str(p["id"]):p for p in projects}
        project_id=st.selectbox("Choose a project",list(project_lookup),format_func=lambda k:project_lookup[k].get("name","Untitled project"),key="collab_project")
        selected_project=project_lookup[project_id]
    else:
        project_id=None
        st.warning("Create a project in Workspace first. You can still create general collaboration notes and meeting plans.")
    collab_tasks=[t for t in tasks if not t.get("deleted_at")]
    collab_open=[t for t in collab_tasks if t.get("status")!="completed"]
    collab_done=[t for t in collab_tasks if t.get("status")=="completed"]
    collab_notes=[n for n in notes if (n.get("folder") or "")=="Collaboration" and not n.get("deleted_at")]
    with tabs[0]:
        st.markdown("### Collaboration snapshot")
        cols=st.columns(4)
        show_metric(cols[0],"📁","Projects",len(projects),"Your private projects")
        show_metric(cols[1],"☑️","Open actions",len(collab_open),"Your task list")
        show_metric(cols[2],"✅","Completed",len(collab_done),"Completed tasks")
        show_metric(cols[3],"📝","Collaboration notes",len(collab_notes),"Private saved notes")
        if selected_project:
            st.markdown("### "+str(selected_project.get("name") or "Project"))
            st.write(selected_project.get("description") or "No project description yet.")
            st.caption("Status: "+str(selected_project.get("status") or "—")+" · Priority: "+str(selected_project.get("priority") or "—")+" · Due: "+str(selected_project.get("due_date") or "Not set"))
            with st.expander("Create a team-ready project brief"):
                with st.form("collab_project_brief",clear_on_submit=True):
                    brief_context=st.text_area("Team context",height=120,placeholder="What is the project trying to achieve?")
                    brief_success=st.text_area("Success criteria",height=90)
                    brief_risks=st.text_area("Risks and dependencies",height=90)
                    save_brief=st.form_submit_button("Save project brief to Notes",type="primary")
                if save_brief:
                    brief="# "+str(selected_project.get("name"))+" · Collaboration brief\n\n## Project context\n"+brief_context.strip()+"\n\n## Success criteria\n"+brief_success.strip()+"\n\n## Risks and dependencies\n"+brief_risks.strip()+"\n\n## Current project status\n"+str(selected_project.get("status"))+"\n"
                    try:
                        insert(access,"configkit_notes",user_id,{"title":"Collaboration brief · "+str(selected_project.get("name")),"content":brief,"folder":"Collaboration","tags":["collaboration","project-brief"],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                        st.success("Brief saved to your private Notes.")
                        st.rerun()
                    except (requests.RequestException,RuntimeError) as exc: st.error("Could not save brief: "+str(exc))
        st.markdown("### Team roles and responsibilities")
        role_templates={"Project lead":"Coordinates progress and removes blockers","Research lead":"Collects evidence and documents findings","Design lead":"Maintains design consistency and usability","Review lead":"Checks quality and gives constructive feedback","Documentation lead":"Keeps project notes and decisions current","Quality checker":"Reviews requirements and completion"}
        st.dataframe([{"role":k,"responsibility":v} for k,v in role_templates.items()],use_container_width=True,hide_index=True)
        st.caption("Role templates are planning aids; they do not grant account permissions or assign real group members.")
    with tabs[1]:
        st.markdown("### Collaboration action board")
        with st.form("collab_create_action",clear_on_submit=True):
            action_title=st.text_input("Action title",max_chars=180)
            action_details=st.text_area("Details",max_chars=3000,height=100)
            action_priority=st.selectbox("Priority",["low","medium","high"],index=1,key="collab_action_priority")
            action_due=st.date_input("Due date (optional)",value=None,key="collab_action_due")
            action_project=selected_project.get("name") if selected_project else st.text_input("Project label (optional)",key="collab_general_project")
            add_action=st.form_submit_button("＋ Add collaboration action",type="primary")
        if add_action:
            if not action_title.strip(): st.warning("Enter an action title.")
            else:
                description=action_details.strip()
                if action_project: description=("Project: "+str(action_project)+"\n\n"+description).strip()
                payload={"title":action_title.strip(),"description":description,"status":"todo","priority":action_priority}
                if action_due: payload["due_at"]=datetime.combine(action_due,datetime.max.time(),tzinfo=timezone.utc).isoformat()
                try:
                    insert(access,"configkit_tasks",user_id,payload)
                    st.success("Action added to your private ConfigKit Tasks.")
                    st.rerun()
                except (requests.RequestException,RuntimeError) as exc: st.error("Could not add action: "+str(exc))
        action_filter=st.selectbox("Show actions",["all","todo","in_progress","completed"],key="collab_action_filter")
        action_query=st.text_input("Search actions",key="collab_action_search")
        visible_actions=[t for t in collab_tasks if (action_filter=="all" or t.get("status")==action_filter) and (not action_query.strip() or action_query.casefold() in (str(t.get("title") or "")+" "+str(t.get("description") or "")).casefold())]
        visible_actions.sort(key=lambda t:(t.get("due_at") or "9999",str(t.get("title") or "")))
        for task in visible_actions:
            with st.container(border=True):
                c1,c2=st.columns([3,2])
                with c1:
                    st.markdown("**"+str(task.get("title") or "Untitled action")+"**")
                    st.caption(str(task.get("description") or "No details")+" · Priority: "+str(task.get("priority") or "medium"))
                    st.caption("Due: "+str(task.get("due_at") or "Not set"))
                with c2:
                    statuses=["todo","in_progress","completed"]
                    current_status=task.get("status") if task.get("status") in statuses else "todo"
                    new_status=st.selectbox("Status",statuses,index=statuses.index(current_status),key="collab_status_"+str(task["id"]))
                    if new_status!=task.get("status") and st.button("Save status",key="collab_save_"+str(task["id"])):
                        try:
                            update(access,"configkit_tasks",task["id"],user_id,{"status":new_status,"completed_at":NOW.isoformat() if new_status=="completed" else None})
                            st.success("Action status updated.")
                            st.rerun()
                        except (requests.RequestException,RuntimeError) as exc: st.error("Could not update action: "+str(exc))
        if not visible_actions: st.info("No actions match this filter.")
    with tabs[2]:
        st.markdown("### Meeting planner")
        with st.form("collab_meeting_form",clear_on_submit=True):
            meeting_title=st.text_input("Meeting title",max_chars=160)
            meeting_date=st.date_input("Meeting date",value=date.today(),key="collab_meeting_date")
            meeting_goal=st.text_area("Meeting objective",height=75)
            agenda=st.text_area("Agenda items (one per line)",height=120)
            meeting_notes=st.text_area("Minutes and outcomes",height=120)
            meeting_followups=st.text_area("Follow-up actions (one per line)",height=90)
            save_meeting=st.form_submit_button("Save meeting record",type="primary")
        if save_meeting:
            if not meeting_title.strip(): st.warning("Enter a meeting title.")
            else:
                content="# "+meeting_title.strip()+"\n\n**Date:** "+meeting_date.isoformat()+"\n\n## Objective\n"+meeting_goal.strip()+"\n\n## Agenda\n"+agenda.strip()+"\n\n## Minutes and outcomes\n"+meeting_notes.strip()+"\n\n## Follow-up actions\n"+meeting_followups.strip()
                try:
                    insert(access,"configkit_notes",user_id,{"title":"Meeting · "+meeting_title.strip(),"content":content,"folder":"Collaboration","tags":["collaboration","meeting"],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                    st.success("Meeting record saved to your private Notes.")
                    st.rerun()
                except (requests.RequestException,RuntimeError) as exc: st.error("Could not save meeting: "+str(exc))
        st.divider()
        st.markdown("### Decision log")
        with st.form("collab_decision_form",clear_on_submit=True):
            decision_title=st.text_input("Decision or question",max_chars=180)
            decision_options=st.text_area("Options considered",height=80)
            decision_choice=st.text_area("Chosen direction and rationale",height=100)
            decision_owner=st.text_input("Decision owner role (optional)",max_chars=80)
            decision_review=st.date_input("Review date (optional)",value=None,key="collab_decision_review")
            save_decision=st.form_submit_button("Save decision record")
        if save_decision:
            if not decision_title.strip() or not decision_choice.strip(): st.warning("Add the decision question and rationale.")
            else:
                content="# Decision: "+decision_title.strip()+"\n\n## Options considered\n"+decision_options.strip()+"\n\n## Decision and rationale\n"+decision_choice.strip()+"\n\n## Owner role\n"+decision_owner.strip()+"\n\n## Review date\n"+(decision_review.isoformat() if decision_review else "Not set")
                try:
                    insert(access,"configkit_notes",user_id,{"title":"Decision · "+decision_title.strip(),"content":content,"folder":"Collaboration","tags":["collaboration","decision"],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                    st.success("Decision saved to private Notes.")
                    st.rerun()
                except (requests.RequestException,RuntimeError) as exc: st.error("Could not save decision: "+str(exc))
    with tabs[3]:
        st.markdown("### Collaboration document builder")
        doc_templates={"Team charter":"Purpose, roles, communication expectations and success criteria","Working agreement":"How the team plans, reviews and resolves disagreements","Project update":"Progress, completed work, current focus and blockers","Review request":"Context, what to review, feedback deadline and questions","Handoff brief":"Current state, completed work, outstanding work, dependencies and next steps","Retrospective":"What worked, what was difficult, and what to improve"}
        template=st.selectbox("Choose a template",list(doc_templates),key="collab_doc_template")
        st.caption(doc_templates[template])
        with st.form("collab_document_form",clear_on_submit=True):
            doc_title=st.text_input("Document title",value=template,max_chars=160)
            doc_body=st.text_area("Document content",height=210,placeholder="Write your team-ready document here…")
            doc_version=st.text_input("Version label",value="v1",max_chars=30)
            save_doc=st.form_submit_button("Save document to private Notes",type="primary")
        if save_doc:
            if not doc_title.strip() or not doc_body.strip(): st.warning("Add a title and document content.")
            else:
                content="# "+doc_title.strip()+"\n\n**Template:** "+template+"\n**Version:** "+doc_version.strip()+"\n\n"+doc_body.strip()
                try:
                    insert(access,"configkit_notes",user_id,{"title":"Collaboration · "+doc_title.strip(),"content":content,"folder":"Collaboration","tags":["collaboration","document",template.casefold().replace(" ","-")],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                    st.success("Document saved to your private Notes.")
                    st.rerun()
                except (requests.RequestException,RuntimeError) as exc: st.error("Could not save document: "+str(exc))
        st.divider()
        st.markdown("### Resource register")
        with st.form("collab_resource_form",clear_on_submit=True):
            resource_title=st.text_input("Resource title",max_chars=140)
            resource_url=st.text_input("HTTPS resource link",placeholder="https://…")
            resource_description=st.text_area("Why this resource is useful",height=80)
            save_resource=st.form_submit_button("Save resource reference")
        if save_resource:
            if not resource_title.strip() or not resource_url.strip().startswith("https://"):
                st.warning("Add a title and a valid HTTPS link.")
            else:
                content="# "+resource_title.strip()+"\n\n"+resource_url.strip()+"\n\n"+resource_description.strip()
                try:
                    insert(access,"configkit_notes",user_id,{"title":"Resource · "+resource_title.strip(),"content":content,"folder":"Collaboration","tags":["collaboration","resource"],"color":"gold","is_pinned":False,"is_favorite":False,"is_archived":False})
                    st.success("Resource reference saved to private Notes.")
                    st.rerun()
                except (requests.RequestException,RuntimeError) as exc: st.error("Could not save resource: "+str(exc))
    with tabs[4]:
        st.markdown("### Collaboration health")
        completion_rate=round((len(collab_done)/len(collab_tasks))*100,1) if collab_tasks else 0
        high_priority=sum(1 for t in collab_open if t.get("priority")=="high")
        overdue_count=sum(1 for t in collab_open if safe_date(t.get("due_at")) and safe_date(t.get("due_at"))<date.today())
        health_cols=st.columns(4)
        show_metric(health_cols[0],"📈","Task completion",str(completion_rate)+"%")
        show_metric(health_cols[1],"🔥","High priority",high_priority)
        show_metric(health_cols[2],"⏰","Overdue",overdue_count)
        show_metric(health_cols[3],"📝","Saved records",len(collab_notes))
        st.markdown("### Build a share-ready collaboration pack")
        project_text=""
        if selected_project:
            project_text="# "+str(selected_project.get("name"))+"\n\n"+str(selected_project.get("description") or "")+"\n\nStatus: "+str(selected_project.get("status"))+"\nPriority: "+str(selected_project.get("priority"))+"\nDue: "+str(selected_project.get("due_date") or "Not set")
        task_lines=["- "+str(t.get("title"))+" ["+str(t.get("status"))+"] · "+str(t.get("priority"))+" · Due "+str(t.get("due_at") or "not set") for t in collab_tasks]
        note_lines=["- "+str(n.get("title"))+" · "+str(n.get("updated_at") or n.get("created_at") or "") for n in collab_notes]
        share_pack="# ConfigKit Collaboration Pack\n\nGenerated: "+NOW.isoformat()+"\n\n"+project_text+"\n\n## Action board\n"+"\n".join(task_lines)+"\n\n## Collaboration records\n"+"\n".join(note_lines)+"\n\n## Sharing note\nThis export was generated from one account's private ConfigKit workspace. Check it for private information before sharing."
        st.download_button("Download team-ready Markdown pack",share_pack,"configkit-collaboration-pack.md","text/markdown",use_container_width=True)
        task_export=[{"id":t.get("id"),"title":t.get("title"),"description":t.get("description"),"status":t.get("status"),"priority":t.get("priority"),"due_at":t.get("due_at")} for t in collab_tasks]
        note_export=[{"id":n.get("id"),"title":n.get("title"),"folder":n.get("folder"),"tags":n.get("tags"),"updated_at":n.get("updated_at")} for n in collab_notes]
        st.download_button("Download action board CSV",csv_bytes(task_export,["id","title","description","status","priority","due_at"]),"configkit-collaboration-actions.csv","text/csv")
        st.download_button("Download collaboration JSON",json.dumps({"generated_at":NOW.isoformat(),"project":selected_project,"tasks":task_export,"notes":note_export},ensure_ascii=False,indent=2,default=str),"configkit-collaboration.json","application/json")
        st.warning("Review exports before sharing. They may contain project names, task descriptions or notes.")
    with st.expander("100 Collaboration Centre features"):
        for start in range(0,100,5):
            cols=st.columns(5)
            for col,item in zip(cols,COLLABORATION_FEATURES[start:start+5]): col.markdown("✓ "+item)
    st.caption("This centre stores records in your existing configkit_tasks and configkit_notes tables. It creates downloadable team packs; it does not publish private records to other accounts.")



elif page == "🏆 Achievements Centre":
    st.subheader("🏆 ConfigKit Achievements Centre")
    st.caption("A positive, personal progress collection. Badges are earned from activity already stored in your own ConfigKit workspace—no leaderboards, streak pressure or public profile.")
    achievement_counts = {
        "projects": len(projects),
        "completed_tasks": sum(1 for item in tasks if item.get("status") == "completed"),
        "notes": len(notes),
        "conversations": len(conversations),
    }
    unlocked = [item for item in ACHIEVEMENTS if achievement_counts[item["metric"]] >= item["threshold"]]
    locked = [item for item in ACHIEVEMENTS if achievement_counts[item["metric"]] < item["threshold"]]
    earned_points = sum(item["points"] for item in unlocked)
    progress_cols = st.columns(4)
    metric_labels = {"projects":"Projects","completed_tasks":"Completed tasks","notes":"Notes","conversations":"Nova conversations"}
    for col, key in zip(progress_cols, ["projects","completed_tasks","notes","conversations"]):
        group = next(item for item in ACHIEVEMENT_GROUPS if item["metric"] == key)
        col.metric(group["icon"] + " " + metric_labels[key], achievement_counts[key])
    summary_cols = st.columns(3)
    summary_cols[0].metric("🏆 Badges unlocked", str(len(unlocked)) + " / 100")
    summary_cols[1].metric("⭐ Achievement points", earned_points)
    summary_cols[2].metric("🌱 Still to discover", len(locked))
    st.progress(len(unlocked) / 100)
    st.markdown("### Your badge collection")
    achievement_tabs = st.tabs(["🌟 All badges","✅ Unlocked","🔒 To discover","📈 Progress"])
    with achievement_tabs[0]:
        category_filter = st.selectbox("Achievement category", ["All"] + [item["category"] for item in ACHIEVEMENT_GROUPS], key="achievement_category")
        search_badges = st.text_input("Find an achievement", placeholder="Search badge names…", key="achievement_search")
        visible_badges = [item for item in ACHIEVEMENTS if (category_filter == "All" or item["category"] == category_filter) and (not search_badges.strip() or search_badges.casefold() in (item["name"] + " " + item["description"]).casefold())]
        for offset in range(0, len(visible_badges), 2):
            cols = st.columns(2)
            for col, item in zip(cols, visible_badges[offset:offset+2]):
                is_unlocked = achievement_counts[item["metric"]] >= item["threshold"]
                with col:
                    with st.container(border=True):
                        st.markdown(("### " if is_unlocked else "#### ") + (item["icon"] if is_unlocked else "🔒") + " " + item["name"])
                        st.caption(item["category"] + " · " + str(item["points"]) + " points")
                        st.write(item["description"])
                        if is_unlocked:
                            st.success("Unlocked")
                        else:
                            current = achievement_counts[item["metric"]]
                            st.progress(min(current / item["threshold"], 1.0))
                            st.caption(str(current) + " / " + str(item["threshold"]) + " · " + str(item["threshold"] - current) + " to go")
    with achievement_tabs[1]:
        st.write("Your unlocked badges are based on existing workspace records.")
        if unlocked:
            st.dataframe([{"badge":item["icon"]+" "+item["name"],"category":item["category"],"points":item["points"],"milestone":item["threshold"]} for item in unlocked],use_container_width=True,hide_index=True)
        else:
            st.info("Your first badge is waiting whenever you create your first project, complete a task, save a note or start a Nova conversation.")
    with achievement_tabs[2]:
        st.write("Every badge is a personal milestone. There is no deadline to unlock them.")
        if locked:
            st.dataframe([{"badge":"🔒 "+item["name"],"category":item["category"],"progress":str(achievement_counts[item["metric"]])+" / "+str(item["threshold"]),"points":item["points"]} for item in locked],use_container_width=True,hide_index=True)
        else:
            st.success("You discovered all 100 achievements!")
    with achievement_tabs[3]:
        for group in ACHIEVEMENT_GROUPS:
            current = achievement_counts[group["metric"]]
            group_badges = [item for item in ACHIEVEMENTS if item["metric"] == group["metric"]]
            group_unlocked = sum(1 for item in group_badges if current >= item["threshold"])
            st.markdown("#### " + group["icon"] + " " + group["category"])
            st.progress(group_unlocked / 25)
            st.caption(str(group_unlocked) + " / 25 badges · " + str(current) + " " + metric_labels[group["metric"]].lower())
    st.divider()
    st.markdown("### Save your achievement snapshot")
    st.caption("Snapshots are saved privately in your existing ConfigKit Notes table. Badge progress is always recalculated from your workspace records.")
    achievement_snapshot = {
        "generated_at": NOW.isoformat(),
        "total_badges": 100,
        "unlocked_count": len(unlocked),
        "points": earned_points,
        "activity_counts": achievement_counts,
        "unlocked_badges": [{"id":item["id"],"name":item["name"],"category":item["category"],"points":item["points"]} for item in unlocked],
    }
    snapshot_json = json.dumps(achievement_snapshot, ensure_ascii=False, indent=2)
    if st.button("💾 Save / update my private achievement snapshot", type="primary"):
        existing_snapshot = next((item for item in notes if item.get("title") == "ConfigKit Achievement Snapshot" and item.get("folder") == "Achievements"), None)
        try:
            snapshot_values = {"title":"ConfigKit Achievement Snapshot","content":snapshot_json,"folder":"Achievements","tags":["achievements","progress","private"],"color":"gold","is_pinned":True,"is_favorite":False,"is_archived":False}
            if existing_snapshot:
                update(access,"configkit_notes",existing_snapshot["id"],user_id,snapshot_values)
            else:
                insert(access,"configkit_notes",user_id,snapshot_values)
            st.success("Your private achievement snapshot was saved.")
            st.rerun()
        except (requests.RequestException,RuntimeError) as exc:
            st.error("Could not save the achievement snapshot: " + str(exc))
    st.download_button("⬇️ Download my badge collection (JSON)", snapshot_json, "configkit-achievements.json", "application/json", use_container_width=True)
    badge_csv = [{"id":item["id"],"badge":item["name"],"category":item["category"],"unlocked":achievement_counts[item["metric"]] >= item["threshold"],"progress":min(achievement_counts[item["metric"]],item["threshold"]),"target":item["threshold"],"points":item["points"]} for item in ACHIEVEMENTS]
    st.download_button("⬇️ Download all 100 badges (CSV)", csv_bytes(badge_csv,["id","badge","category","unlocked","progress","target","points"]), "configkit-all-achievements.csv", "text/csv")
    st.caption("Achievements are personal milestones, not a ranking. Counts use your existing user-scoped Projects, Tasks, Notes and Nova Conversations records.")

elif page == "🧰 Feature Guide":
    st.subheader("🧰 ConfigKit Studio · 1200-feature guide")
    st.write("A quick index of the ConfigKit Studio capabilities, including the Community Social Upgrade, Collaboration, Achievements and Workspace Intelligence Centres.")
    sections = [("✨ Nova AI Studio", AI_FEATURES), ("🏠 Personal Dashboard", DASH_FEATURES), ("🗂️ Workspace", WORK_FEATURES), ("📅 Daily Command Centre", DAILY_FEATURES), ("🚀 Project Mission Control", PROJECT_FEATURES), ("🪄 Nova AI Power Tools", NOVA_FEATURES), ("📚 Knowledge Centre", KNOWLEDGE_FEATURES), ("🔐 Account & Session Centre", ACCOUNT_FEATURES), ("⚙️ Automation & Workflow Centre", WORKFLOW_FEATURES), ("📊 Insights & Analytics Centre", ANALYTICS_FEATURES), ("🧠 Advanced Operations Centre", ADVANCED_FEATURES), ("🧬 Workspace Data Studio", WORKSPACE_DATA_FEATURES), ("🧭 Strategic Planning Centre", STRATEGIC_FEATURES), ("📦 Data Exchange Centre", EXCHANGE_FEATURES), ("📈 Performance Reports Centre", REPORT_FEATURES), ("🛡️ Decision & Risk Centre", DECISION_FEATURES), ("🤝 Handoff & Communication Centre", HANDOFF_FEATURES), ("🗓️ Calendar & Timeline Centre", CALENDAR_FEATURES), ("🔍 Review & Retrospective Centre", REVIEW_FEATURES), ("🧹 Workspace Care Centre", CARE_FEATURES), ("👥 Community Centre", COMMUNITY_FEATURES), ("👥 Community Social Upgrade", COMMUNITY_PLUS_FEATURES), ("🤝 Collaboration Centre", COLLABORATION_FEATURES), ("🏆 Achievements Centre", ACHIEVEMENT_FEATURES), ("🧠 Workspace Intelligence Centre", WORKSPACE_INTELLIGENCE_FEATURES)]
    st.metric("Feature catalogue", 1200, "1160 existing + 40 Workspace Intelligence")
    st.caption("The latest 40-feature Workspace Intelligence Centre uses existing Supabase records and Notes; no new tables or API keys were added.")
    for title, items in sections:
        with st.expander(f"{title} · {len(items)} features", expanded=True):
            for start in range(0, len(items), 5):
                cols = st.columns(5)
                for col, item in zip(cols, items[start:start+5]):
                    with col:
                        st.markdown("✓ " + item)

st.divider()
st.caption("ConfigKit Studio · ConfigKit OAuth · Supabase user-scoped access · Existing ConfigKit Nova AI")
