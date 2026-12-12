/* ConfigKit OS integrated app manager: every app runs inside a managed OS window. */
(()=>{'use strict';
const layer=document.getElementById('window-layer'),launcher=document.getElementById('apps'),$=id=>document.getElementById(id);
if(!layer||!launcher||!window.CONFIGKIT_AUTH||!window.supabase)return;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const apps=[...launcher.querySelectorAll('a.app')].map(a=>({url:a.getAttribute('href'),name:a.innerText.trim(),icon:a.querySelector('.app-icon')?.innerText.trim()||'📦'}));
const findApp=url=>{try{const u=new URL(url,location.href);return apps.find(a=>new URL(a.url,location.href).pathname===u.pathname)||null}catch{return null}};
const db=CONFIGKIT_AUTH.getClient?.()||window.supabase.createClient(CONFIGKIT_AUTH.supabaseUrl,CONFIGKIT_AUTH.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let user=null,prefs={},state={pinned_apps:[],recent_apps:[],window_bounds:{}},seq=0,z=30,active=null,queue=Promise.resolve();
const wins=()=>[...layer.querySelectorAll('.ckos-window')];
function toast(message){const el=$('toast');if(el){el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2600)}}
async function initState(){
 const {data:s,error:se}=await db.auth.getSession();if(se)throw se;if(!s?.session)return;
 const {data:u,error:ue}=await db.auth.getUser();user=(!ue&&u?.user)||s.session.user;if(!user)throw new Error('No active account session.');
 const {data:r,error}=await db.from('configkit_os_preferences').select('preferences').eq('user_id',user.id).maybeSingle();if(error)throw error;
 prefs=r?.preferences||{};const saved=prefs.os_state||{};
 state={...state,...saved,pinned_apps:Array.isArray(saved.pinned_apps)?saved.pinned_apps:[],recent_apps:Array.isArray(saved.recent_apps)?saved.recent_apps:[],window_bounds:saved.window_bounds||{}};
 drawTaskbar();
}
function save(){
 if(!user)return Promise.resolve(false);const snapshot={...state};
 queue=queue.catch(()=>{}).then(async()=>{
  const {data:r,error:re}=await db.from('configkit_os_preferences').select('preferences').eq('user_id',user.id).maybeSingle();if(re)throw re;
  const latest=r?.preferences||{},merged={...latest,os_state:{...(latest.os_state||{}),...snapshot}};
  const {error}=await db.from('configkit_os_preferences').upsert({user_id:user.id,preferences:merged,setup_completed:true,updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error)throw error;
  prefs=merged;const status=$('cloud-status');if(status)status.textContent='Synced';return true;
 });
 return queue.catch(e=>{console.warn('OS state sync failed',e.message);toast('Workspace sync failed. Please retry.');return false});
}
function taskbar(){
 let b=$('ckos-taskbar');if(!b){b=document.createElement('nav');b.id='ckos-taskbar';b.setAttribute('aria-label','ConfigKit OS app switcher');document.body.append(b)}return b;
}
function drawTaskbar(){
 const bar=taskbar(),pins=state.pinned_apps.map(url=>({url,...(findApp(url)||state.recent_apps.find(x=>x.url===url)||{name:url,icon:'📦'})}));
 bar.innerHTML='<div class="ckos-group ckos-pins">'+pins.map(a=>'<button data-launch="'+esc(a.url)+'" title="Pinned '+esc(a.name)+'">'+esc(a.icon)+' <span>'+esc(a.name)+'</span></button>').join('')+'</div><div class="ckos-group ckos-running">'+wins().map(w=>'<button data-focus="'+esc(w.dataset.id)+'" class="'+(w.dataset.id===active&&w.dataset.min!=='1'?'active':'')+'">'+esc(w.dataset.icon)+' '+esc(w.dataset.title)+(w.dataset.min==='1'?' ·':'')+'</button>').join('')+'</div><div class="ckos-group ckos-recent">'+state.recent_apps.slice(0,5).filter(x=>!state.pinned_apps.includes(x.url)).map(a=>'<button data-recent="'+esc(a.url)+'" title="Recent: '+esc(a.title)+'">↻ '+esc(a.icon||'📦')+'</button>').join('')+'</div>';
 bar.querySelectorAll('[data-launch],[data-recent]').forEach(b=>b.onclick=()=>{const url=b.dataset.launch||b.dataset.recent,a=findApp(url)||state.recent_apps.find(x=>x.url===url);if(a)open(url,a.name||a.title,a.icon)});
 bar.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{const w=wins().find(x=>x.dataset.id===b.dataset.focus);if(w){w.hidden=false;w.dataset.min='0';focus(w)}});
}
function focus(w){wins().forEach(x=>x.classList.remove('focused'));w.classList.add('focused');w.style.zIndex=String(++z);w.hidden=false;w.dataset.min='0';active=w.dataset.id;drawTaskbar()}
function remember(url,title,icon){
 state.recent_apps=[{url,title,icon,at:new Date().toISOString()},...state.recent_apps.filter(x=>x.url!==url)].slice(0,12);
 state.last_opened_app=url;state.app_launch_count=(Number(state.app_launch_count)||0)+1;drawTaskbar();save();
}
function saveBounds(w){if(!w||w.dataset.max==='1')return;state.window_bounds[w.dataset.url]={left:w.offsetLeft,top:w.offsetTop,width:w.offsetWidth,height:w.offsetHeight};save()}
function open(url,title,icon){
 let u;try{u=new URL(url,location.href)}catch{toast('Invalid app address.');return}
 if(u.origin!==location.origin){toast('External websites cannot open outside ConfigKit OS.');return}
 const canonical=u.pathname+u.search,old=wins().find(w=>w.dataset.url===canonical);
 if(old){old.hidden=false;focus(old);return}
 const app=findApp(u.href),label=title||app?.name||'ConfigKit app',glyph=icon||app?.icon||'📦',id='ckos-'+(++seq),saved=state.window_bounds[canonical]||{};
 const width=Math.min(Math.max(Number(saved.width)||850,320),Math.max(320,innerWidth-18)),height=Math.min(Math.max(Number(saved.height)||620,260),Math.max(260,innerHeight-160));
 const w=document.createElement('section');w.className='ckos-window';Object.assign(w.dataset,{id,url:canonical,home:u.href,title:label,icon:glyph,min:'0'});
 w.style.width=width+'px';w.style.height=height+'px';w.style.left=(Number.isFinite(Number(saved.left))?saved.left:Math.max(8,(innerWidth-width)/2))+'px';w.style.top=(Number.isFinite(Number(saved.top))?saved.top:Math.max(8,(innerHeight-height)/2-25))+'px';
 w.innerHTML='<header class="ckos-bar" data-drag><strong>'+esc(glyph)+' '+esc(label)+'</strong><div class="ckos-controls"><button data-act="pin" title="Pin app">☆</button><button data-act="back" title="Back">←</button><button data-act="forward" title="Forward">→</button><button data-act="reload" title="Reload">⟳</button><button data-act="home" title="Home">⌂</button><button data-act="min" title="Minimise">—</button><button data-act="max" title="Maximise / restore">□</button><button data-act="close" title="Close">✕</button></div></header><div class="ckos-address">'+esc(canonical)+'</div><div class="ckos-loading">Loading '+esc(label)+'…</div><iframe title="'+esc(label)+'" src="'+esc(u.href)+'" sandbox="allow-scripts allow-forms allow-same-origin allow-downloads" loading="eager"></iframe>';
 layer.append(w);const frame=w.querySelector('iframe'),loading=w.querySelector('.ckos-loading');
 const address=()=>{try{const x=new URL(frame.contentWindow.location.href);w.querySelector('.ckos-address').textContent=x.pathname+x.search}catch{}};
 frame.addEventListener('load',()=>{
  loading.hidden=true;address();
  try{
   const child=frame.contentWindow,doc=frame.contentDocument;if(!doc)return;
   doc.addEventListener('click',e=>{
    const a=e.target.closest?.('a[href]');if(!a)return;let dest;try{dest=new URL(a.href,child.location.href)}catch{return}
    if(dest.origin===location.origin){const next=findApp(dest.href);if(next&&dest.pathname!==new URL(w.dataset.home).pathname){e.preventDefault();e.stopImmediatePropagation();parent.postMessage({type:'configkit-os-open-url',url:dest.href,title:next.name,icon:next.icon},location.origin);return}}
    if(a.target&&a.target!=='_self'){e.preventDefault();e.stopImmediatePropagation();a.target='_self'}
   },true);
   doc.addEventListener('submit',e=>{if(e.target?.target&&e.target.target!=='_self')e.target.target='_self'},true);
   const nativeOpen=child.open.bind(child);child.open=(value,target,features)=>{
    if(value&&value!=='about:blank'){let dest;try{dest=new URL(value,child.location.href)}catch{return null}
     if(dest.origin===location.origin){parent.postMessage({type:'configkit-os-open-url',url:dest.href,title:findApp(dest.href)?.name||'ConfigKit app'},location.origin);return null}
     toast('External pop-up blocked to keep your OS in place.');return null;
    }return nativeOpen(value,target,features)
   };
   doc.addEventListener('click',()=>setTimeout(address,0),true);
   doc.addEventListener('keydown',e=>{if(e.altKey&&e.key==='Tab'){e.preventDefault();cycle()}},true);
  }catch(e){console.info('Some app integration hooks are unavailable',e.message)}
 });
 frame.addEventListener('error',()=>{loading.textContent='Application could not load. Check your connection.'});
 w.addEventListener('pointerdown',()=>focus(w));
 const drag=w.querySelector('[data-drag]');let moving=null;
 drag.addEventListener('pointerdown',e=>{if(e.target.closest('button')||w.dataset.max==='1')return;moving={x:e.clientX,y:e.clientY,left:w.offsetLeft,top:w.offsetTop};drag.setPointerCapture(e.pointerId)});
 drag.addEventListener('pointermove',e=>{if(moving){w.style.left=Math.max(0,moving.left+e.clientX-moving.x)+'px';w.style.top=Math.max(0,moving.top+e.clientY-moving.y)+'px'}});
 drag.addEventListener('pointerup',()=>{if(moving){moving=null;saveBounds(w)}});
 w.addEventListener('mouseup',()=>saveBounds(w));
 function handleWindowAction(act,b){
  if(act==='close'){w.remove();if(active===id)active=null;drawTaskbar();save();return}
  if(act==='min'){w.hidden=true;w.dataset.min='1';if(active===id)active=null;drawTaskbar();save();return}
  if(act==='max'){if(w.dataset.max==='1'){w.dataset.max='0';w.style.left=w.dataset.oldLeft;w.style.top=w.dataset.oldTop;w.style.width=w.dataset.oldWidth;w.style.height=w.dataset.oldHeight}else{w.dataset.oldLeft=w.style.left;w.dataset.oldTop=w.style.top;w.dataset.oldWidth=w.style.width;w.dataset.oldHeight=w.style.height;w.dataset.max='1';w.style.left='4px';w.style.top='4px';w.style.width='calc(100% - 8px)';w.style.height='calc(100% - 8px)'}return}
  if(act==='pin'){const yes=state.pinned_apps.includes(canonical);state.pinned_apps=yes?state.pinned_apps.filter(x=>x!==canonical):[...state.pinned_apps,canonical];b.textContent=yes?'☆':'★';drawTaskbar();save();toast(yes?'App unpinned.':'App pinned to taskbar.');return}
  try{if(act==='back')frame.contentWindow.history.back();if(act==='forward')frame.contentWindow.history.forward();if(act==='reload')frame.contentWindow.location.reload();if(act==='home')frame.contentWindow.location.href=w.dataset.home}catch{toast('Navigation action unavailable.')}
 }
 w.querySelectorAll('.ckos-controls button[data-act]').forEach(button=>{
  button.type='button';
  button.addEventListener('pointerdown',event=>{event.stopPropagation();});
  button.addEventListener('pointerup',event=>{
   event.preventDefault();event.stopPropagation();
   handleWindowAction(button.dataset.act,button);
  });
  button.addEventListener('click',event=>{
   event.preventDefault();event.stopPropagation();
   if(event.detail===0)handleWindowAction(button.dataset.act,button);
  });
 });
 focus(w);remember(canonical,label,glyph);
}
function cycle(){const list=wins().filter(w=>w.dataset.min!=='1');if(list.length<2)return;const i=list.findIndex(w=>w.dataset.id===active);focus(list[(i+1)%list.length])}
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a)return;const isLauncher=!!a.closest('#apps,.dock'),app=findApp(a.href);if(!isLauncher&&!app)return;e.preventDefault();e.stopImmediatePropagation();open(a.getAttribute('href'),a.innerText.trim()||app?.name,app?.icon)},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();const app=findApp(b.dataset.go);open(b.dataset.go,b.textContent.trim(),app?.icon)},true);
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||!e.data||!['configkit-os-close','configkit-os-launch','configkit-os-refresh','configkit-os-open-url'].includes(e.data.type))return;e.stopImmediatePropagation();
 const m=e.data;
 if(m.type==='configkit-os-close'){const w=wins().find(x=>x.querySelector('iframe')?.contentWindow===e.source);if(w){w.remove();if(active===w.dataset.id)active=null;drawTaskbar();save()}return}
 if(m.type==='configkit-os-open-url'){open(m.url,m.title,m.icon);return}
 if(m.type==='configkit-os-launch'){const app=(prefs.installed_apps||[]).find(x=>x.id===m.id);if(app)open('configkit-os-app.html?id='+encodeURIComponent(app.id),app.name,app.icon);return}
 if(m.type==='configkit-os-refresh')initState().then(drawTaskbar).catch(err=>toast(err.message));
},true);
document.addEventListener('keydown',e=>{if(e.altKey&&e.key==='Tab'){e.preventDefault();cycle()}if(e.key==='Escape'&&active&&!e.target.closest('input,textarea,select,[contenteditable="true"]')){const w=wins().find(x=>x.dataset.id===active);if(w){w.remove();active=null;drawTaskbar();save()}}});
const css=[
'#ckos-taskbar{position:fixed;z-index:45;left:50%;bottom:82px;transform:translateX(-50%);width:min(96vw,1120px);display:flex;gap:8px;align-items:center;padding:7px 9px;border:1px solid #47745a;border-radius:15px;background:#071710ed;box-shadow:0 12px 42px #0009;backdrop-filter:blur(14px);overflow:auto;max-height:58px}',
'#ckos-taskbar .ckos-group{display:flex;gap:6px;align-items:center;white-space:nowrap}#ckos-taskbar .ckos-running{margin-left:auto}',
'#ckos-taskbar button{border:1px solid #ffffff20;background:#ffffff0c;color:#eaffef;border-radius:9px;padding:7px 10px;white-space:nowrap}#ckos-taskbar button.active{background:#8be3ac;color:#082114}',
'#window-layer{z-index:40;pointer-events:none} .ckos-window{position:absolute;inset:auto;isolation:isolate;display:flex;flex-direction:column;min-width:320px;min-height:260px;max-width:calc(100vw - 18px);max-height:calc(100vh - 160px);resize:both;overflow:hidden;pointer-events:auto;background:#0b1b13;border:1px solid #70b78a;border-radius:15px;box-shadow:0 24px 80px #000b;pointer-events:auto}',
'.ckos-window.focused{border-color:#a5edbd;box-shadow:0 25px 90px #000d,0 0 0 1px #8be3ac55}',
'.ckos-bar{position:relative;z-index:20;pointer-events:auto;height:46px;flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 10px;background:#173b29;border-bottom:1px solid #ffffff20;color:white;cursor:move;touch-action:pan-y}',
'.ckos-controls{display:flex;gap:3px;cursor:default;position:relative;z-index:30;pointer-events:auto;isolation:isolate}.ckos-controls button{display:inline-flex;align-items:center;justify-content:center;min-width:32px;min-height:32px;position:relative;z-index:31;pointer-events:auto;touch-action:manipulation;border:0;border-radius:7px;background:#ffffff18;color:white;padding:5px 8px;cursor:pointer}',
'.ckos-address{height:25px;flex:none;padding:3px 10px;background:#0b2117;color:#b9d8c3;font:12px/19px ui-monospace,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
'.ckos-window iframe{position:relative;z-index:1;border:0;flex:1;width:100%;min-height:0;background:white}',
'.ckos-loading{padding:8px 11px;background:#10251d;color:#a8c0b0;font-size:12px}',
'@media(max-width:650px){#ckos-taskbar{bottom:76px;width:calc(100% - 12px);max-height:50px}#ckos-taskbar button{padding:6px 8px}#ckos-taskbar .ckos-pins span{display:none}.ckos-window{max-width:calc(100vw - 12px);max-height:calc(100vh - 150px)}}'
].join('\n');
const style=document.createElement('style');style.textContent=css;document.head.append(style);
initState().then(()=>{drawTaskbar();if(state.restore_last_app===true&&state.last_opened_app){const a=findApp(state.last_opened_app);if(a)open(a.url,a.name,a.icon)}}).catch(e=>{console.warn('OS app manager sync unavailable',e.message);toast('Apps open locally; cloud workspace sync is unavailable.')});
})();