(()=>{'use strict';
const MIME='application/vnd.configkit.design+json',BUCKET='configkit-drive-files';
const $=id=>document.getElementById(id),config=window.CONFIGKIT_AUTH;
const actions=document.querySelector('.intro .actions');
if(!actions||!window.ConfigKitDesignStudio||!config?.supabaseUrl||!config?.supabaseAnonKey||!window.supabase?.createClient)return;
const db=window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:config.sessionStorageKey}});
let user=null,docId=new URLSearchParams(location.search).get('id'),doc=null,item=null,revision=0,channel=null,canEdit=false,lastSaved='',remotePending=null;
const say=t=>{const s=$('status');if(s){s.textContent=t;s.setAttribute('aria-live','polite')}};
const snapshot=()=>window.ConfigKitDesignStudio.getSnapshot();
const packed=()=>({configkit_design:1,snapshot:snapshot()});
const sizeOf=v=>new TextEncoder().encode(JSON.stringify(v)).length;
const safeName=s=>String(s||'Untitled design').replace(/[\\/:*?"<>|]/g,'-').trim().slice(0,150)||'Untitled design';
function addButton(id,label,primary=false){let b=document.createElement('button');b.id=id;b.textContent=label;if(primary)b.className='primary';actions.append(b);return b}
const saveBtn=addButton('cloud-save','Save to Drive',true),openBtn=addButton('cloud-open','Open from Drive'),shareBtn=addButton('cloud-share','Manage sharing');
const presence=document.createElement('p');presence.id='cloud-presence';presence.className='muted small';presence.style.margin='8px 0';actions.after(presence);
const modal=document.createElement('section');modal.id='cloud-picker';modal.className='panel';modal.hidden=true;modal.innerHTML='<div class="actions" style="justify-content:space-between"><strong>Your saved designs</strong><button type="button" id="cloud-picker-close">Close</button></div><div id="cloud-design-list" class="layers"></div>';document.querySelector('main').prepend(modal);
function fileTitle(){const t=prompt('Name this design in ConfigKit Drive:',doc?.title||'My design');return t===null?null:safeName(t)}
async function getUser(){const {data,error}=await db.auth.getSession();if(error)throw error;if(!data.session){if(docId){location.href='login.html?next='+encodeURIComponent('design-studio.html?id='+docId);return false}say('Sign in to connect Design Studio to your private ConfigKit Drive.');return false}user=data.session.user;return true}
function setEditState(){saveBtn.disabled=!canEdit;saveBtn.textContent=docId?(canEdit?'Save changes to Drive':'View only'):'Save to Drive';}
async function loadDocument(id){
 const {data:d,error}=await db.from('drive_documents').select('id,owner_id,workspace_id,title,document_type,content,revision,updated_at').eq('id',id).single();if(error)throw error;
 const {data:i,error:ie}=await db.from('drive_items').select('id,user_id,name,mime_type,document_id,workspace_id').eq('document_id',id).maybeSingle();if(ie)throw ie;if(!i||i.mime_type!==MIME)throw new Error('This Drive item is not a Design Studio file.');
 doc=d;item=i;docId=id;revision=Number(d.revision||1);history.replaceState(null,'',location.pathname+'?id='+encodeURIComponent(id));
 canEdit=d.owner_id===user.id;
 if(!canEdit){const {data:share,error:se}=await db.from('drive_item_shares').select('permission,expires_at').eq('drive_item_id',i.id).eq('shared_with_user_id',user.id).maybeSingle();if(se)throw se;canEdit=share?.permission==='editor'&&(!share.expires_at||new Date(share.expires_at)>new Date())}
 if(!canEdit&&d.workspace_id){const {data:m,error:me}=await db.from('configkit_cloud_workspace_members').select('role').eq('workspace_id',d.workspace_id).eq('user_id',user.id).maybeSingle();if(me)throw me;canEdit=['owner','admin','developer'].includes(m?.role)}
 const content=d.content||{},state=content.snapshot||content.design||content;
 if(!state||!Array.isArray(state.items))throw new Error('The saved design format is not recognised.');
 window.ConfigKitDesignStudio.loadSnapshot(state);lastSaved=JSON.stringify(state);
 document.title=d.title+' — Design Studio';say((canEdit?'Opened from your ConfigKit Drive.':'Opened shared design in view-only mode.')+' Last saved '+new Date(d.updated_at).toLocaleString()+'.');
 setEditState();connectRealtime();
}
function connectRealtime(){
 if(channel)db.removeChannel(channel);
 channel=db.channel('drive-doc:'+docId,{config:{private:true,presence:{key:user.id}}})
 .on('postgres_changes',{event:'UPDATE',schema:'public',table:'drive_documents',filter:'id=eq.'+docId},payload=>{
  const latest=payload.new;if(!latest||Number(latest.revision)<=revision)return;
  const local=JSON.stringify(snapshot());
  if(local===lastSaved){const state=latest.content?.snapshot||latest.content?.design;if(state){doc=latest;revision=Number(latest.revision||1);window.ConfigKitDesignStudio.loadSnapshot(state);lastSaved=JSON.stringify(state);say('Live update received from a collaborator.')} }
  else{remotePending=latest;say('A collaborator saved a newer version. Save your work after reviewing their changes, or reload this design to see theirs.')}
 })
 .on('presence',{event:'sync'},()=>{const n=Object.keys(channel.presenceState()).length;presence.textContent='Live collaboration · '+n+' participant'+(n===1?'':'s')+' online'})
 .subscribe(async status=>{if(status==='SUBSCRIBED'){await channel.track({user_id:user.id,joined_at:new Date().toISOString()});presence.textContent='Live collaboration connected'}else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){presence.textContent='Live collaboration is unavailable right now'}});
}
async function saveToDrive(){
 if(!user){if(!await getUser())return}
 const state=packed(),bytes=sizeOf(state);if(bytes>50*1024*1024)throw new Error('This design is too large for ConfigKit Drive.');
 const title=docId?doc.title:fileTitle();if(!title)return;
 saveBtn.disabled=true;say('Saving design to your private ConfigKit Drive…');
 try{
  if(!docId){
   const id=crypto.randomUUID(),now=new Date().toISOString();
   const {data:d,error}=await db.from('drive_documents').insert({id,owner_id:user.id,workspace_id:null,title,document_type:'presentation',content:state,revision:1,updated_at:now}).select('id,owner_id,workspace_id,title,document_type,content,revision,updated_at').single();if(error)throw error;
   const {data:i,error:ie}=await db.from('drive_items').insert({id:crypto.randomUUID(),user_id:user.id,parent_id:null,item_type:'file',name:title+'.ckdesign',storage_path:null,storage_bucket:BUCKET,mime_type:MIME,size_bytes:bytes,workspace_id:null,document_id:id}).select('id,user_id,name,mime_type,document_id,workspace_id').single();
   if(ie){await db.from('drive_documents').delete().eq('id',id);throw ie}
   doc=d;item=i;docId=id;revision=1;history.replaceState(null,'',location.pathname+'?id='+encodeURIComponent(id));connectRealtime();
  }else{
   const next=revision+1;
   const {data,error}=await db.from('drive_documents').update({title,content:state,updated_at:new Date().toISOString(),revision:next}).eq('id',docId).eq('revision',revision).select('id,owner_id,workspace_id,title,document_type,content,revision,updated_at').maybeSingle();
   if(error)throw error;if(!data){say('Another collaborator saved first. Reload the latest version before saving again.');return}
   doc=data;revision=Number(data.revision);
   const {error:ie}=await db.from('drive_items').update({name:title+'.ckdesign',size_bytes:bytes,updated_at:data.updated_at}).eq('id',item.id);if(ie)throw ie;
  }
  lastSaved=JSON.stringify(state);remotePending=null;say('Saved to ConfigKit Drive · '+new Date().toLocaleTimeString());
 }finally{setEditState()}
}
async function showPicker(){
 if(!user&&!await getUser())return;
 const {data:items,error}=await db.from('drive_items').select('id,name,document_id,updated_at').eq('mime_type',MIME).is('deleted_at',null).order('updated_at',{ascending:false}).limit(100);if(error)throw error;
 const ids=(items||[]).map(x=>x.document_id).filter(Boolean);let docs=[];
 if(ids.length){const {data,error:de}=await db.from('drive_documents').select('id,title,updated_at,owner_id').in('id',ids).order('updated_at',{ascending:false});if(de)throw de;docs=data||[]}
 const list=$('cloud-design-list');list.replaceChildren();
 if(!docs.length){list.textContent='No saved designs found in your Drive yet.'}
 docs.forEach(d=>{const b=document.createElement('button');b.className='layer';b.textContent=d.title+' · '+new Date(d.updated_at).toLocaleDateString();b.addEventListener('click',async()=>{try{await loadDocument(d.id);modal.hidden=true}catch(e){say(e.message)}});list.append(b)});
 modal.hidden=false;
}
saveBtn.addEventListener('click',()=>saveToDrive().catch(e=>say('Could not save: '+e.message)));
openBtn.addEventListener('click',()=>showPicker().catch(e=>say('Could not load Drive designs: '+e.message)));
$('cloud-picker-close').addEventListener('click',()=>modal.hidden=true);
shareBtn.addEventListener('click',()=>{if(!docId){say('Save this design to Drive first. Then open Drive to manage who can view or edit it.');return}location.href='drive.html'});
(async()=>{try{if(!await getUser())return;if(docId)await loadDocument(docId);else{canEdit=true;setEditState();presence.textContent='Save to Drive to enable cloud sync and collaboration.'}}catch(e){say('Drive connection error: '+e.message)}})();
})();