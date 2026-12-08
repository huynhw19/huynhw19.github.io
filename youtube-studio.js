(()=>{'use strict';
const guest=[
['Video idea board','Planning','Capture ideas, hooks and audience questions.'],['Content calendar','Planning','Map a realistic publishing schedule.'],['Series planner','Planning','Group related videos into a series.'],['Script outline','Planning','Build an intro, sections and closing outline.'],['Hook workshop','Planning','Draft several opening approaches.'],['Shot list','Planning','Organize scenes and supporting footage.'],['Research checklist','Planning','Track sources and fact-checking tasks.'],['Collaboration brief','Planning','Prepare a clear brief for collaborators.'],['Title brainstormer','Metadata','Draft and compare title options.'],['Description builder','Metadata','Prepare a structured video description.'],['Tag organizer','Metadata','Group topic tags for easy reuse.'],['Hashtag helper','Metadata','Plan relevant hashtags.'],['Thumbnail brief','Metadata','Write a visual brief for a thumbnail.'],['Thumbnail checklist','Metadata','Review clarity, contrast and relevance.'],['Chapter planner','Metadata','Draft timestamps and chapter names.'],['Accessibility checklist','Publishing','Review captions, transcripts and context.'],['Upload checklist','Publishing','Prepare assets and details before upload.'],['Shorts repurposing plan','Publishing','Adapt a longer idea into short segments.'],['Premiere checklist','Publishing','Plan reminders and viewer information.'],['End-screen plan','Publishing','Plan useful next steps for viewers.'],['Playlist organizer','Publishing','Group videos into useful learning paths.'],['Performance notes','Analytics','Record observations from your own analytics.'],['Audience questions log','Community','Collect questions for future videos.'],['Comment response planner','Community','Draft thoughtful, respectful responses.'],['Community post planner','Community','Prepare channel update ideas.'],['Moderation checklist','Community','Set clear, safe comment expectations.'],['Production kanban','Workflow','Track idea, filming, edit and publish stages.'],['Asset inventory','Workflow','List footage, graphics and audio assets.'],['Release checklist','Workflow','Check links, permissions and final details.'],['Creator reflection','Workflow','Record lessons and next experiments.']];
const member=[
['Private cloud projects','Planning','Save project drafts to your Supabase account.'],['Cross-device workspace','Planning','Continue saved planning on another signed-in device.'],['Saved idea library','Planning','Keep a private backlog of video ideas.'],['Reusable script templates','Planning','Store your own reusable outline patterns.'],['Series workspace','Planning','Keep series briefs together.'],['Editorial calendar records','Planning','Save planned publishing dates and notes.'],['Research source notes','Planning','Store source links with your project.'],['Collaboration notes','Planning','Keep private meeting and handoff notes.'],['Title version history','Metadata','Save alternative title drafts.'],['Description templates','Metadata','Keep reusable description structures.'],['Tag collections','Metadata','Save topic tag sets.'],['Thumbnail briefs library','Metadata','Reuse your visual direction notes.'],['Chapter drafts','Metadata','Save chapter plans with each project.'],['Metadata presets','Metadata','Keep your own format presets.'],['Brand voice notes','Metadata','Store consistent channel wording.'],['Publishing queue','Publishing','Maintain your own release queue.'],['Upload readiness records','Publishing','Save per-video preflight status.'],['Short-form backlog','Publishing','Track repurposing ideas.'],['Playlist plans','Publishing','Save playlist structures.'],['Release notes','Publishing','Record what changed before publishing.'],['Analytics snapshots notes','Analytics','Save manually entered insights and context.'],['Performance comparisons','Analytics','Compare your own saved observations.'],['Audience feedback themes','Analytics','Organize themes you notice over time.'],['Comment response drafts','Community','Save replies before posting them yourself.'],['Community post drafts','Community','Keep upcoming post copy.'],['Moderation playbook','Community','Save your channel moderation guidelines.'],['Production task board','Workflow','Keep tasks with project records.'],['Asset reference library','Workflow','Store links and notes for assets.'],['Project archive','Workflow','Keep completed project records.'],['Creator journal','Workflow','Review progress and lessons over time.']];
const $=id=>document.getElementById(id);let client=null,user=null,projects=[],activeTab='tools',editingProjectId=null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function features(){const list=user?member:guest,term=$('feature-search').value.toLowerCase(),cat=$('feature-category').value;const shown=list.filter(x=>(cat==='all'||x[1]===cat)&&(x.join(' ').toLowerCase().includes(term)));$('feature-grid').innerHTML=shown.map((x,i)=>'<article class="feature"><small>'+String(i+1).padStart(2,'0')+' · '+esc(x[1])+'</small><h3>'+esc(x[0])+'</h3><p>'+esc(x[2])+'</p><button class="btn feature-open" type="button" data-feature="'+esc(x[0])+'">Open tool</button></article>').join('')||'<p>No matching features.</p>';$('feature-count').textContent=shown.length+' of 30 features';}
function generateToolResult(item){
const [title,category,description]=item;
const topic=$('tool-topic').value.trim()||'your next video';
const audience=$('tool-audience').value.trim()||'your intended viewers';
const details=$('tool-details').value.trim()||'Add your key points here.';
const lines=details.split(/[\\n,;]+/).map(x=>x.trim()).filter(Boolean);
const bullets=(items)=>items.map((x,i)=>(i+1)+'. '+x).join('\\n');
let output='';
if(category==='Planning'){
 if(/idea board|idea library/i.test(title)) output='VIDEO IDEA BOARD\\nTopic: '+topic+'\\nAudience: '+audience+'\\n\\n'+bullets(['Beginner guide to '+topic,'Common mistakes when learning '+topic,'A step-by-step walkthrough of '+topic,'Myth vs fact: '+topic,'Tools and resources for '+topic,'A real-world example of '+topic,'Frequently asked questions about '+topic,'A quick-start challenge for '+topic,'Behind the scenes: '+topic,'What I wish I knew about '+topic])+'\\n\\nFilter ideas by usefulness, originality and what you can demonstrate.';
 else if(/script/i.test(title)) output='SCRIPT OUTLINE\\nTitle: '+topic+'\\nAudience: '+audience+'\\n\\nHOOK (first 5–15 seconds)\\nState the viewer problem and promise.\\n\\nINTRO\\nExplain why this matters.\\n\\nMAIN SECTIONS\\n'+bullets(lines.length?lines:['Context and setup','Main explanation or demonstration','Example / proof','Common questions'])+'\\n\\nCLOSING\\nSummarize the value and give one clear next step.';
 else if(/hook/i.test(title)) output='HOOK WORKSHOP\\nTopic: '+topic+'\\n\\n'+bullets(['Question: Have you ever wondered about '+topic+'?','Problem: The most confusing part of '+topic+' is easier than it looks.','Outcome: By the end, you will know how to approach '+topic+'.','Curiosity: Here is one thing about '+topic+' people often miss.','Story: I learned an important lesson while working on '+topic+'.']);
 else if(/shot list/i.test(title)) output='SHOT LIST\\nTopic: '+topic+'\\n\\n'+bullets(['Opening / establishing shot','Presenter introduction','Main demonstration, wide shot','Close-up of key details','Supporting B-roll','Screen capture or visual example','Summary / closing shot','Thumbnail still']);
 else if(/calendar|editorial/i.test(title)) output='CONTENT CALENDAR\\nTopic: '+topic+'\\nAudience: '+audience+'\\n\\nWeek 1: Research and outline\\nWeek 2: Record and collect assets\\nWeek 3: Edit, captions and review\\nWeek 4: Publish and review feedback\\n\\nAdjust dates to your actual schedule; leave room for rest and revisions.';
 else output=title.toUpperCase()+'\\nTopic: '+topic+'\\nAudience: '+audience+'\\n\\nObjective\\nWhat should viewers learn or do?\\n\\nKey points\\n'+bullets(lines.length?lines:['Main point one','Main point two','Example or demonstration'])+'\\n\\nNext actions\\n'+bullets(['Gather supporting sources and assets','Draft the structure','Review for accuracy and accessibility']);
}else if(category==='Metadata'){
 if(/title/i.test(title)) output='TITLE OPTIONS\\nTopic: '+topic+'\\n\\n'+bullets([topic+': A beginner-friendly guide','How to get started with '+topic,''+topic+' explained step by step','5 things to know about '+topic,'What I learned about '+topic])+'\\n\\nChoose an accurate title that matches the actual video.';
 else if(/description/i.test(title)) output='VIDEO DESCRIPTION\\n\\n'+topic+'\\n\\nIn this video, '+audience+' will explore '+topic+'.\\n\\nIN THIS VIDEO\\n'+bullets(lines.length?lines:['Introduction','Main points','Examples and next steps'])+'\\n\\nRESOURCES\\nAdd only links you have checked.\\n\\nCHAPTERS\\nAdd timestamps after editing.\\n\\n#'+topic.replace(/[^a-z0-9]/gi,'');
 else if(/tag|hashtag/i.test(title)) output='KEYWORD SET\\nTopic: '+topic+'\\n\\n'+[topic,...lines,'beginner guide','how to','tutorial','explained','tips'].map(x=>'#'+x.toLowerCase().replace(/[^a-z0-9]+/g,'')).join('  ')+'\\n\\nUse only relevant terms; avoid misleading or unrelated tags.';
 else if(/chapter/i.test(title)) output='CHAPTER PLAN\\n\\n00:00 Introduction\\n01:00 What you need to know\\n03:00 '+topic+' explained\\n06:00 Examples and details\\n09:00 Common questions\\n11:00 Summary\\n\\nReplace placeholder times with exact timestamps after editing.';
 else output=title.toUpperCase()+'\\nTopic: '+topic+'\\nAudience: '+audience+'\\n\\nVisual / metadata direction\\n'+details+'\\n\\nChecklist\\n'+bullets(['Clear and readable on mobile','Accurately represents the video','Consistent with channel style','No misleading claims or clutter']);
}else if(category==='Publishing'){
 output=title.toUpperCase()+'\\nVideo: '+topic+'\\n\\nPRE-PUBLISH CHECKLIST\\n'+bullets(['Title and description reviewed','Thumbnail is clear and accurate','Captions checked and corrected','Copyright and permissions checked','Audience setting and visibility reviewed','Links and end screen tested','Playlist and chapters reviewed','Final playback check completed','Publish date and time confirmed','Post-publish follow-up planned'])+'\\n\\nNotes\\n'+details;
}else if(category==='Analytics'){
 output=title.toUpperCase()+'\\nVideo / metric: '+topic+'\\nAudience context: '+audience+'\\n\\nOBSERVATIONS\\n'+details+'\\n\\nREVIEW FRAMEWORK\\n'+bullets(['Record the metric and date range','Compare with a similar video and similar time window','Note traffic source and audience context','Separate correlation from likely causes','Choose one small experiment','Review the result before drawing conclusions'])+'\\n\\nEnter real channel metrics; this tool does not fetch YouTube analytics.';
}else if(category==='Community'){
 output=title.toUpperCase()+'\\nTopic: '+topic+'\\nAudience: '+audience+'\\n\\nDRAFT\\n'+(details==='Add your key points here.'?'Thanks for sharing your thoughts about '+topic+'. I appreciate the feedback and will take it into account.':details)+'\\n\\nREVIEW BEFORE POSTING\\n'+bullets(['Be respectful and clear','Do not share private information','Answer the actual question','Avoid escalating arguments','Check links and factual claims']);
}else{
 output=title.toUpperCase()+'\\nProject: '+topic+'\\n\\nTASK BREAKDOWN\\n'+bullets(lines.length?lines:['Define the outcome','Gather materials and references','Complete the first draft','Review and improve','Prepare final delivery'])+'\\n\\nSTATUS TRACKER\\nTo do:\\nIn progress:\\nDone:';
}
return output+'\\n\\nTool: '+title+'\\n'+description;
}
function openFeature(title){
const list=user?member:guest, item=list.find(x=>x[0]===title);if(!item)return;
$('workbench-category').textContent=item[1].toUpperCase()+' TOOL';
$('workbench-title').textContent=item[0];$('workbench-description').textContent=item[2];
$('tool-topic').value=item[0];$('tool-audience').value='Your target viewers';$('tool-details').value='';$('workbench-content').value=generateToolResult(item);$('workbench-status').textContent=user?'Your work can be saved privately to your Supabase account.':'Your work is saved in this browser unless you sign in.';
$('feature-workbench').hidden=false;$('feature-workbench').scrollIntoView({behavior:'smooth',block:'start'});
}
async function saveWorkbench(){
const title=$('workbench-title').textContent, content=$('workbench-content').value.trim();
if(!content){$('workbench-status').textContent='Add some notes before saving.';return;}
const item=(user?member:guest).find(x=>x[0]===title);
const record={title,description:content,format:'Long-form',stage:'Planning',tags:[item?.[1]||'Creator tool','feature-workspace']};
if(user){const {error}=await client.from('youtube_studio_projects').insert(record);if(error){$('workbench-status').textContent='Save failed: '+error.message;return;}}
else{try{projects=JSON.parse(localStorage.getItem('ck-youtube-guest-projects')||'[]')}catch{projects=[];}
projects.unshift({id:crypto.randomUUID(),...record,updated_at:new Date().toISOString()});
try{localStorage.setItem('ck-youtube-guest-projects',JSON.stringify(projects.slice(0,50)));}catch{$('workbench-status').textContent='Browser storage is full or unavailable.';return;}}
$('workbench-status').textContent=user?'Saved privately to your Supabase projects.':'Saved to this browser. Sign in to sync projects across devices.';
loadProjects();
}
function tab(name){activeTab=name;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));['tools','editor','saved'].forEach(n=>$(n+'-view').hidden=n!==name);if(name==='saved')loadProjects();}
function renderAuth(){ $('account-state').textContent=user?'Signed in':'Guest mode';loadSavedVideoLinks();$('workspace-title').textContent=user?'Your private creator workspace':'Guest creator tools';$('workspace-copy').textContent=user?'All 30 member features are available. Your saved projects are private to your account.':'All 30 guest tools work without any account. Optional email sign-in adds private cloud sync.';$('sign-in').hidden=!!user;$('email-signin').parentElement.hidden=!!user;$('sign-out').hidden=!user;$('auth-note').textContent=user?'Signed in. Saved projects are protected by Supabase row-level security.':'Guest mode: use all creator tools without Google, a phone number or an account. Drafts stay in this browser.';features();loadProjects();}
async function migrateGuestProjects(){
if(!user||!client)return;
let local=[];try{local=JSON.parse(localStorage.getItem('ck-youtube-guest-projects')||'[]')}catch{return;}
if(!Array.isArray(local)||!local.length)return;
const rows=local.slice(0,50).map(p=>({title:String(p.title||'Untitled').slice(0,120),description:String(p.description||'').slice(0,5000),format:['Long-form','Shorts','Live stream','Premiere'].includes(p.format)?p.format:'Long-form',stage:['Idea','Planning','Recording','Editing','Ready to publish','Published'].includes(p.stage)?p.stage:'Idea',tags:Array.isArray(p.tags)?p.tags.map(String).slice(0,20):[]}));
const {error}=await client.from('youtube_studio_projects').insert(rows);
if(error){$('auth-note').textContent='Your guest drafts remain saved on this device. Cloud import needs attention: '+error.message;return;}
localStorage.removeItem('ck-youtube-guest-projects');
$('auth-note').textContent='Your guest drafts were imported into your private Supabase workspace.';
}
async function loadProjects(){if(user){const {data,error}=await client.from('youtube_studio_projects').select('id,title,description,format,stage,tags,updated_at').order('updated_at',{ascending:false}).limit(100);if(error){$('saved-projects').textContent='Could not load saved projects: '+error.message;return;}projects=data||[];}else{try{projects=JSON.parse(localStorage.getItem('ck-youtube-guest-projects')||'[]')}catch{projects=[];}}$('saved-count').textContent=projects.length;$('saved-projects').innerHTML=projects.length?projects.map(p=>'<article class="saved-item"><div><strong>'+esc(p.title)+'</strong><p>'+esc(p.format)+' · '+esc(p.stage)+' · '+esc((p.tags||[]).join(', '))+'</p></div><div class="saved-actions"><button class="btn" data-edit="'+esc(p.id)+'">Edit</button><button class="btn" data-delete="'+esc(p.id)+'">Delete</button></div></article>').join(''):'<p>No projects saved yet.</p>';}
async function saveProject(e){e.preventDefault();const videoUrl=$('project-youtube-url').value.trim();const baseDescription=$('project-description').value.trim();const record={title:$('project-title').value.trim(),description:baseDescription+(videoUrl?projectVideoMarker+videoUrl:''),format:$('project-format').value,stage:$('project-stage').value,tags:$('project-tags').value.split(',').map(x=>x.trim()).filter(Boolean).slice(0,20),updated_at:new Date().toISOString()};if(!record.title)return;let error;if(user){const query=client.from('youtube_studio_projects');const result=editingProjectId?await query.update(record).eq('id',editingProjectId):await query.insert(record);error=result.error;}else{if(editingProjectId){projects=projects.map(p=>p.id===editingProjectId?{...p,...record,updated_at:new Date().toISOString()}:p);}else{projects.unshift({id:crypto.randomUUID(),...record,updated_at:new Date().toISOString()});}localStorage.setItem('ck-youtube-guest-projects',JSON.stringify(projects.slice(0,50)));}if(error){$('editor-status').textContent='Save failed: '+error.message;return;}editingProjectId=null;$('editor-status').textContent=user?'Project saved privately to Supabase.':'Project saved in this browser. Sign in for private cloud sync.';$('project-form').reset();$('project-form').querySelector('[type=submit]').textContent='Save project';loadProjects();}
function editProject(id){
const p=projects.find(x=>x.id===id);if(!p)return;
editingProjectId=id;$('project-title').value=p.title||'';const savedDescription=String(p.description||'');const marker='\\n\\nYouTube video URL: ';const markerAt=savedDescription.lastIndexOf(marker);$('project-description').value=markerAt>=0?savedDescription.slice(0,markerAt):savedDescription;$('project-youtube-url').value=markerAt>=0?savedDescription.slice(markerAt+marker.length):'';$('quick-video-preview').hidden=true;$('quick-video-frame').src='about:blank';$('quick-video-status').textContent='';
$('project-format').value=p.format||'Long-form';$('project-stage').value=p.stage||'Idea';
$('project-tags').value=(p.tags||[]).join(', ');$('project-form').querySelector('[type=submit]').textContent='Update project';
$('editor-status').textContent='Editing '+p.title;tab('editor');
}
async function removeProject(id){if(user){const {error}=await client.from('youtube_studio_projects').delete().eq('id',id);if(error){$('auth-note').textContent='Delete failed: '+error.message;return;}}else{projects=projects.filter(p=>p.id!==id);localStorage.setItem('ck-youtube-guest-projects',JSON.stringify(projects));}loadProjects();}
async function init(){if(!window.CONFIGKIT_AUTH?.getClient){$('auth-note').textContent='Supabase configuration could not be loaded. Guest tools still work.';renderAuth();return;}try{client=window.CONFIGKIT_AUTH.getClient();const {data}=await client.auth.getSession();user=data.session?.user||null;if(user)await migrateGuestProjects();client.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;if(user)migrateGuestProjects().then(renderAuth);else renderAuth();});}catch(e){$('auth-note').textContent='Account status unavailable: '+e.message;}renderAuth();}
function getYouTubeVideoId(raw){
try{
let value=String(raw||'').trim().replace(/&amp;/g,'&').replace(/^<|>$/g,'');
if(!value)return '';
if(!/^https?:\/\//i.test(value))value='https://'+value;
const url=new URL(value);
const host=url.hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
const isYouTube=host==='youtu.be'||host==='youtube.com'||host.endsWith('.youtube.com')||host==='youtube-nocookie.com'||host.endsWith('.youtube-nocookie.com');
if(!isYouTube)return '';
let candidate='';
if(host==='youtu.be')candidate=url.pathname.split('/').filter(Boolean)[0]||'';
else candidate=url.searchParams.get('v')||'';
if(!candidate){
const match=url.pathname.match(/\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/i);
if(match)candidate=match[1];
}
return /^[A-Za-z0-9_-]{11}$/.test(candidate)?candidate:'';
}catch{return '';}
}
function previewYouTube(raw,frame,container,status){
const id=getYouTubeVideoId(raw);
let fallback=document.getElementById(container.id+'-fallback');
if(!fallback){
fallback=document.createElement('p');
fallback.id=container.id+'-fallback';
fallback.className='youtube-fallback';
container.insertAdjacentElement('afterend',fallback);
}
if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id)){
status.textContent='Enter a valid YouTube video link (youtube.com or youtu.be).';
container.hidden=true;fallback.hidden=true;frame.src='about:blank';return false;
}
frame.src='https://www.youtube-nocookie.com/embed/'+id;
container.hidden=false;
fallback.hidden=false;
fallback.replaceChildren();
fallback.append('Having trouble playing it here? ');
const link=document.createElement('a');
link.href='https://www.youtube.com/watch?v='+id;
link.target='_blank';
link.rel='noopener noreferrer';
link.textContent='Watch this video on YouTube';
fallback.append(link,'. If YouTube says a livestream recording is unavailable, its replay cannot be played; try a regular video instead.');
status.textContent='Preview loaded. If playback is unavailable here, use the YouTube link below.';
return true;
}
const projectVideoMarker='\\n\\nYouTube video URL: ';
$('youtube-url-form').addEventListener('submit',e=>{
e.preventDefault();
previewYouTube($('youtube-video-url').value,$('youtube-video-frame'),$('youtube-video-preview'),$('youtube-url-status'));
});
async function saveVideoLink(inputId,statusId){
const id=getYouTubeVideoId($(inputId).value.trim());
if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id)){$(statusId).textContent='Enter a valid YouTube video URL before saving.';return;}
if(!user||!client){$(statusId).textContent='Sign in with your email first. Saved video links are kept in your Supabase account.';return;}
const url='https://www.youtube.com/watch?v='+id;
const {error}=await client.from('youtube_saved_videos').upsert({user_id:user.id,video_id:id,video_url:url},{onConflict:'user_id,video_id'});
if(error){$(statusId).textContent='Could not save to your account: '+error.message;return;}
$(statusId).textContent='Saved to your Supabase account.';
await loadSavedVideoLinks();
}
async function loadSavedVideoLinks(){
const target=$('saved-video-links');if(!target)return;
if(!user||!client){target.innerHTML='<p>Sign in to see your saved video links.</p>';return;}
const {data,error}=await client.from('youtube_saved_videos').select('id,video_id,video_url,storage_path,file_name,file_size,created_at').order('created_at',{ascending:false}).limit(100);
if(error){target.textContent='Could not load saved videos: '+error.message;return;}
target.innerHTML=data?.length?data.map(v=>'<article class="saved-video-item">'+(v.storage_path?'<span>📁 '+esc(v.file_name||'Saved video file')+' · '+Math.max(1,Math.round((v.file_size||0)/1048576))+' MB</span><button class="btn" type="button" data-download-saved="'+esc(v.id)+'">Download</button>':'<a href="'+esc(v.video_url)+'" target="_blank" rel="noopener noreferrer">YouTube link · '+esc(v.video_id)+'</a>')+'<button class="btn" type="button" data-remove-video="'+esc(v.id)+'">Remove</button></article>').join(''):'<p>No videos saved to this account yet.</p>';
}
async function downloadSelectedVideo(statusId){
if(!user||!client){$(statusId).textContent='Sign in first to store and download a file in your private account.';return;}
const picker=$('video-file-upload'),file=picker?.files?.[0];
if(!file){$(statusId).textContent='Choose a video file you own first, then tap Download again.';picker?.focus();return;}
if(!file.type.startsWith('video/')){$(statusId).textContent='Please choose a video file.';return;}
if(file.size>100*1024*1024){$(statusId).textContent='This file is over the 100 MB limit for this workspace.';return;}
const safeName=file.name.replace(/[^A-Za-z0-9._-]+/g,'_').slice(-100)||'my-video.mp4';
const path=user.id+'/'+Date.now()+'-'+safeName;
$(statusId).textContent='Uploading your file to your private account…';
const {error:uploadError}=await client.storage.from('configkit-videos').upload(path,file,{contentType:file.type||'application/octet-stream',upsert:false});
if(uploadError){$(statusId).textContent='Upload failed: '+uploadError.message;return;}
const {error:recordError}=await client.from('youtube_saved_videos').insert({user_id:user.id,storage_path:path,file_name:safeName,file_size:file.size,mime_type:file.type||'application/octet-stream'});
if(recordError){await client.storage.from('configkit-videos').remove([path]);$(statusId).textContent='File uploaded but could not be added to your saved videos: '+recordError.message;return;}
await loadSavedVideoLinks();
const {data,error}=await client.storage.from('configkit-videos').download(path);
if(error){$(statusId).textContent='File is saved in your account, but download failed: '+error.message;return;}
triggerVideoDownload(data,safeName);
$(statusId).textContent='Video saved to your Supabase account. Download started.';
}
function triggerVideoDownload(blob,name){
const objectUrl=URL.createObjectURL(blob),a=document.createElement('a');
a.href=objectUrl;a.download=name||'saved-video';document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>URL.revokeObjectURL(objectUrl),60000);
}
async function downloadSavedVideo(rowId,statusId='youtube-url-status'){
if(!user||!client)return;
const {data:row,error:rowError}=await client.from('youtube_saved_videos').select('storage_path,file_name').eq('id',rowId).single();
if(rowError||!row?.storage_path){$(statusId).textContent='Could not find that saved video file.';return;}
const {data,error}=await client.storage.from('configkit-videos').download(row.storage_path);
if(error){$(statusId).textContent='Download failed: '+error.message;return;}
triggerVideoDownload(data,row.file_name);
$(statusId).textContent='Download started.';
}
$('quick-video-save').addEventListener('click',()=>saveVideoLink('project-youtube-url','quick-video-status'));
$('quick-video-download').addEventListener('click',()=>downloadSelectedVideo('quick-video-status'));
$('youtube-video-save').addEventListener('click',()=>saveVideoLink('youtube-video-url','youtube-url-status'));
$('youtube-video-download').addEventListener('click',()=>downloadSelectedVideo('youtube-url-status'));
$('saved-video-links')?.addEventListener('click',async e=>{const d=e.target.closest('[data-download-saved]');if(d){downloadSavedVideo(d.dataset.downloadSaved);return;}const b=e.target.closest('[data-remove-video]');if(!b||!user)return;const {data:row}=await client.from('youtube_saved_videos').select('storage_path').eq('id',b.dataset.removeVideo).single();if(row?.storage_path){const {error:storageError}=await client.storage.from('configkit-videos').remove([row.storage_path]);if(storageError){$('youtube-url-status').textContent='Could not remove stored file: '+storageError.message;return;}}const {error}=await client.from('youtube_saved_videos').delete().eq('id',b.dataset.removeVideo);if(error){$('youtube-url-status').textContent='Could not remove saved video: '+error.message;return;}loadSavedVideoLinks();});
$('quick-video-load').addEventListener('click',()=>{
previewYouTube($('project-youtube-url').value,$('quick-video-frame'),$('quick-video-preview'),$('quick-video-status'));
});
$('project-youtube-url').addEventListener('input',()=>{
$('quick-video-preview').hidden=true;$('quick-video-frame').src='about:blank';$('quick-video-status').textContent='';
});
$('feature-grid').addEventListener('click',e=>{const b=e.target.closest('[data-feature]');if(b)openFeature(b.dataset.feature);});
$('close-workbench').addEventListener('click',()=>$('feature-workbench').hidden=true);
$('clear-workbench').addEventListener('click',()=>$('workbench-content').value='');
$('generate-workbench').addEventListener('click',()=>{const item=(user?member:guest).find(x=>x[0]===$('workbench-title').textContent);if(item){$('workbench-content').value=generateToolResult(item);$('workbench-status').textContent='Draft generated. Review and edit it before saving.';}});$('save-workbench').addEventListener('click',saveWorkbench);
$('copy-workbench').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('workbench-content').value);$('workbench-status').textContent='Copied to clipboard.';}catch{$('workbench-status').textContent='Clipboard access is unavailable in this browser.';}});
$('feature-search').addEventListener('input',features);$('feature-category').addEventListener('change',features);document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));$('project-form').addEventListener('submit',saveProject);$('clear-form').addEventListener('click',()=>{editingProjectId=null;$('project-form').reset();$('project-form').querySelector('[type=submit]').textContent='Save project';$('editor-status').textContent='';});$('refresh-saved').addEventListener('click',loadProjects);$('saved-projects').addEventListener('click',e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');if(edit)editProject(edit.dataset.edit);if(del)removeProject(del.dataset.delete)});$('copy-metadata').addEventListener('click',async()=>{const value='Title: '+$('project-title').value+'\nFormat: '+$('project-format').value+'\nDescription: '+$('project-description').value+'\nTags: '+$('project-tags').value;try{await navigator.clipboard.writeText(value);$('editor-status').textContent='Metadata copied.'}catch{$('editor-status').textContent='Clipboard unavailable in this browser.'}});
$('sign-in').addEventListener('click',async()=>{if(!client){$('auth-note').textContent='Cloud sign-in is unavailable right now. Guest mode still works.';return;}const email=$('email-signin').value.trim();if(!email||!$('email-signin').checkValidity()){$('auth-note').textContent='Enter a valid email address to receive a secure sign-in link. No phone number or Google account is needed.';$('email-signin').focus();return;}const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:location.href}});$('auth-note').textContent=error?'Email sign-in could not be sent: '+error.message:'Check your email for a secure sign-in link. You can keep using all guest tools while you wait.';});$('sign-out').addEventListener('click',async()=>{const {error}=await client.auth.signOut();if(error)$('auth-note').textContent=error.message;});renderAuth();init();
})();