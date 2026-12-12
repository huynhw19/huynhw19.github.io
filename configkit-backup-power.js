(()=>{'use strict';
const cfg=window.CONFIGKIT_AUTH||{},$=id=>document.getElementById(id);
const db=cfg.supabaseUrl&&cfg.supabaseAnonKey&&window.supabase?.createClient?window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
const BUCKET='configkit-account-backups',REPO='https://codeload.github.com/Huynhw19/huynhw19.github.io/zip/refs/heads/main';
const TABLES=[['configkit_notes','user_id'],['configkit_profiles','user_id'],['configkit_profile_versions','user_id'],['drive_items','user_id'],['saved_profiles','user_id'],['configkit_forms','user_id'],
 ['configkit_account_settings','user_id'],['planner_items','user_id'],['configkit_tasks','user_id'],['configkit_contacts','user_id'],['configkit_projects','user_id'],['habits','user_id'],['habit_entries','user_id'],['configkit_notifications','user_id'],['configkit_user_themes','user_id'],['configkit_shortcuts','user_id'],['configkit_ai_conversations','user_id'],['configkit_ai_memory_settings','user_id'],['configkit_ai_memories','user_id'],['configkit_ai_preferences','user_id'],['configkit_saved_searches','user_id'],['configkit_maths_progress','user_id'],['configkit_maths_bookmarks','user_id'],['configkit_maths_preferences','user_id'],['configkit_timer_presets','user_id'],['configkit_timer_history','user_id'],['youtube_studio_projects','user_id'],['youtube_saved_videos','user_id'],['scratch_projects','owner_id'],['scratch_project_versions','created_by'],['drive_documents','owner_id'],['drive_document_versions','owner_id'],['drive_saved_views','user_id']
];
const SECRET=/token|secret|ciphertext|password|credential|api.?key|private.?key/i;
let user=null,busy=false,latest=null;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const say=(s,bad=false)=>{const e=$('ck-full-status');if(e){e.textContent=s;e.classList.toggle('error',bad)}};
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const download=(blob,name)=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)};
function mount(){
 const old=$('ck-full-backup');if(old)return;
 const root=document.createElement('section');root.id='ck-full-backup';root.className='panel';root.style.marginTop='1rem';
 root.innerHTML='<h2>🌐 Complete ConfigKit backup</h2><p class="muted">Back up supported account and tool records, plus download a separate archive of the website source code.</p><div class="included"><div>👤 <strong>Account workspace</strong><small>Settings, preferences and owned records</small></div><div>🧰 <strong>Tool data</strong><small>Planner, AI, Drive Studio, Maths, Timer and more</small></div><div>💻 <strong>Website source</strong><small>HTML, CSS, JavaScript and documentation from GitHub</small></div><div>🔐 <strong>Privacy checks</strong><small>Secret-bearing integration and vault tables excluded</small></div></div><div class="actions"><button class="primary" id="ck-full-create">Back up account & tools</button><button id="ck-full-source">Download website source ZIP</button><button id="ck-full-local" disabled>Download latest account backup</button></div><div class="field"><label for="ck-full-file">Restore account backup (.json)</label><input id="ck-full-file" type="file" accept=".json,application/json"></div><div class="actions"><button id="ck-full-restore" disabled>Preview and restore missing records</button></div><div id="ck-full-status" class="status" role="status" aria-live="polite">Sign in to use complete backups.</div><p class="footnote">Website source is downloaded separately from GitHub. Account backup archives exclude passwords, sessions, MFA data, encrypted integration tokens, API keys, and password-vault contents. Restore adds only missing rows and does not overwrite existing records. Some storage-based files and unsupported tools remain outside this account-data archive.</p><details><summary>30 backup & recovery capabilities</summary><ol><li>One-click account backup</li><li>Multi-tool data collection</li><li>Account settings export</li><li>Planner backup</li><li>Tasks backup</li><li>Contacts backup</li><li>Projects backup</li><li>Habits backup</li><li>AI conversations backup</li><li>AI preferences backup</li><li>AI memory backup</li><li>Drive Studio documents backup</li><li>Drive document versions backup</li><li>Saved Drive views backup</li><li>Shortcuts backup</li><li>Maths progress backup</li><li>Maths preferences backup</li><li>Timer presets backup</li><li>Timer history backup</li><li>YouTube Studio project backup</li><li>Saved video metadata backup</li><li>Scratch project metadata backup</li><li>Theme backup</li><li>Notification backup</li><li>SHA-256 integrity check</li><li>Private Supabase cloud copy</li><li>Local JSON download</li><li>Website source ZIP download</li><li>Restore preview and validation</li><li>Restore missing records without overwriting existing rows</li></ol></details>';
 $('workspace').append(root);
 $('ck-full-create').onclick=create;
 $('ck-full-source').onclick=()=>{const a=document.createElement('a');a.href=REPO;a.target='_blank';a.rel='noopener';a.download='';a.click();say('Opening the GitHub website source ZIP. Keep this separate from your account backup.')};
 $('ck-full-local').onclick=()=>latest&&download(latest.blob,'configkit-complete-account-backup.json');
 $('ck-full-file').onchange=()=>{$('ck-full-restore').disabled=!$('ck-full-file').files[0]};
 $('ck-full-restore').onclick=restore;
}
async function fetchRows(table,key){
 let out=[],offset=0;for(;;){const {data,error}=await db.from(table).select('*').eq(key,user.id).range(offset,offset+499);if(error){if(/does not exist|could not find the table/i.test(error.message))return {rows:[],skipped:'table unavailable'};throw new Error('Could not back up '+table+': '+error.message)}out.push(...(data||[]));if(!data||data.length<500)break;offset+=500;if(offset>20000)throw new Error(table+' exceeds the browser export limit.')}return {rows:out};
}
async function create(){
 if(busy)return;busy=true;$('ck-full-create').disabled=true;
 try{say('Collecting supported account and tool records…');const tables={};let total=0;
 for(const [table,key] of TABLES){const result=await fetchRows(table,key);if(result.skipped)continue;const safe=result.rows.map(row=>{const copy={...row};for(const k of Object.keys(copy))if(SECRET.test(k))delete copy[k];return copy});tables[table]={ownerColumn:key,rows:safe};total+=safe.length;}
 const core={format:'configkit-complete-account-backup',version:1,createdAt:new Date().toISOString(),account:{id:user.id},tables,notice:'This archive excludes secrets and does not contain website source code or Storage objects.'};
 const digest=await sha(JSON.stringify(core)),archive={...core,integrity:{algorithm:'SHA-256',digest}},blob=new Blob([JSON.stringify(archive)],{type:'application/json'});
 if(blob.size>90*1024*1024)throw new Error('Backup exceeds the 90 MB archive limit.');
 latest={blob,archive};$('ck-full-local').disabled=false;
 const id=crypto.randomUUID(),path=user.id+'/'+id+'/complete-account.json';
 const {error:up}=await db.storage.from(BUCKET).upload(path,blob,{contentType:'application/json',upsert:false,cacheControl:'3600'});if(up)throw new Error('Local backup is ready, but cloud upload failed: '+up.message);
 const counts=Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,v.rows.length]));
 const {error:ins}=await db.from('configkit_backups').insert({id,user_id:user.id,name:'Complete ConfigKit account backup',storage_path:path,file_size:blob.size,checksum:await sha(await blob.text()),format_version:1,record_counts:counts,storage_file_count:0});
 if(ins){await db.storage.from(BUCKET).remove([path]);throw new Error('Cloud file uploaded but backup history could not be saved: '+ins.message)}
 download(blob,'configkit-complete-account-backup.json');say('Complete account backup created: '+total+' records across '+Object.keys(tables).length+' tool tables. A private cloud copy and local download are ready. Download website source separately using the button above.');
 }catch(e){say(e.message||'Backup failed.',true)}finally{busy=false;$('ck-full-create').disabled=false}
}
async function restore(){
 if(busy)return;const f=$('ck-full-file').files[0];if(!f)return;busy=true;$('ck-full-restore').disabled=true;
 try{if(f.size>90*1024*1024)throw new Error('Backup file exceeds 90 MB.');const archive=JSON.parse(await f.text());if(archive.format!=='configkit-complete-account-backup'||archive.version!==1||!archive.tables||archive.integrity?.algorithm!=='SHA-256')throw new Error('Unsupported or incomplete account backup.');const core={format:archive.format,version:archive.version,createdAt:archive.createdAt,account:archive.account,tables:archive.tables,notice:archive.notice};if(await sha(JSON.stringify(core))!==archive.integrity.digest)throw new Error('Integrity check failed. The archive may have changed or been damaged.');
 const entries=Object.entries(archive.tables),total=entries.reduce((n,[,v])=>n+(v.rows||[]).length,0),summary=entries.map(([t,v])=>t+': '+v.rows.length).join('\n');
 if(!confirm('Restore missing records to your signed-in account?\n\n'+summary+'\n\nTotal: '+total+' records. Existing rows will not be overwritten.'))return;
 let inserted=0,skipped=0;
 for(const [table,section] of entries){if(!Array.isArray(section.rows)||!['user_id','owner_id','created_by'].includes(section.ownerColumn))throw new Error('Invalid table section: '+table);const rows=section.rows.map(r=>({...r,[section.ownerColumn]:user.id}));for(let i=0;i<rows.length;i+=100){const conflict=['configkit_account_settings','configkit_ai_memory_settings','configkit_ai_preferences','configkit_maths_preferences'].includes(table)?'user_id':'id';const {data,error}=await db.from(table).upsert(rows.slice(i,i+100),{onConflict:conflict,ignoreDuplicates:true}).select('*');if(error)throw new Error('Restore stopped at '+table+': '+error.message);const n=data?.length||0;inserted+=n;skipped+=rows.slice(i,i+100).length-n;}}
 say('Restore finished. Added '+inserted+' missing records; '+skipped+' existing records were left unchanged. Review each tool to confirm its data.');
 }catch(e){say(e.message||'Restore failed.',true)}finally{busy=false;$('ck-full-restore').disabled=!$('ck-full-file').files[0]}
}
if(!db)return;
db.auth.getSession().then(({data,error})=>{if(error)throw error;if(!data.session)return;user=data.session.user;mount()}).catch(e=>console.warn('ConfigKit complete backup panel:',e));
db.auth.onAuthStateChange((event,session)=>{if(session?.user){user=session.user;mount()}});
})();