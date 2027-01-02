(()=>{const URL='https://gwhqnqzzlgslwgijkkpt.supabase.co',KEY='sb_publishable_qf35m_HhuP-QC_lFVlfmWg_VLPoUY7w';let sb=null,user=null,cloudUnavailable=false;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pageKind=()=>document.body?.dataset?.page||'';
const DIAG_KEY='configkit.sakura.browser-errors.v1';
let diagnosticQueue=[],diagnosticBusy=false,lastDiagnosticKey='',lastDiagnosticAt=0;
function cleanDiagnostic(value){
return String(value??'').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email]')
.replace(/Bearer\s+[^\s"'<>]+/gi,'Bearer [redacted]')
.replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,'[token]')
.replace(/([?&](?:token|code|key|password|email|access_token|refresh_token)=)[^&#\s]*/gi,'$1[redacted]').slice(0,1200);
}
function readDiagnosticQueue(){
try{const rows=JSON.parse(localStorage.getItem(DIAG_KEY)||'[]');return Array.isArray(rows)?rows.slice(-30):[]}catch(_){return []}
}
function saveDiagnosticQueue(){try{localStorage.setItem(DIAG_KEY,JSON.stringify(diagnosticQueue.slice(-30)))}catch(_){}}
function flushSakuraDiagnostics(){
if(pageKind()==='multiplayer'||!sb||!user||diagnosticBusy||!diagnosticQueue.length)return;
diagnosticBusy=true;
(async()=>{
try{
while(diagnosticQueue.length){
const item=diagnosticQueue[0];
const {error}=await sb.from('configkit_browser_error_logs').insert({
user_id:user.id,event_type:item.type,message:item.message,detail:item.detail,
page_path:location.pathname.slice(0,300)
});
if(error)break;
diagnosticQueue.shift();saveDiagnosticQueue();
}
}finally{diagnosticBusy=false}
})().catch(()=>{diagnosticBusy=false});
}
function reportSakuraError(type,message,detail=''){
if(pageKind()==='multiplayer')return;
const safeType=cleanDiagnostic(type).slice(0,80)||'Sakura error';
const safeMessage=cleanDiagnostic(message)||'Unspecified Sakura error';
const safeDetail=cleanDiagnostic(detail);
const key=safeType+'|'+safeMessage+'|'+safeDetail;
const now=Date.now();
if(key===lastDiagnosticKey&&now-lastDiagnosticAt<15000)return;
lastDiagnosticKey=key;lastDiagnosticAt=now;
diagnosticQueue.push({type:safeType,message:safeMessage,detail:safeDetail,time:new Date().toISOString()});
diagnosticQueue=diagnosticQueue.slice(-30);saveDiagnosticQueue();flushSakuraDiagnostics();
}
if(pageKind()!=='multiplayer'){
diagnosticQueue=readDiagnosticQueue();
window.addEventListener('error',event=>{
if(event.target&&event.target!==window){
const target=event.target,raw=target.src||target.href||'';
let resource='unknown resource';
try{const u=new URL(raw,location.href);resource=u.origin+u.pathname}catch(_){}
reportSakuraError('Sakura resource load error',(target.tagName||'Resource')+' failed to load',resource);
return;
}
const source=String(event.filename||'').split('?')[0];
reportSakuraError('Sakura JavaScript error',event.message||'Uncaught browser error',
(source?source+' ':'')+(event.lineno?'line '+event.lineno:'')+(event.colno?':'+event.colno:'')+(event.error?.stack?' '+event.error.stack:''));
},true);
window.addEventListener('unhandledrejection',event=>{
const reason=event.reason;
reportSakuraError('Sakura unhandled promise rejection',reason?.message||String(reason||'Promise rejected'),
reason?.stack||'Unhandled rejection on '+location.pathname);
});
window.addEventListener('offline',()=>reportSakuraError('Sakura network offline','Browser reported that the network connection went offline'));
window.addEventListener('online',()=>reportSakuraError('Sakura network restored','Browser reported that the network connection was restored'));
}
function status(t,bad=false){
const e=$('status');
if(e){e.textContent=t;e.className='status'+(bad?' error':'')}
if(bad)reportSakuraError('Sakura page reported error',t,'Page: '+pageKind());
}function loadLibrary(urls,label,timeoutMs,ready){
if(ready())return Promise.resolve();
return new Promise((resolve,reject)=>{
let index=0,lastError=null;
const attempt=()=>{
if(ready()){resolve();return}
if(index>=urls.length){reject(lastError||new Error(label+' is unavailable'));return}
const script=document.createElement('script');script.src=urls[index++];script.async=true;
let settled=false;
const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);script.onload=null;script.onerror=null;if(error){lastError=error;script.remove();attempt()}else if(ready())resolve();else{lastError=new Error(label+' loaded without its expected API');script.remove();attempt()}};
const timer=setTimeout(()=>finish(new Error(label+' download timed out')),timeoutMs);
script.onload=()=>finish(null);script.onerror=()=>finish(new Error(label+' download failed'));document.head.appendChild(script);
};
attempt();
});
}
function showStartupRetry(message){
const e=$('status');if(!e)return;e.textContent=message+' ';
const b=document.createElement('button');b.type='button';b.textContent='Retry loading';b.className='secondary';b.addEventListener('click',()=>location.reload());e.appendChild(b);e.className='status error';
}
async function init(){
const p=document.body.dataset.page;
try{
if(p==='editor'||p==='game'){
status(p==='editor'?'Starting 3D Prop Studio… loading graphics engine.':'Starting Sakura 3D world… loading graphics engine.');
await loadLibrary(['https://cdn.jsdelivr.net/npm/three@0.152.2/build/three.min.js','https://unpkg.com/three@0.152.2/build/three.min.js'],'Three.js graphics engine',8000,()=>!!window.THREE);
}
if(p==='game'||p==='editor'){
status(p==='editor'?'3D engine ready. Connecting optional account services…':'3D engine ready. Connecting account services…');
try{
await loadLibrary(['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js','https://unpkg.com/@supabase/supabase-js@2.121.0/dist/umd/supabase.js'],'Supabase account service',5000,()=>!!window.supabase?.createClient);
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');cloudUnavailable=true;status(p==='editor'?'Guest 3D Studio is available. Cloud account services are temporarily offline.':'3D world is starting in offline visitor mode. Account and cloud data are temporarily unavailable.')}
}else{
status('Starting Sakura Studio… loading account services.');
await loadLibrary(['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js','https://unpkg.com/@supabase/supabase-js@2.121.0/dist/umd/supabase.js'],'Supabase account service',8000,()=>!!window.supabase?.createClient);
}
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');showStartupRetry('Sakura could not finish starting: '+(e.message||'A required library did not load.'));return}
sb=window.supabase?.createClient?window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
const updateAccountPanels=()=>{
document.querySelectorAll('[data-account]').forEach(e=>e.hidden=!user);
document.querySelectorAll('[data-guest]').forEach(e=>e.hidden=!!user);
};
if(sb&&pageKind()!=='multiplayer')sb.auth.onAuthStateChange((_event,session)=>{
user=session?.user||null;
updateAccountPanels();
if(user)flushSakuraDiagnostics();
});
if(sb){
try{
const sessionResult=await Promise.race([
sb.auth.getSession(),
new Promise((_,reject)=>setTimeout(()=>reject(new Error('Local session lookup timed out')),3000))
]);
if(sessionResult.error)throw sessionResult.error;
user=sessionResult.data?.session?.user||null;
}catch(e){
reportSakuraError('Sakura account session lookup',e?.message||e,'Initial local session lookup');
cloudUnavailable=true;
user=null;
}
}else{
cloudUnavailable=true;
user=null;
}
updateAccountPanels();
flushSakuraDiagnostics();
if(p==='editor'&&sb&&!user)cloudUnavailable=true;
if(p==='game')await game();if(p==='editor')await editor();if(p==='public'&&sb)await publicProps();if(p==='multiplayer'&&sb)await multiplayer();
}function featureCard(f){const b=document.createElement('button');b.className='feature';b.type='button';b.innerHTML='<span>✿</span><span><b>'+esc(f.title)+'</b><small>'+esc(f.description)+'</small></span>';b.addEventListener('click',()=>activate(f.feature_key));return b}function activate(key){const msgs={walk:'Explore the Sakura campus.',sprint:'Sprint mode enabled.',jump:'Jump! Your character hops in place.',interact:'Choose a nearby NPC or place to interact.',camera:'Camera mode changed.',map:'The place directory is ready below.',clock:'Time of day changed.',weather:'Weather view changed.',music:'Music toggle changed.',emotes:'Your character waves hello!',outfit:'Outfit colour changed.',hair:'Hair style changed.',school:'School places are listed below.',garden:'Garden places are listed below.',library:'Library places are listed below.',cafeteria:'Cafeteria places are listed below.',gym:'Sports hall places are listed below.',classroom:'Classrooms are listed below.',noticeboard:'Noticeboard opened.',photo:'Photo mode is ready — use your browser screenshot.',zoom:'Zoom mode toggled.',compass:'Compass points north.',sparkles:'Sakura petals are floating!',seasons:'Season changed.',markers:'Place markers toggled.',reset:'Your position has been reset.',help:'Use the arrow controls or WASD to explore.',accessibility:'Large-control mode toggled.',theme:'Theme switched.',hideui:'Interface visibility toggled.',cloudsave:'Your account workspace is available in Sakura Prop Studio.',drafts:'Open Sakura Prop Studio to manage drafts.',publish:'Publish from Sakura Prop Studio.',myprops:'Open Sakura Prop Studio to view your creations.',loadprops:'Open Public Props to load by ID.',editor:'Sakura Prop Studio opened.',multiplayer:'Open Multiplayer to create or join a room.',chat:'Room chat is available in Multiplayer.',profile:'Your signed-in profile is active.',avatar:'Avatar settings selected.',wardrobe:'Wardrobe presets selected.',bookmarks:'Bookmarks selected.',recent:'Recent props selected.',export:'Export tools are in Sakura Prop Studio.',import:'Import tools are in Sakura Prop Studio.',version:'Version history selected.',duplicate:'Duplicate a collection in Sakura Prop Studio.',rename:'Rename your collection in Sakura Prop Studio.',description:'Edit collection details in Sakura Prop Studio.',visibility:'Choose draft or published visibility.',share:'Copy a public collection ID from Public Props.',search:'Use the public props search.',sort:'Gallery sorting selected.',filters:'Gallery filters selected.',bulk:'Bulk placement tools selected.',align:'Alignment tools selected.',snap:'Grid snap toggled.',undo:'Undo selected.',redo:'Redo selected.',accounthelp:'Account help selected.'};status(msgs[key]||'Feature selected: '+key);if(key==='editor')location.href='sakura-school-editor.html';if(key==='multiplayer')location.href='sakura-school-multiplayer.html';if(key==='loadprops'||key==='myprops'||key==='publish')location.href='sakura-school-public.html'}async function game(){
const timeout=()=>typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined;
function waitFor(promise,label,ms=12000){return Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(label+' timed out after '+Math.round(ms/1000)+' seconds. Check your connection and retry.')),ms))])}
const featureBox=(id,msg)=>{const e=$(id);if(e)e.textContent=msg};
async function publicRows(table,query){const response=await fetch(URL+'/rest/v1/'+table+'?'+query,{headers:{apikey:KEY,Authorization:'Bearer '+KEY,Accept:'application/json'}});if(!response.ok)throw new Error(table+' request failed ('+response.status+')');return response.json()}
let pc={count:null},nc={count:null};
try{
const rows=sb?await waitFor(sb.from('configkit_sakura_features').select('*').eq('is_active',true).order('id').abortSignal(timeout()),'Feature list',5000).then(r=>{if(r.error)throw r.error;return r.data||[]}):await publicRows('configkit_sakura_features','select=*&is_active=eq.true&order=id.asc&limit=100');
rows.filter(x=>x.access_tier==='guest').forEach(x=>$('guestFeatures').append(featureCard(x)));
rows.filter(x=>x.access_tier==='account').forEach(x=>$('accountFeatures').append(featureCard(x)));
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');try{const rows=await publicRows('configkit_sakura_features','select=*&is_active=eq.true&order=id.asc&limit=100');rows.filter(x=>x.access_tier==='guest').forEach(x=>$('guestFeatures').append(featureCard(x)));rows.filter(x=>x.access_tier==='account').forEach(x=>$('accountFeatures').append(featureCard(x)))}catch(_){featureBox('guestFeatures','Cloud features unavailable. The 3D campus remains playable.');featureBox('accountFeatures','Sign-in features will return when the connection is available.')}}
let worldPlaces=[],worldNpcs=[],player={x:0,z:8};
const oldWorld=$('world');
const viewport=document.createElement('div');viewport.id='sakura3DWorld';
viewport.style.cssText='width:100%;height:clamp(380px,65vh,720px);min-height:380px;position:relative;overflow:hidden;border-radius:18px;background:linear-gradient(#c9eafa,#d9efd4);touch-action:none;outline:none';
viewport.setAttribute('role','application');viewport.setAttribute('aria-label','Scrollable 3D Sakura School Simulator world. Drag to look around, scroll to zoom, use WASD or arrow keys to move.');
oldWorld.replaceWith(viewport);
function loadThree(){
return new Promise((resolve,reject)=>{
if(window.THREE)return resolve();
const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/three@0.152.2/build/three.min.js';script.async=true;
script.onload=()=>window.THREE?resolve():reject(new Error('3D engine did not initialize'));
script.onerror=()=>reject(new Error('Could not download the 3D engine'));
document.head.append(script);
});
}
function makeLabel(text){
const c=document.createElement('canvas'),cx=c.getContext('2d');c.width=512;c.height=128;
cx.fillStyle='rgba(255,255,255,.88)';cx.beginPath();cx.roundRect(8,8,496,112,22);cx.fill();
cx.fillStyle='#563b58';cx.font='bold 34px system-ui';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(String(text||'Sakura place').slice(0,25),256,64);
const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
const m=new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false});const s=new THREE.Sprite(m);s.scale.set(5,1.25,1);return s;
}
function buildingFor(place,index){
const g=new THREE.Group(),cat=String(place.category||'').toLowerCase(),name=String(place.place_name||'').toLowerCase();
const school=cat.includes('school')||name.includes('school')||name.includes('class');
const park=cat.includes('park')||cat.includes('garden')||name.includes('garden');
const districts=[...new Set(worldPlaces.map(p=>p.district_name||'Sakura District'))];
const districtIndex=Math.max(0,districts.indexOf(place.district_name||'Sakura District'));
const districtPlaces=worldPlaces.filter(p=>(p.district_name||'Sakura District')===(place.district_name||'Sakura District'));
const localIndex=Math.max(0,districtPlaces.findIndex(p=>String(p.id)===String(place.id)));
const pos={x:(districtIndex%5-2)*68+(localIndex%5-2)*10,z:(Math.floor(districtIndex/5)-1.5)*68+(Math.floor(localIndex/5)-2)*10};
place.world_x=pos.x;place.world_z=pos.z;
if(park){
const plot=new THREE.Mesh(new THREE.CylinderGeometry(5.8,5.8,.18,24),new THREE.MeshStandardMaterial({color:'#8fbd83',roughness:1}));plot.position.y=.08;g.add(plot);
g.add(treeAt(-2.1,0,true),treeAt(2.1,-1.1,true),treeAt(0,2.1,false));
const bench=new THREE.Mesh(new THREE.BoxGeometry(2,.35,.7),new THREE.MeshStandardMaterial({color:'#986b58'}));bench.position.set(0,.65,2.6);g.add(bench);
const sign=makeLabel(place.place_name);sign.position.y=4.2;g.add(sign);
g.position.set(pos.x,0,pos.z);g.userData.place=place;g.userData.enterable=true;return g;
}
const width=school?9:5.5,depth=school?7:5;
const wall=new THREE.MeshStandardMaterial({color:school?'#fff0f6':park?'#a8d5a0':['#f2d7bd','#e9d2ef','#f6e7b5','#d4e9ef'][index%4],roughness:.9});
const roofMat=new THREE.MeshStandardMaterial({color:['#b66f91','#8f779e','#c58a68'][index%3],roughness:.9});
const base=new THREE.Mesh(new THREE.BoxGeometry(width,school?3.6:2.8,depth),wall);base.position.y=school?1.8:1.4;base.castShadow=true;base.receiveShadow=true;g.add(base);
const roof=new THREE.Mesh(new THREE.ConeGeometry(width*.78,school?2.1:1.5,4),roofMat);roof.position.y=school?4.55:3.55;roof.rotation.y=Math.PI/4;roof.scale.z=depth/width;roof.castShadow=true;g.add(roof);
const door=new THREE.Mesh(new THREE.BoxGeometry(.9,1.8,.12),new THREE.MeshStandardMaterial({color:'#78556b'}));door.position.set(0,.9,depth/2+.07);g.add(door);
for(let k=-1;k<=1;k+=2){const win=new THREE.Mesh(new THREE.BoxGeometry(1,.9,.1),new THREE.MeshStandardMaterial({color:'#9eddf0',metalness:.1,roughness:.25}));win.position.set(k*width*.27,2,depth/2+.08);g.add(win)}
const label=makeLabel(place.place_name);label.position.y=(school?6:4.8);g.add(label);
g.position.set(pos.x,0,pos.z);g.userData.place=place;g.userData.enterable=true;
return g;
}
function treeAt(x,z,pink=true){
const g=new THREE.Group();const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,1.8,8),new THREE.MeshStandardMaterial({color:'#76566a'}));trunk.position.y=.9;g.add(trunk);
const crown=new THREE.Mesh(new THREE.SphereGeometry(1.15,12,10),new THREE.MeshStandardMaterial({color:pink?'#efa9ce':'#70ae79',roughness:.9}));crown.position.y=2.25;crown.scale.set(1.15,.85,1);g.add(crown);g.position.set(x,0,z);return g;
}
function npcModel(n,index){
const g=new THREE.Group(),colors=['#6487c5','#d8789a','#6e9b75','#9a7bc1','#d19b54','#59aeb1'];
const skin=new THREE.MeshStandardMaterial({color:['#f2c9a8','#e8b994','#d99c78'][index%3]});
const outfit=new THREE.MeshStandardMaterial({color:colors[index%colors.length]});
const body=new THREE.Mesh(new THREE.CylinderGeometry(.3,.4,1.02,10),outfit);body.position.y=1.02;g.add(body);
const head=new THREE.Mesh(new THREE.SphereGeometry(.34,14,12),skin);head.position.y=1.82;g.add(head);
const hair=new THREE.Mesh(new THREE.SphereGeometry(.36,14,10),new THREE.MeshStandardMaterial({color:['#493c45','#76533e','#292b38'][index%3]}));hair.position.set(0,2.02,-.04);hair.scale.set(1,.65,1);g.add(hair);
const eyeMat=new THREE.MeshBasicMaterial({color:'#382c38'});
for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.035,6,6),eyeMat);eye.position.set(side*.12,1.84,.29);g.add(eye);
const arm=new THREE.Mesh(new THREE.CylinderGeometry(.09,.11,.72,7),skin);arm.position.set(side*.39,1.02,0);arm.rotation.z=side*.16;g.add(arm);
const leg=new THREE.Mesh(new THREE.CylinderGeometry(.11,.13,.62,7),new THREE.MeshStandardMaterial({color:'#514b68'}));leg.position.set(side*.15,.32,0);g.add(leg)}
const home=worldPlaces.find(p=>String(p.id)===String(n.home_place_id));
const slot=index%8,angle=slot*Math.PI/4,offset=3.2+(Math.floor(index/8)%2)*1.4;
const x=home?(home.world_x??0)+Math.cos(angle)*offset:((index*13)%86)-43;
const z=home?(home.world_z??0)+Math.sin(angle)*offset:((index*19)%86)-43;
g.position.set(x,0,z);g.userData.npc=n;
if(index<160){const label=makeLabel(n.display_name||n.role||'NPC');label.position.y=2.7;label.scale.set(3.8,.95,1);g.add(label)}
return g;
}
worldPlaces=Array.from({length:18},(_,i)=>({id:'local-'+(i+1),place_name:['Sakura Academy','Main Classroom','Library','Cafeteria','Sports Hall','Music Room','Art Studio','School Garden','Cherry Blossom Park','Student Plaza','Science Lab','Computer Room','Nurse Office','Gymnasium','Swimming Club','Club House','East Gate','West Garden'][i],category:i===0||i===1?'school':i===7||i===8||i===17?'garden':'campus',map_x:50+((i%6)-2.5)*13,map_y:50+(Math.floor(i/6)-1)*24,description:'Explore this Sakura campus location.'}));
worldNpcs=Array.from({length:30},(_,i)=>({id:'local-npc-'+(i+1),display_name:['Aiko','Hana','Mio','Yuki','Sora','Ren','Emi','Kai','Rin','Haruto'][i%10]+' '+(Math.floor(i/10)+1),role:['Student','Teacher','Librarian','Club Member','School Guide'][i%5],personality:'Friendly campus character',home_place_id:worldPlaces[i%worldPlaces.length].id}));
try{
status('Loading Sakura 3D world…');
await loadThree();
const scene=new THREE.Scene();scene.background=new THREE.Color('#c8eafa');scene.fog=new THREE.Fog('#c8eafa',100,230);
const camera=new THREE.PerspectiveCamera(55,1,.1,350);
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:false});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.shadowMap.enabled=false;renderer.outputColorSpace=THREE.SRGBColorSpace;viewport.innerHTML='';viewport.append(renderer.domElement);
scene.add(new THREE.HemisphereLight('#ffffff','#72956e',2.1));
const sun=new THREE.DirectionalLight('#fff3dc',2.2);sun.position.set(-30,60,25);scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(420,360),new THREE.MeshStandardMaterial({color:'#a9d49d',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.08;scene.add(ground);
const water=new THREE.Mesh(new THREE.PlaneGeometry(420,18),new THREE.MeshStandardMaterial({color:'#83cce6',roughness:.28,metalness:.08}));water.rotation.x=-Math.PI/2;water.position.set(0,-.02,82);scene.add(water);
const path=new THREE.Mesh(new THREE.PlaneGeometry(14,360),new THREE.MeshStandardMaterial({color:'#d6c5b8',roughness:1}));path.rotation.x=-Math.PI/2;path.position.set(0,0,0);scene.add(path);
const paths=new THREE.Mesh(new THREE.PlaneGeometry(420,10),new THREE.MeshStandardMaterial({color:'#d6c5b8',roughness:1}));paths.rotation.x=-Math.PI/2;paths.position.set(0,.005,-8);scene.add(paths);
const worldGroup=new THREE.Group();scene.add(worldGroup);
const npcGroup=new THREE.Group();scene.add(npcGroup);
worldPlaces.forEach((p,i)=>worldGroup.add(buildingFor(p,i)));
for(let i=0;i<36;i++){const a=i*Math.PI*2/36;worldGroup.add(treeAt(Math.cos(a)*58,Math.sin(a)*58,i%3!==0))}
worldNpcs.forEach((n,i)=>npcGroup.add(npcModel(n,i)));
$('placeCount').textContent=worldPlaces.length;$('npcCount').textContent=worldNpcs.length;
const interiorGroup=new THREE.Group();scene.add(interiorGroup);interiorGroup.visible=false;
let insideBuilding=false;
const exitBuilding=document.createElement('button');exitBuilding.type='button';exitBuilding.textContent='← Exit building';exitBuilding.style.cssText='position:absolute;z-index:5;top:12px;left:12px;padding:10px 16px;border:0;border-radius:12px;background:#fff;color:#563b58;font-weight:700;box-shadow:0 3px 14px #49314b33;display:none';viewport.append(exitBuilding);
const dialoguePanel=document.createElement('section');dialoguePanel.setAttribute('aria-live','polite');dialoguePanel.style.cssText='position:absolute;z-index:8;right:12px;bottom:12px;width:min(360px,calc(100% - 24px));max-height:48%;overflow:auto;padding:14px;border-radius:16px;background:rgba(255,255,255,.97);border:1px solid #efd2e2;box-shadow:0 8px 28px #49314b33;display:none;color:#35243a';
const dialogueTitle=document.createElement('h3');dialogueTitle.style.cssText='margin:0 0 6px;font-size:1.05rem';
const dialogueText=document.createElement('p');dialogueText.style.cssText='margin:0 0 10px';
const dialogueChoices=document.createElement('div');dialogueChoices.style.cssText='display:flex;gap:7px;flex-wrap:wrap';
dialoguePanel.append(dialogueTitle,dialogueText,dialogueChoices);viewport.append(dialoguePanel);['pointerdown','pointerup','click'].forEach(type=>dialoguePanel.addEventListener(type,event=>event.stopPropagation()));
let talkingNpc=null;
function openNpcConversation(npc,reply){
talkingNpc=npc;dialoguePanel.style.display='block';
dialogueTitle.textContent=(npc.display_name||'Sakura student')+' · '+(npc.role||'Campus friend');
if(reply){
const replies={
hello:'Hello! It is nice to meet you. Welcome to Sakura School!',
school:'Our campus has classrooms, a library, a cafeteria, and creative clubs. There is plenty to explore!',
recommend:'I recommend visiting the library or the cherry blossom garden. Both are lovely places to explore!',
goodbye:'See you later! Have a great day at Sakura School!'
};
dialogueText.textContent=replies[reply]||replies.hello;
}else{
const detail=String(npc.personality||'').trim();
dialogueText.textContent='Hi! I’m '+(npc.display_name||'a Sakura student')+'. '+(detail||'It is a lovely day to explore the campus together.')+' What would you like to chat about?';
}
dialogueChoices.replaceChildren();
[['Say hello','hello'],['Ask about school','school'],['Ask for a recommendation','recommend'],['Goodbye','goodbye']].forEach(([label,key])=>{
const b=document.createElement('button');b.type='button';b.className='secondary';b.dataset.dialogueChoice=key;b.textContent=label;b.style.cssText='padding:8px 10px;font-size:.88rem';
b.addEventListener('click',()=>{openNpcConversation(npc,key);if(key==='goodbye'){const close=document.createElement('button');close.type='button';close.className='secondary';close.textContent='Close';close.addEventListener('click',()=>{dialoguePanel.style.display='none';talkingNpc=null});dialogueChoices.replaceChildren(close)}});
dialogueChoices.append(b);
});
}
function enterPlaceById(id){
const building=worldGroup.children.find(g=>g.userData?.place&&String(g.userData.place.id)===String(id));
if(building)enterBuilding(building.userData.place,building);
else status('That place is listed but its 3D building is not currently loaded. Try another place.',true);
}

function enterBuilding(place,building){
interiorGroup.clear();
const floor=new THREE.Mesh(new THREE.PlaneGeometry(18,16),new THREE.MeshStandardMaterial({color:'#f3e9df'}));floor.rotation.x=-Math.PI/2;interiorGroup.add(floor);
const wallMat=new THREE.MeshStandardMaterial({color:'#fff0f6'}),wall=(w,h,d,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wallMat);o.position.set(x,y,z);interiorGroup.add(o)};
wall(18,5,.35,0,2.5,-8);wall(18,5,.35,0,2.5,8);wall(.35,5,16,-9,2.5,0);wall(.35,5,16,9,2.5,0);
const deskMat=new THREE.MeshStandardMaterial({color:'#b98669'}),legMat=new THREE.MeshStandardMaterial({color:'#76566a'});
for(let row=0;row<2;row++)for(let col=0;col<3;col++){const x=(col-1)*4,z=(row-.5)*4;const top=new THREE.Mesh(new THREE.BoxGeometry(2,.18,1.2),deskMat);top.position.set(x,1.1,z);interiorGroup.add(top);const leg=new THREE.Mesh(new THREE.BoxGeometry(.12,1,.12),legMat);leg.position.set(x, .5,z);interiorGroup.add(leg)}
const board=new THREE.Mesh(new THREE.BoxGeometry(5,1.7,.15),new THREE.MeshStandardMaterial({color:'#568b83'}));board.position.set(0,2.5,-7.7);interiorGroup.add(board);
const title=makeLabel(place.place_name+' · Welcome!');title.position.set(0,4.2,-7.4);title.scale.set(7,1.6,1);interiorGroup.add(title);
interiorGroup.visible=true;worldGroup.visible=false;npcGroup.visible=false;ground.visible=false;water.visible=false;path.visible=false;paths.visible=false;playerGroup.visible=false;
insideBuilding=true;exitBuilding.style.display='block';target.set(0,1.4,0);theta=0;phi=.9;radius=17;updateCamera();
status('Entered '+place.place_name+'. Explore the room, then use Exit building to return to campus.');
}
function leaveBuilding(){if(!insideBuilding)return;insideBuilding=false;interiorGroup.clear();interiorGroup.visible=false;worldGroup.visible=true;npcGroup.visible=true;ground.visible=true;water.visible=true;path.visible=true;paths.visible=true;playerGroup.visible=true;exitBuilding.style.display='none';target.set(player.x,0,player.z);radius=25;updateCamera();status('Back on the Sakura campus.');}
exitBuilding.addEventListener('click',leaveBuilding);
const playerGroup=npcModel({display_name:'You',role:'Player'},9999);playerGroup.position.set(player.x,0,player.z);scene.add(playerGroup);
let theta=0,phi=.95,radius=25,target=new THREE.Vector3(player.x,0,player.z),drag=null;
function updateCamera(){phi=Math.max(.18,Math.min(1.45,phi));radius=Math.max(7,Math.min(130,radius));camera.position.set(target.x+radius*Math.sin(phi)*Math.sin(theta),target.y+radius*Math.cos(phi),target.z+radius*Math.sin(phi)*Math.cos(theta));camera.lookAt(target)}
updateCamera();
const resize=()=>{const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
if(window.ResizeObserver)new ResizeObserver(resize).observe(viewport);else window.addEventListener('resize',resize);resize();
const drawFrame=()=>{renderer.render(scene,camera);requestAnimationFrame(drawFrame)};drawFrame();
viewport.addEventListener('wheel',e=>{e.preventDefault();radius=Math.max(7,Math.min(90,radius+e.deltaY*.035));updateCamera()},{passive:false});
viewport.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,theta,phi};viewport.setPointerCapture(e.pointerId)});
viewport.addEventListener('pointermove',e=>{if(!drag)return;theta=drag.theta-(e.clientX-drag.x)*.006;phi=drag.phi+(e.clientY-drag.y)*.005;updateCamera()});
viewport.addEventListener('pointerup',e=>{if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7&&!insideBuilding){const rect=renderer.domElement.getBoundingClientRect(),mouse=new THREE.Vector2(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1),ray=new THREE.Raycaster();ray.setFromCamera(mouse,camera);const hits=ray.intersectObjects([worldGroup,npcGroup],true);if(hits.length){let node=hits[0].object;while(node&&node.parent!==worldGroup&&node.parent!==npcGroup)node=node.parent;if(node?.parent===npcGroup&&node.userData?.npc)openNpcConversation(node.userData.npc);else if(node?.parent===worldGroup&&node.userData?.enterable)enterBuilding(node.userData.place,node)}}drag=null});viewport.addEventListener('pointercancel',()=>drag=null);
const move=(dx,dz)=>{player.x=Math.max(-190,Math.min(190,player.x+dx));player.z=Math.max(-160,Math.min(160,player.z+dz));playerGroup.position.set(player.x,0,player.z);target.set(player.x,0,player.z);updateCamera()};
const keyMap={ArrowUp:[0,-2],w:[0,-2],ArrowDown:[0,2],s:[0,2],ArrowLeft:[-2,0],a:[-2,0],ArrowRight:[2,0],d:[2,0]};
const keyHandler=e=>{const m=keyMap[e.key];if(m&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();move(...m)}};
document.addEventListener('keydown',keyHandler);
document.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>{const [dx,dz]=b.dataset.move.split(',').map(Number);move(dx*0.18,dz*0.18)}));
window.addEventListener('pagehide',()=>document.removeEventListener('keydown',keyHandler),{once:true});
try{
let places,npcs;
if(sb){
const results=await Promise.all([
waitFor(sb.from('configkit_sakura_places').select('id,place_name,category,map_x,map_y,district_name,description').order('id').range(0,499).abortSignal(timeout()),'Campus places',10000),
waitFor(sb.from('configkit_sakura_npcs').select('id,display_name,role,home_place_id,personality').eq('is_active',true).order('id').range(0,999).abortSignal(timeout()),'Campus NPCs',10000)
]);
if(results[0].error)throw results[0].error;if(results[1].error)throw results[1].error;
places=results[0].data||[];npcs=results[1].data||[];
}else{
[places,npcs]=await Promise.all([
publicRows('configkit_sakura_places','select=id,place_name,category,map_x,map_y,district_name,description&order=id.asc&limit=500'),
publicRows('configkit_sakura_npcs','select=id,display_name,role,home_place_id,personality&is_active=eq.true&order=id.asc&limit=1000')
]);
}
if(places.length){worldPlaces=places;worldGroup.clear();worldPlaces.forEach((p,i)=>worldGroup.add(buildingFor(p,i)));for(let i=0;i<36;i++){const a=i*Math.PI*2/36;worldGroup.add(treeAt(Math.cos(a)*58,Math.sin(a)*58,i%3!==0))}pc.count=worldPlaces.length}
if(npcs.length){worldNpcs=npcs;npcGroup.clear();worldNpcs.forEach((n,i)=>npcGroup.add(npcModel(n,i)));nc.count=worldNpcs.length}
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');try{const [places,npcs]=await Promise.all([publicRows('configkit_sakura_places','select=id,place_name,category,map_x,map_y,district_name,description&order=id.asc&limit=500'),publicRows('configkit_sakura_npcs','select=id,display_name,role,home_place_id,personality&is_active=eq.true&order=id.asc&limit=1000')]);if(places.length){worldPlaces=places;worldGroup.clear();worldPlaces.forEach((p,i)=>worldGroup.add(buildingFor(p,i)));pc.count=places.length}if(npcs.length){worldNpcs=npcs;npcGroup.clear();worldNpcs.forEach((n,i)=>npcGroup.add(npcModel(n,i)));nc.count=npcs.length}}catch(restError){reportSakuraError('Sakura REST fallback failed',restError?.message||restError,'Public campus data fallback');status('Sakura is using its built-in campus while cloud places and NPCs reconnect.')}}
$('placeCount').textContent=pc.count??worldPlaces.length;$('npcCount').textContent=nc.count??worldNpcs.length;
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');
viewport.innerHTML='<div style="padding:22px;color:#513a50;font-weight:600">The 3D campus could not load: '+esc(e.message||'Unknown graphics or network error')+'. Refresh the page to retry.</div>';
throw e;
}
let placePage=0,npcPage=0;
async function loadPlaces(){
const term=$('placeSearch').value.trim();
try{
let rows=worldPlaces,count=worldPlaces.length;
if(sb){let q=sb.from('configkit_sakura_places').select('id,place_name,district_name,category,description',{count:'exact'}).order('id').range(placePage*50,placePage*50+49).abortSignal(timeout());if(term)q=q.or('place_name.ilike.%'+term+'%,district_name.ilike.%'+term+'%,category.ilike.%'+term+'%');const r=await waitFor(q,'Places directory',9000);if(r.error)throw r.error;rows=r.data||[];count=r.count??rows.length}
else rows=rows.filter(p=>(p.place_name+' '+p.category+' '+p.description).toLowerCase().includes(term.toLowerCase())).slice(placePage*50,placePage*50+50);
if(sb&&term)rows=rows.filter(p=>(p.place_name+' '+p.category+' '+p.description).toLowerCase().includes(term.toLowerCase()));
$('places').innerHTML=rows.map(p=>'<div class="list-item"><span><b>'+esc(p.place_name)+'</b><small>'+esc(p.category)+' · '+esc(p.description)+'</small></span><span class="controls"><span class="pill">#'+esc(p.id)+'</span><button type="button" class="secondary" data-enter-place="'+esc(p.id)+'">Enter</button></span></div>').join('')||'<div class="empty">No places match.</div>';$('places').querySelectorAll('[data-enter-place]').forEach(b=>b.addEventListener('click',()=>enterPlaceById(b.dataset.enterPlace)));$('placePage').textContent='Page '+(placePage+1)+' · '+count+' places';
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');$('places').textContent='Places directory is temporarily unavailable: '+(e.message||'Request timed out')+' Built-in 3D campus remains visible.'}}
async function loadNpcs(){
const term=$('npcSearch').value.trim();
try{
let rows=worldNpcs,count=worldNpcs.length;
if(sb){let q=sb.from('configkit_sakura_npcs').select('id,display_name,role,home_place_id,personality',{count:'exact'}).eq('is_active',true).order('id').range(npcPage*50,npcPage*50+49).abortSignal(timeout());if(term)q=q.or('display_name.ilike.%'+term+'%,role.ilike.%'+term+'%,personality.ilike.%'+term+'%');const r=await waitFor(q,'NPC directory',9000);if(r.error)throw r.error;rows=r.data||[];count=r.count??rows.length}
else rows=rows.filter(n=>(n.display_name+' '+n.role+' '+n.personality).toLowerCase().includes(term.toLowerCase())).slice(npcPage*50,npcPage*50+50);
if(sb&&term)rows=rows.filter(n=>(n.display_name+' '+n.role+' '+n.personality).toLowerCase().includes(term.toLowerCase()));
const npcById=new Map(rows.map(n=>[String(n.id),n]));
$('npcs').innerHTML=rows.map(n=>'<div class="list-item"><span><b>'+esc(n.display_name)+'</b><small>'+esc(n.role)+' · '+esc(n.personality)+'</small></span><span class="controls"><span class="pill">Place '+esc(n.home_place_id)+'</span><button type="button" class="secondary" data-talk-npc="'+esc(n.id)+'">Talk</button></span></div>').join('')||'<div class="empty">No NPCs match.</div>';$('npcs').querySelectorAll('[data-talk-npc]').forEach(b=>b.addEventListener('click',()=>{const npc=npcById.get(String(b.dataset.talkNpc));if(npc)openNpcConversation(npc);else status('That character is not currently loaded in the 3D campus.',true)}));$('npcPage').textContent='Page '+(npcPage+1)+' · '+count+' NPCs';
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');$('npcs').textContent='NPC directory is temporarily unavailable: '+(e.message||'Request timed out')+' Built-in characters remain in the 3D world.'}}
$('placeSearch').addEventListener('input',()=>{placePage=0;loadPlaces()});$('npcSearch').addEventListener('input',()=>{npcPage=0;loadNpcs()});
$('placePrev').onclick=()=>{placePage=Math.max(0,placePage-1);loadPlaces()};$('placeNext').onclick=()=>{placePage++;loadPlaces()};
$('npcPrev').onclick=()=>{npcPage=Math.max(0,npcPage-1);loadNpcs()};$('npcNext').onclick=()=>{npcPage++;loadNpcs()};
await Promise.all([loadPlaces(),loadNpcs()]);
status('Sakura 3D campus loaded — '+worldPlaces.length+' buildings/places and '+worldNpcs.length+' NPCs. Drag to rotate, use the mouse wheel or pinch to zoom, and use WASD, arrow keys or the on-screen pad to walk.');
}async function editor(){
const guestKey='configkit-sakura-guest-drafts',limit=500000,pageSize=100;
let current=null,page=0,loadToken=0,focusCameraAt=()=>{},records=[],objects=[],selected=null,selectionBox=null,places=[],renderer,scene,camera,raycaster,groundPlane,dragging=null,orbiting=null,threeReady=false;
const viewport=$('studioViewport');
const timeout=()=>AbortSignal.timeout(15000);
function capacity(){const n=Number(current?.prop_count||0);$('capacity').textContent=n.toLocaleString()+' / 500,000 props';}
function guestSave(){try{localStorage.setItem(guestKey,JSON.stringify(records));$('guestProps').textContent=records.length.toLocaleString()+' guest props stored in this browser.'}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');status('Local draft storage is full. Remove some props or sign in to save a larger collection.',true)}}
function geometryFor(kind,color){
const group=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:color||'#efafd0',roughness:.82}),dark=new THREE.MeshStandardMaterial({color:'#79566c',roughness:.9}),green=new THREE.MeshStandardMaterial({color:'#6eaa79',roughness:.9}),pink=new THREE.MeshStandardMaterial({color:'#f2a9d0',roughness:.8}),white=new THREE.MeshStandardMaterial({color:'#fff4f8',roughness:.8});
function box(w,h,d,m,x=0,y=h/2,z=0){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;group.add(o);return o}
function sphere(r,m,x,y,z){const o=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),m);o.position.set(x,y,z);o.castShadow=true;group.add(o);return o}
if(kind.includes('tree')||kind==='sakura-tree'){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,1.7,8),dark);trunk.position.y=.85;trunk.castShadow=true;group.add(trunk);sphere(.85,kind==='sakura-tree'?pink:green,0,2,0);sphere(.48,kind==='sakura-tree'?white:green,.45,2.25,.12);sphere(.42,kind==='sakura-tree'?pink:green,-.42,2.35,-.1)}
else if(kind==='flower'){box(.08,.7,.08,green,0,.35,0);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;sphere(.17,pink,Math.cos(a)*.18,.78,Math.sin(a)*.18)}sphere(.12,new THREE.MeshStandardMaterial({color:'#f4ca64'}),0,.78,0)}
else if(kind==='bench'){box(1.7,.16,.55,mat,0,.65,0);box(1.7,.55,.13,dark,0,.95,-.22);[-.65,.65].forEach(x=>box(.12,.62,.12,dark,x,.31,0))}
else if(kind==='lamp'){box(.12,2.2,.12,dark,0,1.1,0);sphere(.3,new THREE.MeshStandardMaterial({color:'#ffe7a4',emissive:'#a47b37',emissiveIntensity:.25}),0,2.3,0)}
else if(kind==='classroom'||kind==='house'){const w=kind==='classroom'?4:2.7,d=kind==='classroom'?3.2:2.6;box(w,2.1,d,kind==='classroom'?white:mat,0,1.05,0);const roof=new THREE.Mesh(new THREE.ConeGeometry(kind==='classroom'?2.8:2,1.25,4),new THREE.MeshStandardMaterial({color:'#b65e83'}));roof.position.y=2.72;roof.rotation.y=Math.PI/4;roof.scale.z=kind==='classroom'?1.15:1;roof.castShadow=true;group.add(roof);box(.65,1.25,.08,dark,0,.62,d/2+.045);[-.9,.9].forEach(x=>{box(.55,.65,.07,new THREE.MeshStandardMaterial({color:'#9ed9ee'}),x,1.3,d/2+.05)})}
else if(kind==='fountain'){const base=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.25,.35,24),mat);base.position.y=.18;group.add(base);const water=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,.12,24),new THREE.MeshStandardMaterial({color:'#8bd7ed',metalness:.2,roughness:.2}));water.position.y=.42;group.add(water);const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,.8,12),white);pillar.position.y=.8;group.add(pillar);sphere(.3,new THREE.MeshStandardMaterial({color:'#8bd7ed'}),0,1.3,0)}
else if(kind==='playground'){box(2.4,.18,1.2,mat,0,1.2,0);[-.8,.8].forEach(x=>box(.12,1.4,.12,dark,x,.7,0));box(2,.12,.12,dark,0,1.35,0);const slide=new THREE.Mesh(new THREE.BoxGeometry(.8,.12,1.7),new THREE.MeshStandardMaterial({color:'#8bc8ec'}));slide.position.set(0,.55,.9);slide.rotation.x=-.35;group.add(slide)}
else if(kind==='fence'){box(2,.12,.14,mat,0,.9,0);box(2,.12,.14,mat,0,.35,0);for(let x=-.9;x<=.91;x+=.3)box(.09,1,.12,dark,x,.5,0)}
else if(kind==='sign'){box(1.25,.7,.12,mat,0,1.2,0);box(.12,1.2,.12,dark,0,.6,0)}
else if(kind==='rock'){const o=new THREE.Mesh(new THREE.DodecahedronGeometry(.65,1),mat);o.position.y=.48;o.scale.set(1.2,.8,1);o.castShadow=true;group.add(o)}
else if(kind==='table'){box(1.5,.16,1,mat,0,.9,0);[-.55,.55].forEach(x=>[-.35,.35].forEach(z=>box(.12,.85,.12,dark,x,.42,z)))}
else if(kind==='chair'){box(.85,.14,.8,mat,0,.55,0);box(.85,.95,.13,mat,0,1,-.33);[-.3,.3].forEach(x=>[-.28,.28].forEach(z=>box(.1,.55,.1,dark,x,.27,z)))}
else{box(1,.8,1,mat)}
group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return group
}
function addStaticWorld(){
const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.MeshStandardMaterial({color:'#bfe2bd',roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.03;ground.receiveShadow=true;scene.add(ground);
const grid=new THREE.GridHelper(180,90,'#b9a7b7','#d7cbd4');grid.position.y=.005;scene.add(grid);
const roadmat=new THREE.MeshStandardMaterial({color:'#d7c9bc'});const road=new THREE.Mesh(new THREE.BoxGeometry(9,.04,100),roadmat);road.position.set(0,0,-3);scene.add(road);
const school=geometryFor('classroom','#fff0f6');school.position.set(-10,0,-12);school.scale.set(1.5,1.25,1.5);scene.add(school);
const trees=[[-15,-5],[14,-12],[12,12],[-14,15],[20,2],[-22,3]];trees.forEach((p,i)=>{const t=geometryFor(i%2?'tree':'sakura-tree');t.position.set(p[0],0,p[1]);t.scale.setScalar(1.3);scene.add(t)});
}
function init3D(){
if(!window.THREE){status('The 3D engine could not load. Check your connection, then refresh.',true);viewport.innerHTML='<div class="empty">3D engine unavailable. Refresh this page to retry.</div>';return false}
try{
scene=new THREE.Scene();scene.background=new THREE.Color('#c9eafa');scene.fog=new THREE.Fog('#c9eafa',75,170);
camera=new THREE.PerspectiveCamera(48,1,.1,300);camera.position.set(24,22,28);camera.lookAt(0,0,0);
renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:false});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.shadowMap.enabled=false;renderer.outputColorSpace=THREE.SRGBColorSpace;viewport.innerHTML='';viewport.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight('#ffffff','#789b7b',2));const sun=new THREE.DirectionalLight('#fff4e7',2.2);sun.position.set(-25,40,20);scene.add(sun);
addStaticWorld();raycaster=new THREE.Raycaster();groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
let theta=Math.PI/4,phi=1.05,radius=42,target=new THREE.Vector3(0,0,0);
function cameraUpdate(){phi=Math.max(.22,Math.min(1.48,phi));radius=Math.max(8,Math.min(100,radius));camera.position.set(target.x+radius*Math.sin(phi)*Math.sin(theta),target.y+radius*Math.cos(phi),target.z+radius*Math.sin(phi)*Math.cos(theta));camera.lookAt(target)}
focusCameraAt=position=>{target.copy(position);cameraUpdate()};
cameraUpdate();
function resize(){if(!renderer||!camera)return;const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
if(window.ResizeObserver)new ResizeObserver(resize).observe(viewport);else window.addEventListener('resize',resize);
resize();
function render(){if(!renderer)return;try{if(selectionBox)selectionBox.update();renderer.render(scene,camera)}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');status('The 3D view paused: '+(e.message||'graphics error')+'. Refresh to retry.',true);return}requestAnimationFrame(render)}render();
const dom=renderer.domElement;
function pointerRay(e){const rect=dom.getBoundingClientRect();return new THREE.Vector2(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1)}
function hitObject(e){raycaster.setFromCamera(pointerRay(e),camera);const hits=raycaster.intersectObjects(objects.flatMap(o=>o.children),true);return hits.length?objects.find(o=>{let p=hits[0].object;while(p&&p.parent!==scene)p=p.parent;return p===o}):null}
function groundPoint(e){raycaster.setFromCamera(pointerRay(e),camera);const p=new THREE.Vector3();return raycaster.ray.intersectPlane(groundPlane,p)?p:null}
dom.addEventListener('pointerdown',e=>{const hit=hitObject(e);if(hit){selectObject(hit);const p=groundPoint(e);dragging={object:hit,pointerId:e.pointerId,offset:p?new THREE.Vector3(hit.position.x-p.x,0,hit.position.z-p.z):new THREE.Vector3()};dom.setPointerCapture(e.pointerId)}else{orbiting={x:e.clientX,y:e.clientY,theta,phi};dom.setPointerCapture(e.pointerId)}});
dom.addEventListener('pointermove',e=>{if(dragging){const p=groundPoint(e);if(p){dragging.object.position.x=p.x+dragging.offset.x;dragging.object.position.z=p.z+dragging.offset.z;syncSelectionFields()}}else if(orbiting){theta=orbiting.theta-(e.clientX-orbiting.x)*.006;phi=orbiting.phi+(e.clientY-orbiting.y)*.005;cameraUpdate()}});
dom.addEventListener('pointerup',()=>{if(dragging){persistSelectedPosition();dragging=null}orbiting=null});
dom.addEventListener('pointercancel',()=>{dragging=null;orbiting=null});
dom.addEventListener('wheel',e=>{e.preventDefault();radius+=e.deltaY*.035;cameraUpdate()},{passive:false});
$('resetCamera').onclick=()=>{theta=Math.PI/4;phi=1.05;radius=42;target.set(0,0,0);cameraUpdate()};
function panCamera(direction){
const step=5,forward=new THREE.Vector3(-Math.sin(theta),0,-Math.cos(theta)),right=new THREE.Vector3(Math.cos(theta),0,-Math.sin(theta));
if(direction==='up')target.addScaledVector(forward,step);
if(direction==='down')target.addScaledVector(forward,-step);
if(direction==='left')target.addScaledVector(right,-step);
if(direction==='right')target.addScaledVector(right,step);
cameraUpdate();
}
[['panUp','up'],['panDown','down'],['panLeft','left'],['panRight','right']].forEach(([id,direction])=>{const button=$(id);if(button)button.addEventListener('click',()=>panCamera(direction))});

threeReady=true;return true;
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');renderer=null;scene=null;threeReady=false;viewport.innerHTML='<div class="empty">Your browser could not start the 3D graphics view. Try refreshing or using a browser with WebGL enabled.</div>';status('3D graphics could not start: '+(e.message||'WebGL initialization failed'),true);return false}
}
function recordFor(o){return o?.userData.record||null}
function selectObject(o){
selected=o;if(selectionBox){scene.remove(selectionBox);selectionBox.geometry.dispose();selectionBox.material.dispose();selectionBox=null}
if(o){selectionBox=new THREE.BoxHelper(o,0xff4f9a);scene.add(selectionBox);const r=recordFor(o);$('selectionInfo').textContent=(r?.label||r?.prop_type||'Prop')+' · ID '+(r?.id??'Unsaved');$('selectedName').value=r?.label||r?.prop_type||'';$('selectedColor').value=r?.color||'#efafd0';$('selectedScale').value=Number(r?.scale)||1;syncSelectionFields()}else{$('selectionInfo').textContent='Select an object in the 3D world.';$('selectedName').value=''}
}
function syncSelectionFields(){if(!selected)return;const r=recordFor(selected);$('selectionInfo').textContent=(r?.label||r?.prop_type||'Prop')+' · X '+selected.position.x.toFixed(1)+' · Y '+selected.position.y.toFixed(1)+' · Z '+selected.position.z.toFixed(1);}
function addToScene(record){
const o=geometryFor(record.prop_type,record.color);o.position.set(Number(record.x)||0,Number(record.y)||0,Number(record.z)||0);o.rotation.y=Number(record.rotation)||0;o.scale.setScalar(Number(record.scale)||1);o.userData.record=record;scene.add(o);objects.push(o);return o
}
function updateCapacityFromRows(){capacity();if(current){$('capacity').textContent=(Number(current.prop_count||0)).toLocaleString()+' / 500,000 props';}}
async function ensureCollection(){
if(!user)return null;if(current)return current;
const r=await sb.from('configkit_sakura_collections').insert({owner_id:user.id,title:$('title').value.trim()||'My Sakura World',description:$('description').value.trim(),status:'draft'}).select('*').single();if(r.error)throw r.error;current=r.data;
const opt=document.createElement('option');opt.value=current.id;opt.textContent=current.title+' · draft';$('collection').append(opt);$('collection').value=current.id;return current
}
async function refreshCount(){if(!current||!user){capacity();return}const q=sb.from('configkit_sakura_props').select('id',{count:'exact',head:true}).eq('collection_id',current.id);const r=await waitFor(q,'Collection count request',12000);if(!r.error){current.prop_count=r.count||0;updateCapacityFromRows()}}
async function saveRecord(record){
if(user){const c=await ensureCollection();const r=await sb.from('configkit_sakura_props').insert({collection_id:c.id,owner_id:user.id,prop_type:record.prop_type,label:record.label,x:record.x,y:record.y,z:record.z,color:record.color,rotation:record.rotation||0,scale:record.scale||1}).select('id,collection_id,prop_type,label,x,y,z,color,rotation,scale').single();if(r.error)throw r.error;record.id=r.data.id;record.collection_id=c.id;record._saved=true;await refreshCount()}else{record.id=record.id||'guest-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);if(!records.some(x=>x.id===record.id))records.push(record);guestSave()}
}
async function persistSelectedPosition(){
if(!selected)return;const r=recordFor(selected);if(!r)return;Object.assign(r,{x:+selected.position.x.toFixed(2),y:+selected.position.y.toFixed(2),z:+selected.position.z.toFixed(2),rotation:+selected.rotation.y.toFixed(3),scale:+selected.scale.x.toFixed(2)});
if(user&&r._saved){const q=await sb.from('configkit_sakura_props').update({x:r.x,y:r.y,z:r.z,rotation:r.rotation,scale:r.scale}).eq('id',r.id).eq('collection_id',current.id);if(q.error)status('Move is visible, but cloud save failed: '+q.error.message,true);else status('Item moved and saved.')}else if(!user){const i=records.findIndex(x=>x.id===r.id);if(i>=0)records[i]=r;guestSave()}
}
function addProp(kind,overrides={}){
if((Number(current?.prop_count)||records.length)>=limit){status('This collection reached its 500,000 prop capacity.',true);return}
const record={prop_type:kind,label:overrides.label||kind.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),x:overrides.x??0,y:0,z:overrides.z??0,color:overrides.color||'#efafd0',rotation:0,scale:1};
const o=addToScene(record);selectObject(o);
saveRecord(record).then(()=>{if(user){page=Math.floor(Math.max(0,(Number(current?.prop_count||0)-1))/pageSize);loadPage(page)}status('Added '+record.label+' to your 3D world.')}).catch(e=>{scene.remove(o);objects=objects.filter(x=>x!==o);selectObject(null);status(e.message||'Could not save this prop.',true)});
}
function clearSceneProps(){objects.forEach(o=>scene.remove(o));objects=[];selectObject(null)}
async function loadPage(nextPage=0){
if(!threeReady){status('The 3D view is not ready yet. Refresh the page and try again.',true);return}
if(!user){records.forEach(r=>{if(!objects.some(o=>recordFor(o)?.id===r.id))addToScene(r)});$('guestProps').textContent=records.length+' guest props in this draft.';return}
if(!current){$('props').innerHTML='<div class="empty">Create your first collection by adding a prop.</div>';return}
const token=++loadToken,total=Number(current.prop_count||0),maxPage=Math.max(0,Math.ceil(total/pageSize)-1);
page=Math.min(Math.max(0,Number(nextPage)||0),maxPage);
const from=page*pageSize,to=from+pageSize-1;
status('Loading 3D project… fetching props '+(from+1)+'–'+Math.min(to+1,total||to+1)+'.');
try{
const query=sb.from('configkit_sakura_props').select('id,collection_id,prop_type,label,x,y,z,color,rotation,scale').eq('collection_id',current.id).order('id').range(from,to);const r=await waitFor(query,'Loading 3D project props',12000);
if(token!==loadToken)return;
if(r.error)throw r.error;
clearSceneProps();records=r.data||[];records.forEach(addToScene);
$('props').innerHTML=records.map(p=>'<button class="list-item prop-row" data-id="'+p.id+'"><span><b>'+esc(p.label||p.prop_type)+'</b><small>Prop #'+p.id+' · X '+p.x+' · Y '+p.y+' · Z '+p.z+'</small></span><span class="pill">'+esc(p.prop_type)+'</span></button>').join('')||'<div class="empty">This project has no props yet. Choose a prop from the palette to start building.</div>';
$('props').querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{const o=objects.find(x=>String(recordFor(x)?.id)===b.dataset.id);if(o){selectObject(o);focusCameraAt(o.position)}});
$('propPage').textContent='Page '+(page+1)+' · '+(total? (from+1).toLocaleString()+'–'+Math.min(from+records.length,total).toLocaleString():'0 items');
updateCapacityFromRows();
status('3D project loaded successfully · '+records.length.toLocaleString()+' props in this page · '+total.toLocaleString()+' total.');
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');if(token===loadToken){$('props').innerHTML='<div class="empty">3D project items did not load. '+esc(e.message||'Unknown loading error')+' Try selecting the project again or refreshing.</div>';status('Could not finish loading this 3D project: '+(e.message||'Unknown loading error'),true)}}
}
function selectedUpdate(payload){
if(!selected)return;const r=recordFor(selected);if(!r)return;
Object.assign(r,payload);const old=selected;const pos=old.position.clone(),rot=old.rotation.y;scene.remove(old);objects=objects.filter(o=>o!==old);const fresh=addToScene({...r,x:pos.x,y:pos.y,z:pos.z,rotation:rot});selectObject(fresh);
if(user&&r._saved)sb.from('configkit_sakura_props').update(payload).eq('id',r.id).eq('collection_id',current.id).then(q=>{if(q.error)status(q.error.message,true)});
else guestSave();
}
async function deleteSelected(){
if(!selected)return;const r=recordFor(selected);if(user&&r?._saved){const q=await sb.from('configkit_sakura_props').delete().eq('id',r.id).eq('collection_id',current.id);if(q.error){status(q.error.message,true);return}}else{records=records.filter(x=>x.id!==r?.id);guestSave()}
scene.remove(selected);objects=objects.filter(o=>o!==selected);selectObject(null);await refreshCount();if(user)await loadPage(page);status('Item removed from your world.')
}
if(!init3D())return;
document.querySelectorAll('.prop-choice').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.prop-choice').forEach(x=>x.classList.remove('active'));b.classList.add('active');addProp(b.dataset.kind)}));
$('applyDetails').onclick=()=>{if(!selected)return;selectedUpdate({label:$('selectedName').value.trim()||'Sakura prop',color:$('selectedColor').value,scale:Number($('selectedScale').value)||1})};
$('deleteProp').onclick=deleteSelected;
$('duplicateProp').onclick=()=>{if(!selected)return;const r=recordFor(selected);addProp(r.prop_type,{label:(r.label||r.prop_type)+' copy',x:selected.position.x+2,z:selected.position.z+2,color:r.color})};
$('moveUp').onclick=()=>{if(selected){selected.position.z-=1;syncSelectionFields();persistSelectedPosition()}};
$('moveDown').onclick=()=>{if(selected){selected.position.z+=1;syncSelectionFields();persistSelectedPosition()}};
$('moveLeft').onclick=()=>{if(selected){selected.position.x-=1;syncSelectionFields();persistSelectedPosition()}};
$('moveRight').onclick=()=>{if(selected){selected.position.x+=1;syncSelectionFields();persistSelectedPosition()}};
$('rotateLeft').onclick=()=>{if(selected){selected.rotation.y-=Math.PI/8;persistSelectedPosition()}};
$('rotateRight').onclick=()=>{if(selected){selected.rotation.y+=Math.PI/8;persistSelectedPosition()}};
$('addPlace').onclick=()=>{const p=places.find(x=>String(x.id)===$('placePicker').value);if(!p){status('Choose a place first.',true);return}addProp('sign',{label:p.place_name,x:(Number(p.map_x)||0)-50,z:(Number(p.map_y)||0)-50,color:'#f1c4da'})};
$('saveCollection').onclick=async()=>{try{if(!user){guestSave();status('Guest draft saved on this device.');return}const c=await ensureCollection();const r=await sb.from('configkit_sakura_collections').update({title:$('title').value.trim()||'My Sakura World',description:$('description').value.trim(),status:'draft'}).eq('id',c.id);if(r.error)throw r.error;current.status='draft';status('Draft saved.')}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');status(e.message||String(e),true)}};
$('publish').onclick=async()=>{try{if(!user){status('Sign in to publish your world.',true);return}const c=await ensureCollection();const r=await sb.from('configkit_sakura_collections').update({title:$('title').value.trim()||'My Sakura World',description:$('description').value.trim(),status:'published',published_at:new Date().toISOString()}).eq('id',c.id);if(r.error)throw r.error;current.status='published';status('Your 3D world is published! Collection ID: '+c.id)}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');status(e.message||String(e),true)}};
$('loadMore').onclick=()=>loadPage(page+1);$('prevPage').onclick=()=>loadPage(page-1);
$('collection').addEventListener('change',async()=>{if(!user)return;const id=$('collection').value;loadToken++;if(!id){current=null;clearSceneProps();$('props').innerHTML='';capacity();status('New 3D project ready. Add a prop to begin.');return}status('Opening selected 3D project…');try{const r=await sb.from('configkit_sakura_collections').select('*').eq('id',id).single().abortSignal(timeout());if(r.error)throw r.error;current=r.data;$('title').value=current.title;$('description').value=current.description;await refreshCount();await loadPage(0)}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');status('Could not open this 3D project: '+(e.name==='TimeoutError'?'The request timed out.':(e.message||'Unknown loading error')),true)}});
try{
if(user){const r=await sb.from('configkit_sakura_collections').select('*').eq('owner_id',user.id).order('updated_at',{ascending:false}).abortSignal(timeout());if(r.error)throw r.error;(r.data||[]).forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.title+' · '+c.status+' · '+Number(c.prop_count||0).toLocaleString();$('collection').append(o)});if(r.data?.length){current=r.data[0];$('collection').value=current.id;$('title').value=current.title;$('description').value=current.description;await refreshCount();await loadPage(0)}else{$('props').innerHTML='<div class="empty">No saved collections yet. Add a prop to create your first world.</div>'}}
else{try{records=JSON.parse(localStorage.getItem(guestKey)||'[]')}catch{records=[]}records.forEach(addToScene);$('guestProps').textContent=records.length+' guest props stored locally.'}
places=[{id:'local-school',place_name:'Sakura Academy',category:'School',map_x:40,map_y:40},{id:'local-garden',place_name:'Cherry Blossom Garden',category:'Garden',map_x:65,map_y:35},{id:'local-library',place_name:'School Library',category:'Library',map_x:50,map_y:55},{id:'local-cafe',place_name:'Campus Cafe',category:'Cafe',map_x:30,map_y:65},{id:'local-park',place_name:'Sakura Park',category:'Park',map_x:75,map_y:70}];
if(sb){try{const pr=await sb.from('configkit_sakura_places').select('id,place_name,category,map_x,map_y').order('id').range(0,499).abortSignal(timeout());if(!pr.error&&pr.data?.length)places=pr.data}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');cloudUnavailable=true;status('Guest editor is ready. Campus place list is using built-in examples while cloud data reconnects.')}} 
$('placePicker').innerHTML=places.map(p=>'<option value="'+esc(p.id)+'">#'+esc(p.id)+' · '+esc(p.place_name)+' ('+esc(p.category)+')</option>').join('');
capacity();status(user?'3D Studio ready — drag props to move, scroll to zoom, and use the palette to build.':cloudUnavailable?'Guest 3D Studio ready — local drafts work. Account service is unavailable, so cloud collections and publishing are paused.':'Guest 3D Studio ready — your draft is stored on this device. Sign in to publish.');
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');status('Studio loaded, but saved collections could not be fetched: '+(e.message||'Request timed out'),true)}
}
async function publicProps(){
let page=0;const timeout=()=>AbortSignal.timeout(10000);
async function load(){
status('Loading published collections…');
$('collections').innerHTML='<div class="empty">Connecting to the community gallery…</div>';
try{
let q=sb.from('configkit_sakura_collections').select('id,title,description,prop_count,published_at',{count:'exact'}).eq('status','published').order('published_at',{ascending:false}).range(page*30,page*30+29).abortSignal(timeout());
const term=$('search').value.trim();if(term)q=q.or('title.ilike.%'+term+'%,description.ilike.%'+term+'%');
const r=await q;if(r.error)throw r.error;
$('collections').innerHTML=(r.data||[]).map(c=>'<article class="card"><span class="pill">'+c.prop_count+' props</span><h3>'+esc(c.title)+'</h3><p>'+esc(c.description)+'</p><small>Collection ID: <code>'+c.id+'</code></small><div class="controls"><button data-load="'+c.id+'">Load props</button></div><div id="props-'+c.id+'"></div></article>').join('')||'<div class="empty">No published community props yet. Create a collection in Sakura Prop Studio and publish it to appear here.</div>';
document.querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>loadProps(b.dataset.load));
$('collectionPage').textContent='Page '+(page+1)+' · '+(r.count??0)+' published collections';
status((r.count||0)===0?'Gallery ready — no published collections yet.':'Community gallery loaded · '+r.count+' published collections.');
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');const message=e.name==='TimeoutError'?'The community request timed out. Please use Refresh to try again.':(e.message||'Unable to load community props.');$('collections').innerHTML='<div class="empty">Community props could not load: '+esc(message)+'</div>';status(message,true)}
}
async function loadProps(id,page=0){
const el=$('props-'+id);if(el)el.textContent='Loading props…';
try{const r=await sb.from('configkit_sakura_props').select('id,prop_type,label,x,y,z,color').eq('collection_id',id).order('id').range(page*50,page*50+49).abortSignal(timeout());if(r.error)throw r.error;
if(!el)return;el.innerHTML='<div class="list">'+(r.data||[]).map(p=>'<div class="list-item"><span><b>'+esc(p.label||p.prop_type)+'</b><small>Prop ID: <code>'+p.id+'</code> · '+esc(p.prop_type)+' · position '+p.x+', '+p.y+', '+p.z+'</small></span><button class="secondary" data-prop="'+p.id+'">Load by ID</button></div>').join('')+'</div>'+(r.data.length===50?'<button class="secondary" data-next>Load next 50 props</button>':'');
el.querySelectorAll('[data-prop]').forEach(b=>b.onclick=()=>loadById(b.dataset.prop));const next=el.querySelector('[data-next]');if(next)next.onclick=()=>loadProps(id,page+1);
}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');if(el)el.textContent='Props could not load: '+(e.message||'Request timed out')}}
async function loadById(id){
try{const r=await sb.from('configkit_sakura_props').select('id,collection_id,prop_type,label,x,y,z,color').eq('id',Number(id)).maybeSingle().abortSignal(timeout());if(r.error||!r.data)throw r.error||new Error('That prop is not public or could not be found.');const c=await sb.from('configkit_sakura_collections').select('title').eq('id',r.data.collection_id).eq('status','published').maybeSingle().abortSignal(timeout());if(c.error||!c.data)throw c.error||new Error('That prop is not in a published collection.');$('loadedProp').textContent='Loaded prop #'+r.data.id+' — '+(r.data.label||r.data.prop_type)+' from '+c.data.title+' at ('+r.data.x+', '+r.data.y+', '+r.data.z+').';status('Public prop loaded by ID.')}catch(e){reportSakuraError('Sakura handled exception',e?.message||e,'Captured by Sakura page handler');status(e.message||'Could not load prop.',true)}}
$('search').addEventListener('input',()=>{page=0;load()});$('refresh').onclick=load;$('prev').onclick=()=>{page=Math.max(0,page-1);load()};$('next').onclick=()=>{page++;load()};$('loadId').onclick=()=>loadById($('propId').value.trim());await load()
}
async function multiplayer(){let roomId=null,timer=null;const name=()=>$('playerName').value.trim();async function enter(id,code){roomId=id;$('roomCodeOut').textContent=code||'Room joined';$('roomPanel').hidden=false;$('createRoom').disabled=true;$('joinRoom').disabled=true;await refresh();if(timer)clearInterval(timer);timer=setInterval(refresh,3500);status('Connected to Sakura room '+(code||'')+'. Keep chat friendly and school-appropriate.')}async function refresh(){if(!roomId)return;const [m,c]=await Promise.all([sb.from('configkit_sakura_room_members').select('user_id,display_name,joined_at').eq('room_id',roomId).order('joined_at'),sb.from('configkit_sakura_room_messages').select('id,user_id,body,created_at').eq('room_id',roomId).order('id',{ascending:true}).limit(100)]);if(m.error||c.error){status((m.error||c.error).message,true);return}$('members').innerHTML=m.data.map(x=>'<div class="list-item"><b>'+esc(x.display_name)+'</b><small>'+(x.user_id===user.id?'You':'Player')+'</small></div>').join('');$('chatLog').innerHTML=c.data.map(x=>{const person=m.data.find(y=>y.user_id===x.user_id);return '<div class="chat-line"><b>'+esc(person?.display_name||'Player')+':</b> '+esc(x.body)+' <small>'+new Date(x.created_at).toLocaleTimeString()+'</small></div>'}).join('');$('chatLog').scrollTop=$('chatLog').scrollHeight} $('createRoom').onclick=async()=>{if(!user){status('Sign in to use multiplayer.',true);return}const r=await sb.rpc('configkit_sakura_create_room',{p_display_name:name()});if(r.error){status(r.error.message,true);return}const row=Array.isArray(r.data)?r.data[0]:r.data;await enter(row.room_id,row.room_code)};$('joinRoom').onclick=async()=>{if(!user){status('Sign in to use multiplayer.',true);return}const r=await sb.rpc('configkit_sakura_join_room',{p_code:$('roomCode').value.trim(),p_display_name:name()});if(r.error){status(r.error.message,true);return}await enter(r.data,$('roomCode').value.trim())};$('sendChat').onclick=async()=>{const body=$('chatInput').value.trim();if(!roomId||!body)return;if(body.length>500){status('Chat messages must be 500 characters or fewer.',true);return}const r=await sb.from('configkit_sakura_room_messages').insert({room_id:roomId,user_id:user.id,body});if(r.error){status(r.error.message,true);return}$('chatInput').value='';await refresh()};$('chatInput').addEventListener('keydown',e=>{if(e.key==='Enter')$('sendChat').click()});$('leaveRoom').onclick=async()=>{if(timer)clearInterval(timer);if(roomId)await sb.from('configkit_sakura_room_members').delete().eq('room_id',roomId).eq('user_id',user.id);roomId=null;$('roomPanel').hidden=true;$('createRoom').disabled=false;$('joinRoom').disabled=false;status('You left the room.')} ;if(!user){$('multiplayerGate').hidden=false;$('roomControls').hidden=true;status('Sign in to create or join a multiplayer room.',true)}else{$('multiplayerGate').hidden=true;$('roomControls').hidden=false;status('Choose a player name, then create a room or enter a six-digit code.')}}document.addEventListener('DOMContentLoaded',init)})();