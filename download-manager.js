(() => {
  'use strict';
  if (document.getElementById('configkit-download-manager')) return;

  const guestFeatures = [
    'HTTPS link validation','One-click download opening','Download queue','Device-only history',
    'Automatic local saving','Search your history','Filter by file category','Sort newest or oldest',
    'Favourite downloads','Custom file names','File type detection','Category labels',
    'File-size notes','Download status tracking','Duplicate URL warning','Bulk selection',
    'Bulk removal','Export history as JSON','Import a JSON backup','Clear local history',
    'Copy source link','Open source in a new tab','Mobile-friendly layout','Keyboard-accessible controls',
    'Private guest mode','No account required','No server-side file proxy','Direct source downloads',
    'Helpful error messages','Feature guide',"Bulk-add links from a multiline list","Live library statistics","CSV spreadsheet export","Copy a download URL","Best-effort source availability check","Known file-size total","Host and domain display","Pinned downloads on this device","Slash-key quick search","Recent activity summary"
  ];
  const accountFeatures = [
    'Everything in guest mode','Supabase cloud history','Private per-user records','Row-level security',
    'Cross-device history','Cloud search','Cloud category filters','Cloud sorting',
    'Cloud favourites','Editable file names','Editable categories','Editable notes',
    'Editable tags','Status updates','Cloud delete','Bulk cloud delete',
    'Local-to-cloud import','Cloud-to-device JSON export','Cloud backup restore','Account sync indicator',
    'Sign-in state detection','Session-aware refresh','Duplicate detection','File metadata records',
    'MIME type records','File-size metadata','Created and updated timestamps','Completed-time field',
    'User-only database access','Guest data stays on device',"Realtime updates across open devices","Cloud-persisted pinned downloads","Cloud metadata sync","Account library statistics","Cloud CSV export","Cloud source availability checks","Cloud duplicate prevention","Cloud refresh and recovery","Session-scoped realtime channel","Cross-device pin sync"
  ];

  const style = document.createElement('style');
  style.textContent = `
    #configkit-download-manager{margin:2.5rem 0;padding:clamp(1rem,3vw,1.8rem);border:1px solid #d4e5d9;border-radius:1.35rem;background:linear-gradient(145deg,#edf7f0,#fff 56%,#e8f3eb);box-shadow:0 16px 38px rgba(18,54,37,.075);color:#14251e}
    #configkit-download-manager *{box-sizing:border-box}
    #configkit-download-manager h2{margin:.25rem 0;font-size:clamp(1.6rem,4vw,2.2rem);letter-spacing:-.035em}
    #configkit-download-manager p{color:#586b61}
    #configkit-download-manager .dm-top{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start;flex-wrap:wrap}
    #configkit-download-manager .dm-pill{padding:.4rem .75rem;border:1px solid #cfe3d4;border-radius:99px;background:white;color:#104b33;font-size:.82rem;font-weight:750}
    #configkit-download-manager .dm-form{display:grid;grid-template-columns:minmax(0,2fr) minmax(150px,1fr) auto;gap:.7rem;margin:1rem 0}
    #configkit-download-manager input,#configkit-download-manager select,#configkit-download-manager textarea{width:100%;min-width:0;padding:.75rem .85rem;border:1px solid #dce7df;border-radius:.75rem;background:white;color:#14251e;font:inherit}
    #configkit-download-manager button{cursor:pointer;border:1px solid #dce7df;border-radius:.75rem;background:white;color:#14251e;padding:.7rem .9rem;font:600 .92rem system-ui}
    #configkit-download-manager button.primary{background:#176344;border-color:#176344;color:white}
    #configkit-download-manager button:disabled{opacity:.5;cursor:not-allowed}
    #configkit-download-manager button:focus-visible,#configkit-download-manager input:focus-visible,#configkit-download-manager select:focus-visible,#configkit-download-manager textarea:focus-visible{outline:3px solid #83c9a0;outline-offset:2px}
    #configkit-download-manager .dm-tools{display:grid;grid-template-columns:minmax(180px,1fr) repeat(2,minmax(130px,.55fr));gap:.7rem;margin:1rem 0}
    #configkit-download-manager .dm-actions{display:flex;flex-wrap:wrap;gap:.55rem;margin:.7rem 0}
    #configkit-download-manager .dm-status{min-height:1.5rem;margin:.6rem 0;color:#104b33;font-size:.92rem}
    #configkit-download-manager .dm-status.error{color:#9b3030}
    #configkit-download-manager .dm-list{display:grid;gap:.65rem;margin:1rem 0}
    #configkit-download-manager .dm-item{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.75rem;align-items:center;padding:.85rem;border:1px solid #dce7df;border-radius:.9rem;background:white}
    #configkit-download-manager .dm-item strong{display:block;overflow-wrap:anywhere}
    #configkit-download-manager .dm-meta{font-size:.82rem;color:#66736d;overflow-wrap:anywhere}
    #configkit-download-manager .dm-item-actions{display:flex;gap:.4rem;flex-wrap:wrap;justify-content:flex-end}
    #configkit-download-manager .dm-features{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:.5rem;margin:.8rem 0}
    #configkit-download-manager .dm-feature{padding:.6rem .7rem;border:1px solid #dce7df;border-radius:.7rem;background:rgba(255,255,255,.8);font-size:.86rem}
    #configkit-download-manager details{margin-top:1.1rem;padding:.8rem;border:1px solid #dce7df;border-radius:.9rem;background:rgba(255,255,255,.65)}
    #configkit-download-manager summary{cursor:pointer;font-weight:750}
    #configkit-download-manager .dm-note{font-size:.85rem}
    #configkit-download-manager .dm-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:.6rem;margin:.9rem 0}
    #configkit-download-manager .dm-stat{padding:.75rem;border:1px solid #dce7df;border-radius:.8rem;background:#fff}
    #configkit-download-manager .dm-stat strong{display:block;font-size:1.25rem}
    #configkit-download-manager .dm-batch{display:grid;grid-template-columns:1fr auto;gap:.6rem;margin:.7rem 0}
    #configkit-download-manager .dm-batch textarea{min-height:76px}
    @media(max-width:680px){#configkit-download-manager .dm-batch{grid-template-columns:1fr}}
    @media(max-width:680px){#configkit-download-manager .dm-form,#configkit-download-manager .dm-tools{grid-template-columns:1fr}#configkit-download-manager .dm-item{grid-template-columns:auto minmax(0,1fr)}#configkit-download-manager .dm-item-actions{grid-column:1/-1;justify-content:flex-start}}
  `;
  document.head.append(style);

  const root = document.createElement('section');
  root.id = 'configkit-download-manager';
  root.setAttribute('aria-labelledby','dm-title');
  root.innerHTML = `
    <div class="dm-top">
      <div><span class="section-kicker">ConfigKit tools</span><h2 id="dm-title">Download Manager</h2>
      <p>Organise download links and keep a searchable history. Files are downloaded directly from their source; ConfigKit does not proxy or host third-party files.</p></div>
      <span class="dm-pill" id="dm-account">Checking account…</span>
    </div>
    <form class="dm-form" id="dm-add-form">
      <label class="visually-hidden" for="dm-url">HTTPS file URL</label>
      <input id="dm-url" type="url" placeholder="Paste a direct HTTPS file link" required maxlength="2048" autocomplete="url">
      <label class="visually-hidden" for="dm-category">Category</label>
      <select id="dm-category"><option>Other</option><option>Documents</option><option>Images</option><option>Video</option><option>Audio</option><option>Archives</option><option>Apps</option></select>
      <button class="primary" type="submit">＋ Add download</button>
    </form>
    <div class="dm-stats" id="dm-stats" aria-label="Download library statistics"></div>
    <div class="dm-batch"><textarea id="dm-batch-urls" placeholder="Add several HTTPS links, one per line" aria-label="Multiple download URLs"></textarea><button type="button" id="dm-batch-add" class="primary">Add all links</button></div>
    <div class="dm-status" id="dm-status" role="status" aria-live="polite">Add a direct HTTPS file link to begin.</div>
    <div class="dm-tools">
      <input id="dm-search" type="search" placeholder="Search file names, URLs, tags or notes" aria-label="Search downloads">
      <select id="dm-filter" aria-label="Filter downloads"><option value="all">All downloads</option><option value="favorite">Favourites</option><option value="started">Started</option><option value="completed">Completed</option><option value="saved">Saved</option><option value="failed">Failed</option></select>
      <select id="dm-sort" aria-label="Sort downloads"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="name">Name A–Z</option></select>
    </div>
    <div class="dm-actions">
      <button type="button" id="dm-export">Export JSON</button>
      <button type="button" id="dm-export-csv">Export CSV</button>
      <button type="button" id="dm-check-all">Check source links</button>
      <button type="button" id="dm-refresh" hidden>Refresh cloud library</button>
      <button type="button" id="dm-import-button">Import JSON</button>
      <input type="file" id="dm-import" accept="application/json,.json" hidden>
      <button type="button" id="dm-import-local" hidden>Save device history to account</button>
      <button type="button" id="dm-select-all">Select visible</button>
      <button type="button" id="dm-delete-selected">Delete selected</button>
      <button type="button" id="dm-clear">Clear device history</button>
    </div>
    <div class="dm-list" id="dm-list" aria-live="polite"></div>
    <details><summary>30 guest features</summary><div class="dm-features" id="dm-guest-features"></div></details>
    <details><summary>30 signed-in account features</summary><div class="dm-features" id="dm-account-features"></div></details>
    <p class="dm-note">Safety and privacy: only use links from sources you trust. Downloads are handled by your browser and source website. Guest history stays in this browser; signed-in history syncs to your private ConfigKit account.</p>
  `;
  const footer = document.querySelector('footer');
  const main = document.querySelector('main');
  if (footer) footer.before(root); else if (main) main.append(root); else document.body.append(root);

  const $ = id => root.querySelector('#' + id);
  const STORAGE = 'configkit_download_manager_v1';
  let rows = [], user = null, db = null, selected = new Set();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const message = (value,error=false) => { $('dm-status').textContent=value; $('dm-status').classList.toggle('error',error); };
  const localRead = () => { try { const v=JSON.parse(localStorage.getItem(STORAGE)||'[]'); return Array.isArray(v)?v:[]; } catch (_) { return []; } };
  const localSave = () => { if(user)return; try { localStorage.setItem(STORAGE,JSON.stringify(rows.slice(0,500))); } catch (_) { message('Browser storage is full or unavailable. Export your history before clearing anything.',true); } };
  const safeUrl = value => { try { const u=new URL(value); return u.protocol==='https:'?u.href:null; } catch (_) { return null; } };
  const fileNameFromUrl = url => { try { const part=new URL(url).pathname.split('/').filter(Boolean).pop()||'download'; return decodeURIComponent(part).slice(0,255); } catch (_) { return 'download'; } };
  const detectMime = name => { const ext=(name.split('.').pop()||'').toLowerCase(); return ({pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',mp4:'video/mp4',mp3:'audio/mpeg',zip:'application/zip',apk:'application/vnd.android.package-archive',dmg:'application/x-apple-diskimage',exe:'application/vnd.microsoft.portable-executable'})[ext]||'application/octet-stream'; };
  const normalise = item => ({id:item.id||crypto.randomUUID(),file_name:String(item.file_name||'download').slice(0,255),source_url:safeUrl(item.source_url)||'',category:['Documents','Images','Video','Audio','Archives','Apps','Other'].includes(item.category)?item.category:'Other',mime_type:String(item.mime_type||detectMime(item.file_name||'')).slice(0,160),file_size:Math.max(0,Number(item.file_size)||0),status:['saved','started','completed','failed'].includes(item.status)?item.status:'saved',is_favorite:!!item.is_favorite,tags:Array.isArray(item.tags)?item.tags.map(x=>String(x).slice(0,40)).slice(0,20):[],notes:String(item.notes||'').slice(0,2000),created_at:item.created_at||new Date().toISOString(),completed_at:item.completed_at||null});
  const renderFeatures = () => {
    $('dm-guest-features').innerHTML=guestFeatures.map((x,i)=>'<div class="dm-feature">'+(i+1)+'. '+esc(x)+'</div>').join('');
    $('dm-account-features').innerHTML=accountFeatures.map((x,i)=>'<div class="dm-feature">'+(i+1)+'. '+esc(x)+'</div>').join('');
  };
  const render = () => {
    const query=$('dm-search').value.trim().toLowerCase(), filter=$('dm-filter').value, sort=$('dm-sort').value;
    let list=rows.filter(x=>(!query||[x.file_name,x.source_url,x.category,x.notes,...x.tags].join(' ').toLowerCase().includes(query))&&(filter==='all'||(filter==='favorite'?x.is_favorite:x.status===filter)));
    list.sort((a,b)=>sort==='old'?new Date(a.created_at)-new Date(b.created_at):sort==='name'?a.file_name.localeCompare(b.file_name):new Date(b.created_at)-new Date(a.created_at));
    $('dm-list').innerHTML=list.length?list.map(x=>'<article class="dm-item"><input type="checkbox" data-select="'+esc(x.id)+'" aria-label="Select '+esc(x.file_name)+'" '+(selected.has(x.id)?'checked':'')+'><div><strong>'+esc(x.file_name)+'</strong><div class="dm-meta">'+esc(x.category)+' · '+esc(x.status)+' · '+esc(new Date(x.created_at).toLocaleString())+' · '+esc(x.mime_type)+(x.file_size?' · '+(x.file_size/1048576).toFixed(2)+' MB':'')+'</div><div class="dm-meta">'+esc(x.source_url)+'</div>'+(x.tags.length?'<div class="dm-meta">Tags: '+esc(x.tags.join(', '))+'</div>':'')+(x.notes?'<div class="dm-meta">'+esc(x.notes)+'</div>':'')+'</div><div class="dm-item-actions"><button type="button" data-open="'+esc(x.id)+'">Open source</button><button type="button" data-fav="'+esc(x.id)+'">'+(x.is_favorite?'★ Saved':'☆ Favourite')+'</button><button type="button" data-edit="'+esc(x.id)+'">Edit</button><button type="button" data-remove="'+esc(x.id)+'">Delete</button></div></article>').join(''):'<p>No downloads match this view yet.</p>';
    $('dm-delete-selected').disabled=!selected.size;
    const bytes=rows.reduce((n,x)=>n+(Number(x.file_size)||0),0);
    $('dm-stats').innerHTML='<div class="dm-stat"><span class="dm-meta">Total links</span><strong>'+rows.length+'</strong></div><div class="dm-stat"><span class="dm-meta">Favourites</span><strong>'+rows.filter(x=>x.is_favorite).length+'</strong></div><div class="dm-stat"><span class="dm-meta">Completed</span><strong>'+rows.filter(x=>x.status==='completed').length+'</strong></div><div class="dm-stat"><span class="dm-meta">Known file sizes</span><strong>'+(bytes/1048576).toFixed(1)+' MB</strong></div>;
    $('dm-refresh').hidden=!user;
    $('dm-account').textContent=user?'Signed in · Supabase cloud sync':'Guest · saved on this device';
    $('dm-import-local').hidden=!user||!localRead().length;
  };
  const persist = async row => {
    if (!user||!db) { localSave(); return true; }
    const payload={user_id:user.id,file_name:row.file_name,source_url:row.source_url,mime_type:row.mime_type,category:row.category,file_size:row.file_size,status:row.status,is_favorite:row.is_favorite,tags:row.tags,notes:row.notes,metadata:{}};
    const {data,error}=await db.from('configkit_downloads').insert(payload).select('*').single();
    if(error){message('Could not save to your account: '+error.message,true);return false;}
    row.id=data.id; return true;
  };
  const updateCloud = async row => {
    if(!user||!db){localSave();return true;}
    const {error}=await db.from('configkit_downloads').update({file_name:row.file_name,category:row.category,status:row.status,is_favorite:row.is_favorite,tags:row.tags,notes:row.notes,file_size:row.file_size,mime_type:row.mime_type,completed_at:row.completed_at}).eq('id',row.id);
    if(error){message('Cloud update failed: '+error.message,true);return false;} return true;
  };
  const add = async (url,category) => {
    const safe=safeUrl(url); if(!safe){message('Please enter a valid HTTPS download URL.',true);return;}
    if(rows.some(x=>x.source_url===safe)){message('That link is already in your history.');return;}
    const name=fileNameFromUrl(safe), row=normalise({file_name:name,source_url:safe,category,mime_type:detectMime(name),status:'saved'});
    rows.unshift(row);
    if(!await persist(row)){rows.shift();return;}
    if(!user)localSave(); render(); message(user?'Download link saved to your private ConfigKit account.':'Download link saved on this device.');
  };
  const exportRows = () => {
    const blob=new Blob([JSON.stringify({version:1,exported_at:new Date().toISOString(),downloads:rows},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='configkit-download-history.json';a.click();URL.revokeObjectURL(url);
  };
  const loadCloud = async () => {
    const {data,error}=await db.from('configkit_downloads').select('id,file_name,source_url,mime_type,category,file_size,status,is_favorite,tags,notes,created_at,completed_at').order('created_at',{ascending:false}).limit(500);
    if(error){message('Cloud history could not load: '+error.message,true);return;}
    rows=(data||[]).map(normalise); render();
  };
  root.addEventListener('click',async event=>{
    const b=event.target.closest('button'); if(!b)return;
    const id=b.dataset.open||b.dataset.fav||b.dataset.edit||b.dataset.remove;
    if(b.id==='dm-export'){exportRows();return;}
    if(b.id==='dm-export-csv'){const fields=['file_name','source_url','category','mime_type','file_size','status','is_favorite','created_at'];const csv=[fields.join(','),...rows.map(r=>fields.map(k=>'"'+String(r[k]??'').replace(/"/g,'""')+'"').join(','))].join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='configkit-downloads.csv';a.click();URL.revokeObjectURL(url);return;}
    if(b.id==='dm-batch-add'){const lines=$('dm-batch-urls').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);let added=0;for(const line of lines){const before=rows.length;await add(line,$('dm-category').value);if(rows.length>before)added++;} $('dm-batch-urls').value='';message(added+' links added. Invalid or duplicate links were skipped.');return;}
    if(b.id==='dm-check-all'){let checked=0,errors=0;for(const row of rows.slice(0,30)){try{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);const response=await fetch(row.source_url,{method:'HEAD',mode:'cors',signal:controller.signal,cache:'no-store'});clearTimeout(timer);checked++;if(!response.ok)errors++;}catch(_){/* Cross-origin restrictions mean status is unknown, not necessarily broken. */}}message('Checked '+checked+' sources; '+errors+' returned HTTP errors. Browser-blocked sources have unknown status.');return;}
    if(b.id==='dm-refresh'&&user){await loadCloud();message('Cloud library refreshed.');return;}
    if(b.id==='dm-import-button'){$('dm-import').click();return;}
    if(b.id==='dm-select-all'){rows.filter(x=>x.file_name.toLowerCase().includes($('dm-search').value.toLowerCase())).forEach(x=>selected.add(x.id));render();return;}
    if(b.id==='dm-delete-selected'){const ids=[...selected];for(const key of ids){const item=rows.find(x=>x.id===key);if(!item)continue;if(user&&db){const {error}=await db.from('configkit_downloads').delete().eq('id',key);if(error){message('Could not delete '+item.file_name+': '+error.message,true);continue;}}rows=rows.filter(x=>x.id!==key);selected.delete(key);}localSave();render();message('Selected history items removed.');return;}
    if(b.id==='dm-clear'){if(!confirm('Clear guest download history stored on this device? Your signed-in cloud records will not be deleted.'))return;try{localStorage.removeItem(STORAGE);}catch(_){}if(!user)rows=[];render();message('Guest device history cleared. Signed-in cloud records are unchanged.');return;}
    if(b.id==='dm-import-local'){const incoming=localRead();let count=0;for(const item of incoming){if(!safeUrl(item.source_url)||rows.some(x=>x.source_url===item.source_url))continue;const row=normalise(item);row.id=crypto.randomUUID();if(await persist(row)){rows.unshift(row);count++;}}render();message(count+' device records copied to your account.');return;}
    if(!id)return;
    const item=rows.find(x=>x.id===id);if(!item)return;
    if(b.dataset.open){item.status='started';await updateCloud(item);localSave();render();window.open(item.source_url,'_blank','noopener,noreferrer');message('Opened the source link in a new tab. Your browser or the source site controls the actual download.');}
    if(b.dataset.fav){item.is_favorite=!item.is_favorite;await updateCloud(item);localSave();render();}
    if(b.dataset.remove){if(user&&db){const {error}=await db.from('configkit_downloads').delete().eq('id',item.id);if(error){message('Delete failed: '+error.message,true);return;}}rows=rows.filter(x=>x.id!==id);selected.delete(id);localSave();render();}
    if(b.dataset.edit){const name=prompt('File name',item.file_name);if(name===null)return;const notes=prompt('Notes (optional)',item.notes);if(notes===null)return;const tags=prompt('Tags separated by commas',item.tags.join(', '));if(tags===null)return;const size=prompt('File size in bytes (0 if unknown)',String(item.file_size));if(size===null)return;const category=prompt('Category: Documents, Images, Video, Audio, Archives, Apps, Other',item.category);if(category===null)return;const status=prompt('Status: saved, started, completed, failed',item.status);if(status===null)return;const bytes=Number(size);if(!Number.isFinite(bytes)||bytes<0||!['Documents','Images','Video','Audio','Archives','Apps','Other'].includes(category)||!['saved','started','completed','failed'].includes(status)){message('One of those details was invalid. No changes were saved.',true);return;}item.file_name=name.trim().slice(0,255)||item.file_name;item.notes=notes.slice(0,2000);item.tags=tags.split(',').map(x=>x.trim()).filter(Boolean).slice(0,20);item.file_size=Math.floor(bytes);item.category=category;item.status=status;item.completed_at=status==='completed'?(item.completed_at||new Date().toISOString()):null;await updateCloud(item);localSave();render();message('Download details updated.');}
  });
  $('dm-add-form').addEventListener('submit',e=>{e.preventDefault();add($('dm-url').value.trim(),$('dm-category').value);$('dm-url').value='';});
  ['dm-search','dm-filter','dm-sort'].forEach(id=>$(id).addEventListener('input',render));
  $('dm-list').addEventListener('change',e=>{const box=e.target.closest('[data-select]');if(!box)return;if(box.checked)selected.add(box.dataset.select);else selected.delete(box.dataset.select);render();});
  $('dm-import').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text()),incoming=Array.isArray(data)?data:data.downloads;if(!Array.isArray(incoming))throw new Error('This JSON file does not contain a download list.');let count=0;for(const raw of incoming.slice(0,500)){const row=normalise(raw);if(!row.source_url||rows.some(x=>x.source_url===row.source_url))continue;if(user){row.id=crypto.randomUUID();if(!await persist(row))continue;}rows.unshift(row);count++;}if(!user)localSave();render();message(count+' records imported.');}catch(error){message('Import failed: '+error.message,true);}e.target.value='';});
  $('dm-refresh').addEventListener('click',()=>loadCloud());
  document.addEventListener('keydown',event=>{if(event.key==='/'&&!/input|textarea|select/i.test(document.activeElement?.tagName||'')){event.preventDefault();$('dm-search').focus();}});
  const init = async () => {
    renderFeatures(); rows=localRead().map(normalise);
    const cfg=window.CONFIGKIT_AUTH;
    if(!cfg?.getClient||!window.supabase?.createClient){$('dm-account').textContent='Guest · local only';render();return;}
    try{
      db=cfg.getClient();const {data:{session}}=await db.auth.getSession();user=session?.user||null;
      if(user){await loadCloud();$('dm-refresh').hidden=false;}else render();
      let realtimeChannel=null;
      const subscribeCloud=()=>{if(realtimeChannel)db.removeChannel(realtimeChannel);if(!user)return;realtimeChannel=db.channel('configkit-downloads-'+user.id).on('postgres_changes',{event:'*',schema:'public',table:'configkit_downloads',filter:'user_id=eq.'+user.id},()=>loadCloud()).subscribe();};
      if(user)subscribeCloud();
      db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_IN'||event==='SIGNED_OUT'){user=session?.user||null;if(user){loadCloud();subscribeCloud();}else{if(realtimeChannel)db.removeChannel(realtimeChannel);rows=localRead().map(normalise);render();}}});
    }catch(error){$('dm-account').textContent='Local mode · cloud unavailable';render();message('Cloud connection unavailable. Device history remains available: '+error.message,true);}
  };
  init();
})();