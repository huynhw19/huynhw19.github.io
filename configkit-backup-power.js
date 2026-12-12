(()=>{'use strict';
const cfg=window.CONFIGKIT_AUTH||{},$=id=>document.getElementById(id);
const db=cfg.supabaseUrl&&cfg.supabaseAnonKey&&window.supabase?.createClient?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
const BUCKET='configkit-account-backups',REPO='https://codeload.github.com/Huynhw19/huynhw19.github.io/zip/refs/heads/main';
const TABLES=[
 ['configkit_account_settings','user_id'],['planner_items','user_id'],['configkit_tasks','user_id'],['configkit_contacts','user_id'],['configkit_projects','user_id'],['habits','user_id'],['habit_entries','user_id'],['configkit_notifications','user_id'],['configkit_user_themes','user_id'],['configkit_shortcuts','user_id'],['configkit_ai_conversations','user_id'],['configkit_ai_memory_settings','user_id'],['configkit_ai_memories','user_id'],['configkit_ai_preferences','user_id'],['configkit_saved_searches','user_id'],['configkit_maths_progress','user_id'],['configkit_maths_bookmarks','user_id'],['configkit_maths_preferences','user_id'],['configkit_timer_presets','user_id'],['configkit_timer_history','user_id'],['youtube_studio_projects','user_id'],['youtube_saved_videos','user_id'],['scratch_projects','owner_id'],['scratch_project_versions','created_by'],['drive_documents','owner_id'],['drive_document_versions','owner_id'],['drive_saved_views','user_id']
];
const SECRET=/token|secret|ciphertext|password|credential|api.?key|private.?key/i;
let user=null,busy=false,latest=null;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const say=(s,bad=false)=>{const e=$('ck-full-status');if(e){e.textContent=s;e.classList.toggle('error',bad)}};
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const shaBytes=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
const download=(blob,name)=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)};
function mount(){
 const old=$('ck-full-backup');if(old)return;
 const root=document.createElement('section');root.id='ck-full-backup';root.className='panel';root.style.marginTop='1rem';
 root.innerHTML='<h2>🌐 Complete ConfigKit backup</h2><p class="muted">Create one combined archive containing supported account/tool records and the complete website source ZIP.</p><div class="included"><div>👤 <strong>Account workspace</strong><small>Settings, preferences and owned records</small></div><div>🧰 <strong>Tool data</strong><small>Planner, AI, Drive Studio, Maths, Timer and more</small></div><div>💻 <strong>Website source</strong><small>HTML, CSS, JavaScript and documentation from GitHub</small></div><div>🔐 <strong>Privacy checks</strong><small>Secret-bearing integration and vault tables excluded</small></div></div><div class="actions"><button class="primary" id="ck-full-create">Back up EVERYTHING in one archive</button><button id="ck-full-local" disabled>Download latest complete backup</button></div><div class="field"><label for="ck-full-file">Restore complete backup (.zip)</label><input id="ck-full-file" type="file" accept=".zip,application/zip"></div><div class="actions"><button id="ck-full-restore" disabled>Preview and restore account data</button></div><div id="ck-full-status" class="status" role="status" aria-live="polite">Sign in to use complete backups.</div><p class="footnote">One ZIP contains account data plus the GitHub website source ZIP. Restore safely adds supported account rows; the website source is included for manual recovery, not automatically redeployed. Passwords, sessions, MFA data, secrets, tokens, vault contents and unsupported storage files are excluded.</p><details><summary>30 backup & recovery capabilities</summary><ol><li>One-click account backup</li><li>Multi-tool data collection</li><li>Account settings export</li><li>Planner backup</li><li>Tasks backup</li><li>Contacts backup</li><li>Projects backup</li><li>Habits backup</li><li>AI conversations backup</li><li>AI preferences backup</li><li>AI memory backup</li><li>Drive Studio documents backup</li><li>Drive document versions backup</li><li>Saved Drive views backup</li><li>Shortcuts backup</li><li>Maths progress backup</li><li>Maths preferences backup</li><li>Timer presets backup</li><li>Timer history backup</li><li>YouTube Studio project backup</li><li>Saved video metadata backup</li><li>Scratch project metadata backup</li><li>Theme backup</li><li>Notification backup</li><li>SHA-256 integrity check</li><li>Private Supabase cloud copy</li><li>Single combined ZIP download</li><li>Website source bundled inside archive</li><li>Restore preview and validation</li><li>Restore missing records without overwriting existing rows</li></ol></details>';
 $('workspace').append(root);
 $('ck-full-create').onclick=create;
 $('ck-full-local').onclick=()=>latest&&download(latest.blob,'configkit-complete-backup.zip');
 $('ck-full-file').onchange=()=>{$('ck-full-restore').disabled=!$('ck-full-file').files[0]};
 $('ck-full-restore').onclick=restore;
}
async function fetchRows(table,key){
 let out=[],offset=0;for(;;){const {data,error}=await db.from(table).select('*').eq(key,user.id).range(offset,offset+499);if(error){if(/does not exist|could not find the table/i.test(error.message))return {rows:[],skipped:'table unavailable'};throw new Error('Could not back up '+table+': '+error.message)}out.push(...(data||[]));if(!data||data.length<500)break;offset+=500;if(offset>20000)throw new Error(table+' exceeds the browser export limit.')}return {rows:out};
}
async function create(){
 if(busy)return;if(!window.JSZip)throw new Error('ZIP library is still loading. Refresh and try again.');
 busy=true;$('ck-full-create').disabled=true;
 try{
  say('Collecting supported account and tool records…');const tables={};let total=0;
  for(const [table,key] of TABLES){const result=await fetchRows(table,key);if(result.skipped)continue;const safe=result.rows.map(row=>{const copy={...row};for(const k of Object.keys(copy))if(SECRET.test(k))delete copy[k];return copy});tables[table]={ownerColumn:key,rows:safe};total+=safe.length;}
  if(!window.ConfigKitBuildWorkspaceBackup)throw new Error('Workspace backup engine is unavailable. Refresh and try again.');
  say('Collecting Notes, Forms, Profile Library, Drive and attached files…');const workspaceArchive=await window.ConfigKitBuildWorkspaceBackup();
  const core={format:'configkit-complete-account-backup',version:1,createdAt:new Date().toISOString(),account:{id:user.id},tables,notice:'Excludes secrets, credentials, sessions and Storage objects.'};
  const digest=await sha(JSON.stringify(core)),accountArchive={...core,integrity:{algorithm:'SHA-256',digest}},accountText=JSON.stringify(accountArchive);
  if(accountText.length>90*1024*1024)throw new Error('Account data exceeds the 90 MB limit.');
  say('Downloading the ConfigKit website source from GitHub…');
  const response=await fetch(REPO,{mode:'cors',credentials:'omit',cache:'no-store'});if(!response.ok)throw new Error('GitHub source archive request failed ('+response.status+'). No combined archive was created.');
  const sourceBlob=await response.blob();if(!sourceBlob.size)throw new Error('GitHub returned an empty website source archive.');
  const zip=new window.JSZip();zip.file('account-backup.json',accountText);zip.file('workspace-backup.json',JSON.stringify(workspaceArchive));zip.file('website-source.zip',sourceBlob);
  const manifest={format:'configkit-complete-bundle',version:1,createdAt:new Date().toISOString(),source:'https://github.com/Huynhw19/huynhw19.github.io',sourceArchive:'website-source.zip',accountArchive:'account-backup.json',workspaceArchive:'workspace-backup.json',workspaceSections:['Notes','Forms and submitted responses','Profile Library and profile files','Drive folders and files','Saved-profile history'],accountRecords:total,accountTables:Object.keys(tables).length,websiteSourceBytes:sourceBlob.size,excluded:['passwords','sessions','MFA secrets','integration credentials','API keys','vault contents','unsupported Storage objects'],restoreNote:'Account records can be restored through ConfigKit. Website source is included as a ZIP for manual repository recovery; this browser tool does not overwrite or redeploy GitHub.'};
  zip.file('manifest.json',JSON.stringify(manifest,null,2));
  const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:5}});
  if(blob.size>100*1024*1024)throw new Error('Combined archive exceeds the private Supabase storage limit of 100 MB.');
  const id=crypto.randomUUID(),path=user.id+'/'+id+'/complete-configkit-backup.zip',checksum=await shaBytes(await blob.arrayBuffer());
  say('Uploading the single combined archive to your private Supabase backup storage…');
  const {error:up}=await db.storage.from(BUCKET).upload(path,blob,{contentType:'application/zip',upsert:false});if(up)throw new Error('Combined archive is ready locally, but cloud upload failed: '+up.message);
  const counts=Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,v.rows.length]));counts.website_source_bytes=sourceBlob.size;
  const {error:ins}=await db.from('configkit_backups').insert({id,user_id:user.id,name:'Complete ConfigKit backup (account + website)',storage_path:path,file_size:blob.size,checksum,format_version:2,record_counts:counts,storage_file_count:1});
  if(ins){await db.storage.from(BUCKET).remove([path]);throw new Error('Cloud upload succeeded but backup history could not be saved: '+ins.message)}
  latest={blob,accountArchive,manifest};$('ck-full-local').disabled=false;download(blob,'configkit-complete-backup.zip');
  say('ONE complete backup created! '+total+' account/tool records across '+Object.keys(tables).length+' tables, plus '+(sourceBlob.size/1048576).toFixed(1)+' MB of website source. The same ZIP is saved privately in Supabase and downloaded to your device.');
 }catch(e){say(e.message||'Combined backup failed.',true)}finally{busy=false;$('ck-full-create').disabled=false}
}
async function restore(){
 if(busy)return;const f=$('ck-full-file').files[0];if(!f)return;busy=true;$('ck-full-restore').disabled=true;
 try{
  if(f.size>100*1024*1024)throw new Error('Combined archive exceeds 100 MB.');
  if(!window.JSZip)throw new Error('ZIP library is still loading. Refresh and try again.');
  const zip=await window.JSZip.loadAsync(f),mf=zip.file('manifest.json'),af=zip.file('account-backup.json'),wf=zip.file('workspace-backup.json'),sf=zip.file('website-source.zip');
  if(!mf||!af||!wf||!sf)throw new Error('This ZIP is missing the manifest, account data, workspace files or website source archive.');
  const manifest=JSON.parse(await mf.async('string'));if(manifest.format!=='configkit-complete-bundle'||manifest.version!==1)throw new Error('Unsupported combined backup format.');
  const accountArchive=JSON.parse(await af.async('string')),workspaceArchive=JSON.parse(await wf.async('string'));
  if(!window.ConfigKitRestoreWorkspaceBackup)throw new Error('Workspace restore engine is unavailable. Refresh and try again.');
  const total=Object.values(accountArchive.tables||{}).reduce((n,t)=>n+(t.rows||[]).length,0);if(!confirm('Restore this complete ConfigKit backup?\\n\\nIncludes account/tool records: '+total+'\\nPlus Notes, Forms and responses, Profile Library files, Drive files and saved-profile history.\\nWebsite source is included for manual recovery.\\n\\nExisting account rows are not overwritten; workspace items are restored as new copies.'))return;
  await window.ConfigKitRestoreWorkspaceBackup(workspaceArchive,'combined backup',true);
  await restoreAccountArchive(accountArchive,'combined backup',true);
  say('Combined restore finished. Account/tool records and workspace files were restored. Website source is inside the ZIP as website-source.zip for manual recovery; GitHub was not overwritten.');
 }catch(e){say(e.message||'Restore failed.',true)}finally{busy=false;$('ck-full-restore').disabled=!$('ck-full-file').files[0]}
}
async function restoreAccountArchive(archive,label,preconfirmed=false){
 if(archive.format!=='configkit-complete-account-backup'||archive.version!==1||!archive.tables||archive.integrity?.algorithm!=='SHA-256')throw new Error('Unsupported or incomplete account backup.');
 const core={format:archive.format,version:archive.version,createdAt:archive.createdAt,account:archive.account,tables:archive.tables,notice:archive.notice};
 if(await sha(JSON.stringify(core))!==archive.integrity.digest)throw new Error('Account data integrity check failed.');
 const entries=Object.entries(archive.tables),total=entries.reduce((n,[,v])=>n+(v.rows||[]).length,0),summary=entries.map(([t,v])=>t+': '+v.rows.length).join('\n');
 if(!confirm('Restore account data from '+label+'?\n\n'+summary+'\n\nTotal: '+total+' records. Existing records will not be overwritten. Website source remains inside the ZIP for manual recovery.'))return;
 let inserted=0,skipped=0;
 for(const [table,section] of entries){
  if(!Array.isArray(section.rows)||!['user_id','owner_id','created_by'].includes(section.ownerColumn))throw new Error('Invalid table section: '+table);
  const rows=section.rows.map(r=>({...r,[section.ownerColumn]:user.id}));
  for(let i=0;i<rows.length;i+=100){
   const conflict=['configkit_account_settings','configkit_ai_memory_settings','configkit_ai_preferences','configkit_maths_preferences'].includes(table)?'user_id':'id';
   const {data,error}=await db.from(table).upsert(rows.slice(i,i+100),{onConflict:conflict,ignoreDuplicates:true}).select('*');
   if(error)throw new Error('Restore stopped at '+table+': '+error.message);
   const n=data?.length||0;inserted+=n;skipped+=rows.slice(i,i+100).length-n;
  }
 }
 say('Restore finished. Added '+inserted+' missing records; '+skipped+' existing records were left unchanged. Website source remains in the ZIP for manual recovery.');
}
window.addEventListener('configkit:restore-complete-bundle',async e=>{if(!user||busy)return;try{if(!window.ConfigKitRestoreWorkspaceBackup)throw new Error('Workspace restore engine is unavailable.');await window.ConfigKitRestoreWorkspaceBackup(e.detail.archive.workspace,e.detail.label||'cloud combined backup',false);await restoreAccountArchive(e.detail.archive.account,e.detail.label||'cloud combined backup',false)}catch(err){say(err.message||'Restore failed.',true)}});

if(!db)return;
db.auth.getSession().then(({data,error})=>{if(error)throw error;if(!data.session)return;user=data.session.user;mount()}).catch(e=>console.warn('ConfigKit complete backup panel:',e));
db.auth.onAuthStateChange((event,session)=>{if(session?.user){user=session.user;mount()}});
})();