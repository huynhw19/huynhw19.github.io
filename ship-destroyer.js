(()=>{
'use strict';
const SUPABASE_URL='https://gwhqnqzzlgslwgijkkpt.supabase.co';
const SUPABASE_KEY='sb_publishable_qf35m_HhuP-QC_lFVlfmWg_VLPoUY7w';
const $=id=>document.getElementById(id);
const page=document.body.dataset.page||'game';
let sb=null,user=null,features=[],currentRoom=null,chatTimer=null,chatMuted=false;
const say=(id,msg)=>{const el=$(id);if(el)el.textContent=msg};
const safe=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function connect(){
 if(!window.supabase?.createClient){say('status','Supabase library did not load.');return}
 sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 try{chatMuted=!!JSON.parse(localStorage.getItem('configkit-ship-destroyer-settings')||'{}').chat_mute}catch(_){}
 try{const r=await sb.auth.getUser();user=r.data?.user||null}catch(e){console.warn(e)}
 sb.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;refreshAccount()});
 refreshAccount();
 try{const r=await sb.from('configkit_ship_destroyer_features').select('access_tier,feature_key,title,description,is_active').eq('is_active',true).order('id');if(r.error)throw r.error;features=r.data||[]}
 catch(e){console.warn('Feature catalogue unavailable',e);features=[]}
 refreshAccount();
 if(page==='game')initGame();
 if(page==='editor')initEditor();
 if(page==='multiplayer')initMultiplayer();
 if(page==='public')initPublic();
}
function refreshAccount(){
 const label=$('accountStatus');if(label)label.textContent=user?'Signed in — account features unlocked':'Guest mode — sign in to unlock account features';
 document.querySelectorAll('[data-account-only]').forEach(el=>{el.hidden=!user});
 if(page==='game')renderFeatures();
}
function renderFeatures(){
 const guest=$('guestFeatures'),account=$('accountFeatures');
 if(!guest||!account)return;
 const rows=features.length?features:[];
 guest.innerHTML='';account.innerHTML='';
 rows.forEach(f=>{
  const b=document.createElement('button');b.className='feature';b.type='button';b.innerHTML=safe(f.title)+'<small>'+safe(f.description)+'</small>';
  b.addEventListener('click',()=>runFeature(f.feature_key,f.title));
  (f.access_tier==='guest'?guest:account).appendChild(b);
 });
 if(!rows.length){guest.textContent='Feature list is temporarily unavailable.';account.textContent='Account feature list is temporarily unavailable.'}
 say('guestCount',rows.filter(f=>f.access_tier==='guest').length+' guest features');
 say('accountCount',rows.filter(f=>f.access_tier==='account').length+' account features');
}
function runFeature(key,title){
 if(key==='room_create'||key==='room_join'||key==='room_chat'||key==='room_leave'){location.href='ship-destroyer-multiplayer.html'+(key==='room_create'?'?mode=create':key==='room_join'?'?mode=join':'?mode=chat');return}
 if(key==='private_levels'||key==='publish_level'||key==='edit_level'||key==='practice_builder'||key==='zone_builder'||key==='debris_editor'||key==='test_level'||key==='export_level'||key==='import_level'){location.href='ship-destroyer-editor.html';return}
 if(key==='public_gallery'||key==='favorite_levels'){location.href='ship-destroyer-public.html';return}
 if(key==='account_dashboard'){location.href='dashboard.html';return}
 if(key==='pause_game'){gamePaused=true;say('gameStatus','Paused. Choose Resume to continue.');return}
 if(key==='resume_game'){gamePaused=false;say('gameStatus','Back to harbour cleanup!');drawGame();return}
 if(key==='restart_round'){resetGame();say('gameStatus','Fresh harbor round started.');return}
 if(key==='save_score'){localStorage.setItem('configkit-ship-destroyer-best',String(Math.max(score,Number(localStorage.getItem('configkit-ship-destroyer-best')||0))));say('gameStatus','Your best score is saved on this device.');return}
 if(key==='best_score'){say('gameStatus','Best local score: '+(localStorage.getItem('configkit-ship-destroyer-best')||'0'));return}
 if(key==='share_result'){const text='ConfigKit Ship Destroyer — Harbor Cleanup score: '+score; if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>say('gameStatus','Score summary copied!')).catch(()=>say('gameStatus',text));else say('gameStatus',text);return}
 if(key==='sound_toggle'||key==='music_toggle'||key==='chat_mute'||key==='reduced_motion'||key==='high_contrast'||key==='large_text'){toggleSetting(key,title);return}
 if(key==='reset_settings'){localStorage.removeItem('configkit-ship-destroyer-settings');document.documentElement.style.fontSize='';document.body.style.filter='';say('gameStatus','Display settings reset.');return}
 if(key==='random_layout'){spawnDebris();drawGame();say('gameStatus','A fresh debris layout is ready.');return}
 if(key==='cloud_save'){saveCloudProgress();return}
 if(key==='cloud_load'){loadCloudProgress();return}
 if(key==='chat_history'){location.href='ship-destroyer-multiplayer.html?mode=chat';return}
 if(key==='room_roster'||key==='host_controls'||key==='room_settings'||key==='multiplayer_invites'||key==='private_room'){location.href='ship-destroyer-multiplayer.html';return}
 if(key==='level_search'||key==='level_tags'||key==='level_notes'||key==='duplicate_level'||key==='delete_level'){location.href='ship-destroyer-editor.html';return}
 say('gameStatus',title+' enabled. Try it in your next harbor round!');
}
function toggleSetting(key,title){
 const s=JSON.parse(localStorage.getItem('configkit-ship-destroyer-settings')||'{}');s[key]=!s[key];localStorage.setItem('configkit-ship-destroyer-settings',JSON.stringify(s));
 if(key==='large_text')document.documentElement.style.fontSize=s[key]?'19px':'';
 if(key==='high_contrast')document.body.style.filter=s[key]?'contrast(1.25)':'';
 if(key==='reduced_motion')document.documentElement.style.scrollBehavior=s[key]?'auto':'smooth';
 if(key==='chat_mute')chatMuted=s[key];
 say('gameStatus',title+(s[key]?' enabled.':' disabled.'));
}
let canvas,ctx,boat={x:100,y:170},debris=[],score=0,combo=0,gamePaused=false;
const debrisIcons=['🧴','📦','🥫','🧃','🧻','🫙'];
function spawnDebris(){debris=Array.from({length:12},(_,i)=>({x:120+(i%4)*150+Math.random()*50,y:55+Math.floor(i/4)*95+Math.random()*30,icon:debrisIcons[i%debrisIcons.length],active:true}))}
function initGame(){
 canvas=$('harborCanvas');if(!canvas)return;ctx=canvas.getContext('2d');spawnDebris();drawGame();
 const move=(dx,dy)=>{if(gamePaused)return;boat.x=Math.max(35,Math.min(685,boat.x+dx));boat.y=Math.max(35,Math.min(305,boat.y+dy));drawGame()};
 document.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>{const d=b.dataset.move;move(d==='left'?-22:d==='right'?22:0,d==='up'?-22:d==='down'?22:0)}));
 document.addEventListener('keydown',e=>{const map={ArrowLeft:[-18,0],a:[-18,0],ArrowRight:[18,0],d:[18,0],ArrowUp:[0,-18],w:[0,-18],ArrowDown:[0,18],s:[0,18]};if(map[e.key]){e.preventDefault();move(...map[e.key])}if(e.key===' '||e.key==='Enter'){e.preventDefault();collectNearby()}});
 $('collectBtn')?.addEventListener('click',collectNearby);$('restartBtn')?.addEventListener('click',resetGame);$('pauseBtn')?.addEventListener('click',()=>{gamePaused=!gamePaused;say('gameStatus',gamePaused?'Paused.':'Back to harbour cleanup!');drawGame()});
}
function drawGame(){
 if(!ctx)return;ctx.clearRect(0,0,720,340);ctx.fillStyle='#8bd5ef';ctx.fillRect(0,0,720,340);
 ctx.strokeStyle='#b9ebf8';ctx.lineWidth=2;for(let y=28;y<340;y+=42){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(720,y+8);ctx.stroke()}
 ctx.fillStyle='#e8d9ad';ctx.fillRect(0,0,720,24);ctx.fillStyle='#fff';ctx.font='14px system-ui';ctx.fillText('HARBOR CLEANUP ZONE',12,17);
 debris.forEach(d=>{if(!d.active)return;ctx.font='25px system-ui';ctx.fillText(d.icon,d.x-12,d.y+9);ctx.beginPath();ctx.arc(d.x,d.y,20,0,Math.PI*2);ctx.strokeStyle='#ffffff99';ctx.stroke()});
 ctx.font='36px system-ui';ctx.fillText('🚤',boat.x-19,boat.y+13);ctx.fillStyle='#143c57';ctx.font='bold 15px system-ui';ctx.fillText('Score: '+score,560,20);if(gamePaused){ctx.fillStyle='#143c57';ctx.font='bold 28px system-ui';ctx.fillText('PAUSED',305,180)}
 say('scoreValue',String(score));say('comboValue',String(combo));say('debrisValue',String(debris.filter(d=>d.active).length));
}
function collectNearby(){
 if(gamePaused)return;const target=debris.find(d=>d.active&&Math.hypot(d.x-boat.x,d.y-boat.y)<62);
 if(!target){say('gameStatus','Move the boat closer to a floating item, then collect it.');return}
 target.active=false;score+=10;combo++;if(combo%4===0)score+=10;
 if(debris.every(d=>!d.active))spawnDebris();drawGame();say('gameStatus','Collected and sorted! +10 points. Keep the harbor tidy!');
}
function resetGame(){score=0;combo=0;boat={x:100,y:170};gamePaused=false;spawnDebris();drawGame()}
async function saveCloudProgress(){
 if(!user){say('gameStatus','Sign in to save progress to your account.');return}
 try{const {error}=await sb.from('configkit_ship_destroyer_levels').insert({owner_id:user.id,title:'Saved Harbor Progress',description:'Private progress checkpoint',level_data:{format:'ship-cleanup-v1',score,boat},is_public:false});if(error)throw error;say('gameStatus','Progress checkpoint saved to your account!')}
 catch(e){say('gameStatus','Cloud save unavailable: '+e.message)}
}
async function loadCloudProgress(){
 if(!user){say('gameStatus','Sign in to load account progress.');return}
 try{const {data,error}=await sb.from('configkit_ship_destroyer_levels').select('level_data').eq('owner_id',user.id).eq('is_public',false).order('updated_at',{ascending:false}).limit(20);if(error)throw error;const row=(data||[]).find(x=>x.level_data?.format==='ship-cleanup-v1');if(row){score=Number(row.level_data.score)||0;drawGame();say('gameStatus','Saved score loaded: '+score)}else say('gameStatus','No saved progress checkpoint yet.')}
 catch(e){say('gameStatus','Cloud load unavailable: '+e.message)}
}
let editorTiles=new Set();
function initEditor(){
 const board=$('editorBoard');if(!board)return;
 for(let i=0;i<120;i++){const b=document.createElement('button');b.type='button';b.className='tile';b.textContent='＋';b.dataset.tile=String(i);b.addEventListener('click',()=>{const n=Number(b.dataset.tile);if(editorTiles.has(n)){editorTiles.delete(n);b.classList.remove('marked');b.textContent='＋'}else{editorTiles.add(n);b.classList.add('marked');b.textContent='♻️'}syncEditorStatus()});board.appendChild(b)}
 $('scrollLeft')?.addEventListener('click',()=> $('boardViewport').scrollBy({left:-340,behavior:'smooth'}));
 $('scrollRight')?.addEventListener('click',()=> $('boardViewport').scrollBy({left:340,behavior:'smooth'}));
 $('saveLevel')?.addEventListener('click',()=>saveLevel(false));$('publishLevel')?.addEventListener('click',()=>saveLevel(true));
 $('exportLevel')?.addEventListener('click',exportLevel);$('importLevel')?.addEventListener('change',importLevel);
 $('clearLevel')?.addEventListener('click',()=>{editorTiles.clear();board.querySelectorAll('.tile').forEach(b=>{b.classList.remove('marked');b.textContent='＋'});syncEditorStatus()});
 const saved=JSON.parse(localStorage.getItem('configkit-ship-destroyer-editor')||'null');if(saved?.tiles){saved.tiles.forEach(n=>{editorTiles.add(n);const b=board.querySelector('[data-tile="'+n+'"]');if(b){b.classList.add('marked');b.textContent='♻️'}});if(saved.title)$('levelTitle').value=saved.title}
 syncEditorStatus();
}
function editorData(){return{format:'ship-destroyer-level-v1',tiles:[...editorTiles].sort((a,b)=>a-b),width:20,height:6}}
function syncEditorStatus(){const d=editorData();localStorage.setItem('configkit-ship-destroyer-editor',JSON.stringify({...d,title:$('levelTitle')?.value||'My Harbor'}));say('editorStatus',d.tiles.length+' cleanup markers placed.')}
async function saveLevel(publish){
 const title=$('levelTitle')?.value.trim()||'My Harbor';const desc=$('levelDescription')?.value.trim()||'A community harbor cleanup layout.';
 const data=editorData();localStorage.setItem('configkit-ship-destroyer-editor',JSON.stringify({...data,title}));
 if(!user){say('editorStatus','Saved locally on this device. Sign in to save or publish to the public gallery.');return}
 try{const {data:row,error}=await sb.from('configkit_ship_destroyer_levels').insert({owner_id:user.id,title,description:desc,level_data:data,is_public:publish}).select('id').single();if(error)throw error;say('editorStatus',(publish?'Published':'Saved privately')+'! Level ID: '+row.id)}
 catch(e){say('editorStatus','Save failed: '+e.message)}
}
function exportLevel(){const data={...editorData(),title:$('levelTitle')?.value||'My Harbor',description:$('levelDescription')?.value||''};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ship-destroyer-level.json';a.click();URL.revokeObjectURL(a.href);say('editorStatus','Level JSON exported.')}
function importLevel(e){const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(reader.result);if(data.format!=='ship-destroyer-level-v1'||!Array.isArray(data.tiles))throw new Error('Not a Ship Destroyer level file.');editorTiles=new Set(data.tiles.filter(n=>Number.isInteger(n)&&n>=0&&n<120));$('levelTitle').value=data.title||'Imported Harbor';$('editorBoard').querySelectorAll('.tile').forEach(b=>{const on=editorTiles.has(Number(b.dataset.tile));b.classList.toggle('marked',on);b.textContent=on?'♻️':'＋'});syncEditorStatus();}catch(err){say('editorStatus','Import failed: '+err.message)}};reader.readAsText(file)}
async function initMultiplayer(){
 const status=$('roomStatus');if(!user){say('roomStatus','Sign in to create or join multiplayer rooms and use chat mode.');return}
 const mode=new URLSearchParams(location.search).get('mode');
 $('createRoom')?.addEventListener('click',createRoom);$('joinRoom')?.addEventListener('click',joinRoom);$('sendChat')?.addEventListener('click',sendChat);$('leaveRoom')?.addEventListener('click',leaveRoom);$('readyRoom')?.addEventListener('click',toggleReady);
 $('chatInput')?.addEventListener('keydown',e=>{if(e.key==='Enter')sendChat()});
 if(mode==='create')$('roomName').focus();if(mode==='join')$('roomCodeInput').focus();if(mode==='chat')$('chatInput').focus();
}
function makeCode(){return String(Math.floor(100000+Math.random()*900000))}
async function createRoom(){
 try{const name=$('roomName')?.value.trim()||'Harbor Cleanup Room';let row,err;for(let n=0;n<4;n++){const r=await sb.from('configkit_ship_destroyer_rooms').insert({room_code:makeCode(),host_id:user.id,room_name:name,max_players:5}).select('*').single();if(!r.error){row=r.data;break}err=r.error}if(!row)throw err;
 const join=await sb.from('configkit_ship_destroyer_room_members').insert({room_id:row.id,user_id:user.id,display_name:user.user_metadata?.display_name||'Host'});if(join.error)throw join.error;await enterRoom(row);say('roomStatus','Room created. Share this code with up to four other players.')}
 catch(e){say('roomStatus','Could not create room: '+e.message)}
}
async function joinRoom(){
 try{const code=$('roomCodeInput')?.value.trim();if(!/^\d{6}$/.test(code))throw new Error('Enter the six-digit room code.');const r=await sb.from('configkit_ship_destroyer_rooms').select('*').eq('room_code',code).eq('status','active').single();if(r.error)throw r.error;
 const count=await sb.from('configkit_ship_destroyer_room_members').select('user_id',{count:'exact',head:true}).eq('room_id',r.data.id);if(count.error)throw count.error;if((count.count||0)>=r.data.max_players)throw new Error('This room is full.');const name=user.user_metadata?.display_name||'Player';const j=await sb.from('configkit_ship_destroyer_room_members').upsert({room_id:r.data.id,user_id:user.id,display_name:name},{onConflict:'room_id,user_id'});if(j.error)throw j.error;await enterRoom(r.data);say('roomStatus','Joined room '+code+'. Chat mode is ready.')}
 catch(e){say('roomStatus','Could not join room: '+e.message)}
}
async function enterRoom(room){
 currentRoom=room;$('roomPanel').hidden=false;$('roomCode').textContent=room.room_code;$('roomTitle').textContent=room.room_name;
 await loadChat();if(chatTimer)clearInterval(chatTimer);chatTimer=setInterval(loadChat,4000);
}
async function toggleReady(){if(!currentRoom||!user)return;try{const r=await sb.from('configkit_ship_destroyer_room_members').update({is_ready:true}).eq('room_id',currentRoom.id).eq('user_id',user.id);if(r.error)throw r.error;say('roomStatus','You are marked ready!')}catch(e){say('roomStatus','Could not update ready status: '+e.message)}}
async function leaveRoom(){if(!currentRoom||!user)return;try{const r=await sb.from('configkit_ship_destroyer_room_members').delete().eq('room_id',currentRoom.id).eq('user_id',user.id);if(r.error)throw r.error;if(currentRoom.host_id===user.id){const c=await sb.from('configkit_ship_destroyer_rooms').update({status:'closed'}).eq('id',currentRoom.id);if(c.error)throw c.error}if(chatTimer)clearInterval(chatTimer);currentRoom=null;$('roomPanel').hidden=true;say('roomStatus','You left the room.')}catch(e){say('roomStatus','Could not leave room: '+e.message)}}
async function loadChat(){
 if(!currentRoom||!sb)return;try{const r=await sb.from('configkit_ship_destroyer_room_messages').select('id,user_id,body,created_at').eq('room_id',currentRoom.id).order('created_at',{ascending:true}).limit(80);if(r.error)throw r.error;
 const log=$('chatLog');if(!log)return;log.innerHTML='';(r.data||[]).forEach(m=>{if(chatMuted)return;const line=document.createElement('div');line.className='chat-line';line.textContent=(m.user_id===user.id?'You':'Player')+': '+m.body;log.appendChild(line)});log.scrollTop=log.scrollHeight}
 catch(e){say('roomStatus','Chat refresh failed: '+e.message)}
}
async function sendChat(){
 if(!currentRoom||!user)return;const input=$('chatInput'),body=input.value.trim();if(!body)return;if(body.length>500){say('roomStatus','Chat messages must be 500 characters or fewer.');return}
 try{const r=await sb.from('configkit_ship_destroyer_room_messages').insert({room_id:currentRoom.id,user_id:user.id,body});if(r.error)throw r.error;input.value='';await loadChat()}
 catch(e){say('roomStatus','Message not sent: '+e.message)}
}
async function initPublic(){
 const input=$('publicSearch');$('searchPublic')?.addEventListener('click',searchPublic);input?.addEventListener('keydown',e=>{if(e.key==='Enter')searchPublic()});await searchPublic();
}
async function searchPublic(){
 const root=$('publicGallery');if(!root)return;root.innerHTML='';say('publicStatus','Searching public harbor layouts…');
 if(!sb){say('publicStatus','Database is not connected.');return}
 try{let q=sb.from('configkit_ship_destroyer_levels').select('id,title,description,level_data,created_at').eq('is_public',true).order('created_at',{ascending:false}).limit(80);const term=$('publicSearch')?.value.trim();if(term)q=q.ilike('title','%'+term.replace(/[%_]/g,'')+'%');const r=await q;if(r.error)throw r.error;
 if(!r.data?.length){say('publicStatus','No public layouts found. Try another search or publish one from the Editor.');return}
 r.data.forEach(level=>{const card=document.createElement('article');card.className='card';const title=document.createElement('h3');title.textContent=level.title;const desc=document.createElement('p');desc.textContent=level.description||'Community harbor cleanup layout.';const meta=document.createElement('p');meta.className='muted';meta.textContent=(level.level_data?.tiles?.length||0)+' cleanup markers · '+new Date(level.created_at).toLocaleDateString();card.append(title,desc,meta);root.appendChild(card)});say('publicStatus',r.data.length+' public layout(s) found.')}
 catch(e){say('publicStatus','Gallery unavailable: '+e.message)}
}
document.addEventListener('DOMContentLoaded',connect);
})();