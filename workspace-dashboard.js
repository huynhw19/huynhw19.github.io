(() => {
  'use strict';
  const root = document.getElementById('workspace-app');
  if (!root) return;
  const type = root.dataset.workspaceType;
  const isWork = type === 'work';
  const isEnterpriseFamily = type === 'organization' || type === 'enterprise';
  const $ = id => document.getElementById(id);
  const status = $('workspace-status');
  const clientConfig = window.CONFIGKIT_AUTH || {};
  const workFeatures = [
    ['Work overview','Your workspace name, role and live activity summary','#workspace-overview'],
    ['Task board','Create, prioritise and track shared work','#tasks-panel'],
    ['Project tracker','Create and monitor workspace projects','#projects-panel'],
    ['Team directory','See active workspace members and roles','#members-panel'],
    ['Work announcements','Publish updates for workspace members','#announcements-panel'],
    ['Work preferences','Manage workplace, department and workspace defaults','#settings-panel'],
    ['Workspace audit trail','Review recorded workspace changes','#audit-panel'],
    ['Cloud Drive','Store and organise your files','drive.html'],
    ['Drive Studio','Create and edit documents, sheets and presentations','drive-studio.html'],
    ['Notes','Capture work notes and ideas','notes.html'],
    ['Forms','Create forms and collect responses','forms.html'],
    ['Planner','Organise schedules and personal plans','planner.html'],
    ['Appointments','Coordinate meetings and invitations','appointments.html'],
    ['Contacts','Manage your ConfigKit contacts','contacts.html'],
    ['ConfigKit Mail','Use your internal ConfigKit mailbox','mail.html'],
    ['Outlook Mail','Connect and use a personal Outlook mailbox','mail.html#outlook'],
    ['ConfigKit AI','Use AI tools and saved conversations','configkit-ai.html'],
    ['Coding Studio','Edit and work with code','coding-studio.html'],
    ['Developer tools','Explore approved developer utilities','developer-tools.html'],
    ['Mobileconfig Studio','Build and inspect configuration profiles','mobileconfig-builder.html'],
    ['DNS builder','Prepare DNS configuration profiles','dns-builder.html'],
    ['Profile Library','Manage saved configuration profiles','profile-library.html'],
    ['File Creator','Create supported files and profiles','file-creator.html'],
    ['Backup & Restore','Export and restore supported account data','backup-restore.html'],
    ['Activity Centre','Review your recent account activity','activity-centre.html'],
    ['Notifications','Review ConfigKit notifications','notifications.html'],
    ['Cloud workspace','Open ConfigKit Cloud tools','cloud.html'],
    ['Project portfolio','Open your existing project workspace','projects.html'],
    ['Account security','Manage sign-in methods and sessions','account-settings.html'],
    ['Help centre','Read ConfigKit account and workspace help','account-docs.html']
  ];
  const enterpriseFeatures = [
    ['Organisation overview','Workspace identity, members and live counts','#workspace-overview'],
    ['ConfigKit Jobs','Create and manage your organisation job listings','#jobs-panel'],
    ['Member directory','View active members in this workspace','#members-panel'],
    ['Role management','Owners can change existing member roles','#members-panel'],
    ['Project portfolio','Create and track shared organisation projects','#projects-panel'],
    ['Shared task board','Coordinate work in a shared task list','#tasks-panel'],
    ['Announcements','Publish updates to workspace members','#announcements-panel'],
    ['Audit trail','Review database-recorded workspace changes','#audit-panel'],
    ['Department & team settings','Save department and team details','#settings-panel'],
    ['Workspace governance','Set workspace description and preferences','#settings-panel'],
    ['Document vault','Open document and file tools','document-vault.html'],
    ['Cloud Drive','Organise files and shared links','drive.html'],
    ['Drive Studio','Create documents, spreadsheets and slides','drive-studio.html'],
    ['Forms & approvals','Build forms and collect responses','forms.html'],
    ['Planner & calendar','Plan schedules and activities','planner.html'],
    ['Appointments','Coordinate meetings and invitations','appointments.html'],
    ['Contacts','Manage ConfigKit contacts','contacts.html'],
    ['ConfigKit Mail','Open the internal mailbox','mail.html'],
    ['Outlook Mail','Connect a personal Outlook mailbox','mail.html#outlook'],
    ['AI assistant','Use ConfigKit AI tools','configkit-ai.html'],
    ['Coding Studio','Open the code workspace','coding-studio.html'],
    ['Developer tools','Explore developer utilities','developer-tools.html'],
    ['Mobileconfig Studio','Build and review configuration profiles','mobileconfig-builder.html'],
    ['Device profile library','Manage saved profile files','profile-library.html'],
    ['Security centre','Review account security settings','security-centre.html'],
    ['Security alerts','Review available security alerts','security-alerts.html'],
    ['Connected apps','Review connected sign-in providers','connected-apps.html'],
    ['OAuth app manager','Manage registered ConfigKit OAuth apps','oauth-apps.html'],
    ['Backup & Restore','Manage supported account backups','backup-restore.html'],
    ['Cloud workspace','Open ConfigKit Cloud tools','cloud.html'],
    ['Support centre','Contact ConfigKit support','support.html']
  ];
  const features = isWork ? workFeatures : enterpriseFeatures;
  let db, user, workspace, membership, role = 'member', tasks = [], projects = [], announcements = [], members = [], jobs = [];
  const canAdmin = () => role === 'owner' || role === 'admin';
  const canContribute = () => ['owner','admin','manager','member'].includes(role);
  const canManageProjects = () => ['owner','admin','manager'].includes(role);
  const say = (message, error=false) => {
    status.textContent = message;
    status.classList.toggle('error', error);
  };
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const clear = node => { while (node.firstChild) node.removeChild(node.firstChild); };
  const option = (value, label) => { const o=document.createElement('option');o.value=value;o.textContent=label;return o; };
  function renderFeatures() {
    const grid = $('feature-grid');
    clear(grid);
    features.forEach(([name, description, href], index) => {
      const card = make('article', null, 'feature-card');
      const number = make('span', String(index + 1).padStart(2,'0'), 'feature-number');
      const heading = make('h3', name);
      const copy = make('p', description);
      const link = make('a', href.startsWith('#') ? 'Open workspace feature →' : 'Open tool →', 'feature-link');
      link.href = href;
      card.append(number, heading, copy, link);
      grid.append(card);
    });
    $('feature-count').textContent = features.length + ' features';
  }
  function renderMetrics() {
    $('metric-members').textContent = String(members.length);
    $('metric-tasks').textContent = String(tasks.filter(t => t.status !== 'done').length);
    $('metric-projects').textContent = String(projects.filter(p => p.status !== 'completed' && p.status !== 'archived').length);
    $('metric-announcements').textContent = String(announcements.length);
  }
  function renderTasks() {
    const list = $('task-list'); clear(list);
    if (!tasks.length) { list.append(make('p','No workspace tasks yet. Add the first task above.','empty-state')); return; }
    tasks.forEach(task => {
      const item = make('article',null,'data-item');
      const heading = make('strong',task.title);
      const detail = make('p',task.description || 'No description');
      const meta = make('small',task.priority.toUpperCase() + (task.due_at ? ' · Due ' + task.due_at : '') + ' · ' + task.status.replace('_',' '),'muted');
      const actions = make('div',null,'inline-actions');
      const state = document.createElement('select');
      [['todo','To do'],['in_progress','In progress'],['blocked','Blocked'],['done','Done']].forEach(x=>state.append(option(x[0],x[1])));
      state.value = task.status;
      state.disabled = !canContribute() || (task.created_by !== user.id && !canAdmin());
      state.addEventListener('change', async () => {
        state.disabled = true;
        const {error} = await db.from('configkit_business_workspace_tasks').update({status:state.value,updated_at:new Date().toISOString()}).eq('id',task.id).eq('workspace_id',workspace.id);
        if (error) { say('Could not update that task. Check your workspace role.',true); state.value=task.status; }
        else { say('Task updated.'); await loadData(); }
        state.disabled = false;
      });
      const remove = make('button','Delete','button-secondary');
      remove.type='button'; remove.disabled = !canContribute() || (task.created_by !== user.id && !canAdmin());
      remove.addEventListener('click', async () => {
        if (!confirm('Delete this workspace task?')) return;
        remove.disabled=true;
        const {error}=await db.from('configkit_business_workspace_tasks').delete().eq('id',task.id).eq('workspace_id',workspace.id);
        if(error){say('Could not delete that task.',true);remove.disabled=false;}else{say('Task deleted.');await loadData();}
      });
      actions.append(state,remove); item.append(heading,detail,meta,actions); list.append(item);
    });
  }
  function renderProjects() {
    const list=$('project-list');clear(list);
    if(!projects.length){list.append(make('p','No workspace projects yet.','empty-state'));return;}
    projects.forEach(project=>{
      const item=make('article',null,'data-item');
      item.append(make('strong',project.name),make('p',project.description||'No description'),make('small',project.status.replace('_',' '),'muted'));
      if(canManageProjects()){
        const state=document.createElement('select');
        [['active','Active'],['on_hold','On hold'],['completed','Completed'],['archived','Archived']].forEach(x=>state.append(option(x[0],x[1])));
        state.value=project.status;
        state.addEventListener('change',async()=>{
          const {error}=await db.from('configkit_business_workspace_projects').update({status:state.value,updated_at:new Date().toISOString()}).eq('id',project.id).eq('workspace_id',workspace.id);
          if(error){say('Could not update project status.',true);state.value=project.status;}else{say('Project updated.');await loadData();}
        });
        item.append(state);
      }
      list.append(item);
    });
  }

  const canManageJobs = () => ['owner','admin','manager'].includes(role);
  function renderJobs() {
    const list=$('jobs-list'); clear(list);
    if(!jobs.length){list.append(make('p','No jobs yet. Create a draft listing to get started.','empty-state'));return;}
    jobs.forEach(job=>{
      const item=make('article',null,'data-item');
      item.append(make('strong',job.title),make('p',[job.department,job.location,job.employment_type].filter(Boolean).join(' · ')||'No extra details'),make('p',job.description),make('small',job.status.toUpperCase()+' · Created '+new Date(job.created_at).toLocaleDateString(),'muted'));
      if(job.application_url){const link=make('a','Application details');link.href=job.application_url;link.target='_blank';link.rel='noopener noreferrer';item.append(link);}
      if(canManageJobs()){
        const actions=make('div',null,'inline-actions'),state=document.createElement('select');
        [['draft','Draft'],['published','Published'],['paused','Paused'],['closed','Closed']].forEach(x=>state.append(option(x[0],x[1])));
        state.value=job.status;
        state.addEventListener('change',async()=>{
          const patch={status:state.value,updated_at:new Date().toISOString(),published_at:state.value==='published'?(job.published_at||new Date().toISOString()):job.published_at};
          const {error}=await db.from('configkit_business_jobs').update(patch).eq('id',job.id).eq('workspace_id',workspace.id);
          if(error){say('Could not update this job listing.',true);state.value=job.status;}else{say('Job listing updated.');await loadJobs();}
        });
        const remove=make('button','Delete listing','button-secondary');remove.type='button';
        remove.addEventListener('click',async()=>{
          if(!confirm('Delete this job listing?'))return;
          remove.disabled=true;
          const {error}=await db.from('configkit_business_jobs').delete().eq('id',job.id).eq('workspace_id',workspace.id);
          if(error){say('Could not delete this listing.',true);remove.disabled=false;}else{say('Job listing deleted.');await loadJobs();}
        });
        actions.append(state,remove);item.append(actions);
      }
      list.append(item);
    });
  }
  async function loadJobs(){
    if(!isEnterpriseFamily)return;
    const {data,error}=await db.from('configkit_business_jobs').select('id,title,department,location,employment_type,description,application_url,status,created_at,published_at').eq('workspace_id',workspace.id).order('created_at',{ascending:false}).limit(100);
    if(error)throw new Error('Could not load ConfigKit Jobs. Check the hiring table permissions.');
    jobs=data||[];renderJobs();
  }
  function renderAnnouncements() {
    const list=$('announcement-list');clear(list);
    if(!announcements.length){list.append(make('p','No published announcements yet.','empty-state'));return;}
    announcements.forEach(a=>{
      const item=make('article',null,'data-item');
      item.append(make('strong',a.title),make('p',a.body),make('small',new Date(a.created_at).toLocaleString(),'muted'));
      list.append(item);
    });
  }
  function renderMembers() {
    const list=$('member-list');clear(list);
    if(!members.length){list.append(make('p','No active members found.','empty-state'));return;}
    members.forEach(member=>{
      const item=make('article',null,'data-item member-row');
      const who=member.user_id===user.id?'You':'Member · '+member.user_id.slice(0,8);
      item.append(make('strong',who),make('small',member.status+' · joined '+new Date(member.created_at).toLocaleDateString(),'muted'));
      if(role==='owner' && member.user_id!==user.id && member.role!=='owner'){
        const controls=make('div',null,'inline-actions');
        const select=document.createElement('select');
        [['admin','Admin'],['manager','Manager'],['member','Member'],['viewer','Viewer']].forEach(x=>select.append(option(x[0],x[1])));
        select.value=member.role;
        const save=make('button','Save role','button-secondary');save.type='button';
        save.addEventListener('click',async()=>{
          save.disabled=true;
          const {error}=await db.from('configkit_business_workspace_members').update({role:select.value,updated_at:new Date().toISOString()}).eq('workspace_id',workspace.id).eq('user_id',member.user_id);
          if(error){say('Could not change this member role.',true);save.disabled=false;}else{say('Member role updated.');await loadData();}
        });
        controls.append(select,save);item.append(controls);
      } else item.append(make('span',member.role,'role-pill'));
      list.append(item);
    });
  }
  function renderAudit(rows) {
    const list=$('audit-list');clear(list);
    if(!canAdmin()){list.append(make('p','The audit trail is available to workspace owners and admins.','empty-state'));return;}
    if(!rows.length){list.append(make('p','No recorded workspace changes yet.','empty-state'));return;}
    rows.forEach(entry=>{
      const item=make('article',null,'data-item');
      item.append(make('strong',entry.entity_type.replace('configkit_business_workspace_','').replaceAll('_',' ')+' · '+entry.action),make('small',new Date(entry.created_at).toLocaleString()+' · '+(entry.actor_id===user.id?'You':(entry.actor_id||'System').slice(0,8)),'muted'));
      list.append(item);
    });
  }
  async function loadData() {
    const [taskResult,projectResult,announcementResult,memberResult,auditResult] = await Promise.all([
      db.from('configkit_business_workspace_tasks').select('id,title,description,status,priority,due_at,created_by,created_at').eq('workspace_id',workspace.id).order('created_at',{ascending:false}).limit(100),
      db.from('configkit_business_workspace_projects').select('id,name,description,status,created_by,created_at').eq('workspace_id',workspace.id).order('created_at',{ascending:false}).limit(100),
      db.from('configkit_business_workspace_announcements').select('id,title,body,status,created_by,created_at').eq('workspace_id',workspace.id).eq('status','published').order('created_at',{ascending:false}).limit(50),
      db.from('configkit_business_workspace_members').select('workspace_id,user_id,role,status,created_at').eq('workspace_id',workspace.id).eq('status','active').order('created_at',{ascending:true}),
      canAdmin() ? db.from('configkit_business_workspace_audit').select('id,actor_id,action,entity_type,entity_id,created_at').eq('workspace_id',workspace.id).order('created_at',{ascending:false}).limit(40) : Promise.resolve({data:[],error:null})
    ]);
    for(const [label,result] of [['tasks',taskResult],['projects',projectResult],['announcements',announcementResult],['members',memberResult],['audit',auditResult]]) {
      if(result.error) throw new Error('Could not load workspace '+label+'.');
    }
    tasks=taskResult.data||[];projects=projectResult.data||[];announcements=announcementResult.data||[];members=memberResult.data||[];
    renderMetrics();renderTasks();renderProjects();renderAnnouncements();renderMembers();renderAudit(auditResult.data||[]);
    $('announcement-form').hidden=!canAdmin();
    $('task-form').hidden=!canContribute();
    $('role-note').textContent=role==='owner'?'You are the workspace owner. You can change roles for existing members.':canAdmin()?'Admins can manage workspace projects and announcements. Only the owner can change member roles.':role==='viewer'?'Your viewer role is read-only.':'Your workspace role is '+role+'.';
    $('project-form').hidden=!canManageProjects();
    $('workspace-settings-form').hidden=!canAdmin();
    if(isEnterpriseFamily){$('jobs-panel').hidden=false;$('job-form').hidden=!canManageJobs();}
    $('audit-panel').hidden=false;
  }
  async function boot() {
    if(!clientConfig.supabaseUrl||!clientConfig.supabaseAnonKey||!window.supabase?.createClient){say('Supabase authentication is not configured.',true);return;}
    db=clientConfig.getClient();
    const {data,error}=await db.auth.getSession();
    if(error)throw error;
    if(!data.session){location.replace('login.html');return;}
    user=data.session.user;
    const accountType=user.user_metadata?.account_type||'personal';
    if(accountType!==type){say('This dashboard does not match your selected account type. Open Account Settings to review your account type.',true);return;}
    const {data:membershipRows,error:membershipError}=await db.from('configkit_business_workspace_members').select('workspace_id,role,status,created_at').eq('user_id',user.id).eq('status','active').order('created_at',{ascending:true});
    if(membershipError)throw membershipError;
    if(membershipRows?.length){
      const ids=membershipRows.map(m=>m.workspace_id);
      const {data:workspaceRows,error:workspaceError}=await db.from('configkit_business_workspaces').select('id,owner_id,name,workspace_type,description,settings,created_at').in('id',ids).eq('workspace_type',type).order('created_at',{ascending:true});
      if(workspaceError)throw workspaceError;
      workspace=(workspaceRows||[])[0]||null;
      if(workspace)membership=membershipRows.find(m=>m.workspace_id===workspace.id);
    }
    if(!workspace){
      const fallbackName=isWork?(user.user_metadata?.workplace||user.user_metadata?.display_name||'My Work Workspace'):(user.user_metadata?.organization_name||user.user_metadata?.display_name||(type==='enterprise'?'My Enterprise Workspace':'My Organisation Workspace'));
      say('Setting up your Supabase workspace…');
      const {data:newId,error:createError}=await db.rpc('create_configkit_business_workspace',{p_name:fallbackName.slice(0,120)});
      if(createError)throw createError;
      const {data:newWorkspace,error:loadError}=await db.from('configkit_business_workspaces').select('id,owner_id,name,workspace_type,description,settings,created_at').eq('id',newId).single();
      if(loadError)throw loadError;
      workspace=newWorkspace;
      membership={workspace_id:newId,role:'owner',status:'active'};
    }
    role=membership?.role||'member';
    $('workspace-name').textContent=workspace.name;
    $('workspace-type-label').textContent=type==='work'?'Work account workspace':type==='enterprise'?'Enterprise workspace':'Organisation workspace';
    $('workspace-owner-label').textContent=role==='owner'?'Workspace owner':role.charAt(0).toUpperCase()+role.slice(1);
    $('workspace-description').textContent=workspace.description||'Your workspace data is stored in Supabase and scoped to its active members.';
    $('workspace-app').hidden=false;
    renderFeatures();
    if(!canAdmin()){$('settings-role-note').textContent='Workspace settings are managed by the owner or an admin.';}
    await loadData();
    if(isEnterpriseFamily)await loadJobs();
    say('Connected to Supabase · '+workspace.name);
  }
  $('task-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const title=$('task-title').value.trim();if(!title)return;
    if(!canContribute()){say('Your workspace role is read-only.',true);return;}
    const button=$('task-submit');button.disabled=true;
    const payload={workspace_id:workspace.id,title,description:$('task-description').value.trim(),priority:$('task-priority').value,status:'todo',due_at:$('task-due').value||null,created_by:user.id};
    const {error}=await db.from('configkit_business_workspace_tasks').insert(payload);
    if(error)say('Could not create task. Please try again.',true);else{$('task-form').reset();say('Task added.');await loadData();}
    button.disabled=false;
  });
  $('project-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const name=$('project-name').value.trim();if(!name)return;
    const button=$('project-submit');button.disabled=true;
    const {error}=await db.from('configkit_business_workspace_projects').insert({workspace_id:workspace.id,name,description:$('project-description').value.trim(),created_by:user.id});
    if(error)say('Could not create project. Check that your role is manager or above.',true);else{$('project-form').reset();say('Project created.');await loadData();}
    button.disabled=false;
  });
  $('announcement-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const title=$('announcement-title').value.trim(),body=$('announcement-body').value.trim();if(!title||!body)return;
    const button=$('announcement-submit');button.disabled=true;
    const {error}=await db.from('configkit_business_workspace_announcements').insert({workspace_id:workspace.id,title,body,status:'published',published_at:new Date().toISOString(),created_by:user.id});
    if(error)say('Could not publish announcement. Admin access is required.',true);else{$('announcement-form').reset();say('Announcement published.');await loadData();}
    button.disabled=false;
  });

  if(isEnterpriseFamily)$('job-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(!isEnterpriseFamily||!canManageJobs()){say('Only workspace owners, admins and managers can manage job listings.',true);return;}
    const title=$('job-title').value.trim(),description=$('job-description').value.trim(),url=$('job-application-url').value.trim();
    if(!title||description.length<10)return;
    if(url){try{const parsed=new URL(url);if(!['http:','https:'].includes(parsed.protocol))throw new Error();}catch(_){say('Enter a valid HTTPS or HTTP application URL.',true);return;}}
    const button=$('job-submit');button.disabled=true;
    const {error}=await db.from('configkit_business_jobs').insert({workspace_id:workspace.id,title,department:$('job-department').value.trim(),location:$('job-location').value.trim(),employment_type:$('job-type').value,description,application_url:url,status:$('job-status').value,created_by:user.id,published_at:$('job-status').value==='published'?new Date().toISOString():null});
    if(error)say('Could not save the job listing. Check your workspace role and fields.',true);
    else{$('job-form').reset();say('Job listing saved.');await loadJobs();}
    button.disabled=false;
  });
  $('workspace-settings-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(!canAdmin())return;
    const settings={...(workspace.settings||{}),department:$('workspace-department').value.trim(),team:$('workspace-team').value.trim(),timezone:$('workspace-timezone').value};
    const {error}=await db.from('configkit_business_workspaces').update({name:$('workspace-name-input').value.trim(),description:$('workspace-description-input').value.trim(),settings,updated_at:new Date().toISOString()}).eq('id',workspace.id);
    if(error)say('Could not save workspace settings.',true);else{workspace.name=$('workspace-name-input').value.trim();workspace.description=$('workspace-description-input').value.trim();workspace.settings=settings;$('workspace-name').textContent=workspace.name;$('workspace-description').textContent=workspace.description||'Your workspace data is stored in Supabase and scoped to its active members.';say('Workspace settings saved.');}
  });
  $('feature-search').addEventListener('input',()=>{
    const query=$('feature-search').value.trim().toLowerCase();
    document.querySelectorAll('.feature-card').forEach(card=>{card.hidden=!!query&&!card.textContent.toLowerCase().includes(query);});
  });
  $('settings-prefill').addEventListener('click',()=>{
    $('workspace-name-input').value=workspace?.name||'';
    $('workspace-description-input').value=workspace?.description||'';
    $('workspace-department').value=workspace?.settings?.department||'';
    $('workspace-team').value=workspace?.settings?.team||'';
    $('workspace-timezone').value=workspace?.settings?.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  });
  $('signout').addEventListener('click',async()=>{
    $('signout').disabled=true;const {error}=await db.auth.signOut();
    if(error){say('Could not sign out. Try again.',true);$('signout').disabled=false;return;}
    location.replace('login.html');
  });
  dbReady();
  function dbReady(){boot().catch(error=>{console.error('Workspace dashboard error:',error);say(error.message||'Could not load the workspace. Refresh and try again.',true);});}
  db?.auth?.onAuthStateChange?.((_event,session)=>{if(!session)location.replace('login.html');});
})();