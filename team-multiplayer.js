(()=>{
'use strict';
const URL='https://gwhqnqzzlgslwgijkkpt.supabase.co';
const KEY='sb_publishable_qf35m_HhuP-QC_lFVlfmWg_VLPoUY7w';
const $=id=>document.getElementById(id);
const emoji=['😀','😃','😄','😁','😆','😅','😂','🙂','🙃','😉','😊','😍','🥰','😘','😎','🤩','🥳','😇','🤗','🤔','🤓','😴','😭','😮','😅','🙌','👏','👍','👎','👌','✌️','🤝','🙏','💪','🫶','❤️','🧡','💛','💚','💙','💜','🖤','🤍','💖','💯','✨','⭐','🌟','🔥','🎉','🎊','🎈','🎁','🏆','🥇','🎮','🕹️','🎯','🎨','🎵','🎧','🚀','🌈','☀️','🌙','⚡','☁️','🌸','🌻','🌷','🍀','🌳','🌊','🐶','🐱','🐼','🦊','🐸','🐵','🦄','🐝','🦋','🐢','🐬','🐳','🦖','🍎','🍉','🍓','🍕','🍔','🍟','🍩','🍪','🍰','🧁','🍦','☕','🧋','⚽','🏀','🏈','🎾','🏓','🎳','🚗','🚲','✈️','🚂','🏠','🏰','🧩','📚','💡','🔔','🔑','💎','🛠️','🧭','🕰️','🚤','♻️'];
let sb=null,user=null,team=null,games=[],features=[],members=[],timer=null,autoSpeak=false,teamChannel=null;
const say=(msg)=>{$('feedback').textContent=msg};
const displayName=()=>($('playerName')?.value||user?.user_metadata?.display_name||user?.user_metadata?.full_name||'Player').trim().slice(0,40)||'Player';
const gameFor=slug=>games.find(g=>g.game_slug===slug);
function playUrl(game){return game.game_url+(game.game_url.includes('?')?'&':'?')+'team='+encodeURIComponent(team?.id||'');}
async function init(){
 if(!window.supabase?.createClient){$('accountNotice').textContent='Supabase did not load. Refresh this page to try again.';return}
 sb=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const {data,error}=await sb.auth.getUser();user=data?.user||null;
 if(error)console.warn(error);
 if(!user){$('accountNotice').textContent='You are in guest mode. Sign in to unlock Team Multiplayer.';$('signInGate').hidden=false;return}
 if($('playerName')&&!$('playerName').value)$('playerName').value=user.user_metadata?.display_name||user.user_metadata?.full_name||'Player';
 $('accountNotice').textContent='Signed in — Team Multiplayer is unlocked.';$('app').hidden=false;
 $('createTeam').addEventListener('click',createTeam);$('joinTeam').addEventListener('click',joinTeam);$('leaveTeam').addEventListener('click',leaveTeam);$('refreshTeam').addEventListener('click',()=>team&&loadTeam(team.id));$('copyCode').addEventListener('click',copyCode);$('sendMessage').addEventListener('click',sendMessage);$('chatInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage()}});$('chatInput').addEventListener('input',updateChatCount);
 $('gameSearch').addEventListener('input',renderGames);$('speakMessage').addEventListener('click',dictate);$('listenChat').addEventListener('click',listenLatest);$('speakerToggle').addEventListener('click',toggleSpeaker);$('stopSpeech').addEventListener('click',()=>window.speechSynthesis?.cancel());
 $('emojiTray').innerHTML='';emoji.forEach(char=>{const b=document.createElement('button');b.type='button';b.textContent=char;b.title='Insert '+char;b.addEventListener('click',()=>insertEmoji(char));$('emojiTray').appendChild(b)});
 await Promise.all([loadGames(),loadFeatures()]);
 const requestedTeam=new URLSearchParams(location.search).get('team');if(requestedTeam&&/^[0-9a-f-]{36}$/i.test(requestedTeam)){say('Reconnecting to your Avatar World team…');await loadTeam(requestedTeam);}
}
async function loadGames(){
 const {data,error}=await sb.from('configkit_team_play_games').select('game_slug,title,icon,game_url,description').eq('is_active',true).order('title');
 if(error){say('Games could not load: '+error.message);return}games=data||[];
 const sel=$('createGame');sel.innerHTML='';games.forEach(g=>{const o=document.createElement('option');o.value=g.game_slug;o.textContent=g.icon+' '+g.title;sel.appendChild(o)});
 const requestedGame=new URLSearchParams(location.search).get('game');if(requestedGame&&games.some(g=>g.game_slug===requestedGame))sel.value=requestedGame;if(requestedGame==='avatar-world'&&!$('teamName').value)$('teamName').value='Avatar World Crew';
 renderGames();
}
function renderGames(){
 const q=$('gameSearch').value.trim().toLowerCase(),grid=$('gameGrid');grid.innerHTML='';
 const rows=games.filter(g=>(g.title+' '+g.description).toLowerCase().includes(q));
 if(!rows.length){grid.innerHTML='<div class="empty">No games match that search.</div>';return}
 rows.forEach(g=>{const card=document.createElement('article');card.className='game-card';const icon=document.createElement('div');icon.className='icon';icon.textContent=g.icon;const h=document.createElement('h3');h.textContent=g.title;const p=document.createElement('p');p.textContent=g.description;const a=document.createElement('a');a.className='button-link';a.href=g.game_url+(team?'?team='+encodeURIComponent(team.id):'');a.textContent='▶ Play';card.append(icon,h,p,a);grid.appendChild(card)});
}
async function loadFeatures(){
 const {data,error}=await sb.from('configkit_team_play_features').select('feature_key,title,description,is_active').eq('is_active',true).eq('access_tier','account').order('id');
 if(error){$('featureCount').textContent='Unavailable';return}
 features=data||[];$('featureCount').textContent=features.length+' / 50 active';
 const grid=$('featureGrid');grid.innerHTML='';
 features.forEach(f=>{const card=document.createElement('article');card.className='feature-card';const strong=document.createElement('strong');strong.textContent=f.title;const p=document.createElement('p');p.textContent=f.description;const small=document.createElement('small');small.textContent='ACTIVE · ACCOUNT';const b=document.createElement('button');b.className='secondary';b.textContent='Open feature';b.addEventListener('click',()=>activateFeature(f.feature_key));card.append(strong,p,small,b);grid.appendChild(card)});
}
function activateFeature(key){
 const direct={team_leave:leaveTeam,team_code_copy:copyCode,voice_dictation:dictate,voice_listen:listenLatest,voice_speaker:toggleSpeaker,voice_stop:()=>window.speechSynthesis?.cancel(),chat_clear_input:()=>{$('chatInput').value='';updateChatCount()},chat_send:sendMessage};
 if(direct[key]){direct[key]();return}
 const map={team_create:'teamName',team_join:'inviteCode',team_roster:'roster',chat_history:'chatLog',chat_emoji:'emojiTray',game_catalogue:'gameGrid',game_search:'gameSearch',game_play:'gameGrid',member_count:'memberCount',room_refresh:'refreshTeam',team_status:'teamPanel',team_capacity:'memberCount',team_owner:'teamMeta',room_expiry:'teamMeta',room_privacy:'teamPanel',voice_support:'voiceStatus',voice_status:'voiceStatus',member_profile:'roster',member_presence:'roster'};
 const target=$(map[key]);if(target){target.scrollIntoView({behavior:'smooth',block:'center'});if(['teamName','inviteCode','chatInput','gameSearch'].includes(target.id))target.focus()}else say('✨ '+key.replaceAll('_',' ')+' is ready in your Team Multiplayer workspace.');
}
async function createTeam(){
 const name=$('teamName').value.trim(),slug=$('createGame').value;
 if(!name){say('Please enter a team name first.');$('teamName').focus();return}
 $('createTeam').disabled=true;say('Creating your team and generating a six-digit code…');
 try{const {data,error}=await sb.rpc('configkit_team_play_create',{p_team_name:name,p_game_slug:slug,p_display_name:displayName()});if(error)throw error;if(!data?.ok){say(data?.message||'We could not create the team. Please try again.');return}say('🎉 Team created! Your six-digit code is '+data.invite_code+'.');await loadTeam(data.team_id)}
 catch(e){say('Could not create team: '+e.message)}finally{$('createTeam').disabled=false}
}
async function joinTeam(){
 const code=$('inviteCode').value.trim();
 if(!/^\d{6}$/.test(code)){say('Please enter exactly six digits for the team code.');$('inviteCode').focus();return}
 $('joinTeam').disabled=true;say('Checking that team code…');
 try{const {data,error}=await sb.rpc('configkit_team_play_join',{p_invite_code:code,p_display_name:displayName()});if(error)throw error;if(!data?.ok){say(data?.message||'We could not join that team. Check the code and try again.');return}say(data.already_member?'You are already on this team.':'Welcome to '+data.team_name+'! You joined successfully.');await loadTeam(data.team_id)}
 catch(e){say('Could not join team: '+e.message)}finally{$('joinTeam').disabled=false}
}
async function loadTeam(id){
 const [tr,mr]=await Promise.all([sb.from('configkit_team_play_teams').select('id,team_name,invite_code,owner_id,game_slug,created_at,expires_at').eq('id',id).single(),sb.from('configkit_team_play_members').select('user_id,display_name,is_ready,joined_at').eq('team_id',id).order('joined_at')]);
 if(tr.error){say('Team details could not load: '+tr.error.message);return}if(mr.error){say('Team roster could not load: '+mr.error.message);return}
 team=tr.data;members=mr.data||[];$('teamPanel').hidden=false;$('teamTitle').textContent=team.team_name;$('teamCode').textContent=team.invite_code;$('teamMeta').textContent='Playing '+(gameFor(team.game_slug)?.title||team.game_slug)+' · Team owner: '+(team.owner_id===user.id?'You':'Team member');
 $('memberCount').textContent=(mr.data||[]).length+' / 5 players';const roster=$('roster');roster.innerHTML='';
 (mr.data||[]).forEach(m=>{const tag=document.createElement('span');tag.className='member';tag.textContent=(m.display_name||'Player')+(m.user_id===team.owner_id?' · Owner':'')+(m.is_ready?' · Ready':'');roster.appendChild(tag)});
 const g=gameFor(team.game_slug);$('selectedGameTitle').textContent=(g?.icon||'🎮')+' '+(g?.title||'Selected game');$('selectedGameDescription').textContent=g?.description||'Open the selected ConfigKit game.';$('playSelected').href=playUrl(g||{game_url:'#'});$('playSelected').textContent='▶ Play '+(g?.title||'together');
 await loadMessages();if(teamChannel)await sb.removeChannel(teamChannel);teamChannel=sb.channel('team-play:'+id).on('postgres_changes',{event:'*',schema:'public',table:'configkit_team_play_messages',filter:'team_id=eq.'+id},()=>loadMessages()).on('postgres_changes',{event:'*',schema:'public',table:'configkit_team_play_members',filter:'team_id=eq.'+id},()=>refreshRoster(id).then(()=>loadMessages())).subscribe();if(timer)clearInterval(timer);timer=setInterval(()=>{if(team?.id===id){loadMessages();refreshRoster(id)}},15000);renderGames();
}
async function refreshRoster(id){const {data,error}=await sb.from('configkit_team_play_members').select('user_id,display_name,is_ready,joined_at').eq('team_id',id).order('joined_at');if(error)return;members=data||[];$('memberCount').textContent=members.length+' / 5 players';const roster=$('roster');roster.innerHTML='';members.forEach(m=>{const tag=document.createElement('span');tag.className='member';tag.textContent=(m.display_name||'Player')+(m.user_id===team?.owner_id?' · Owner':'')+(m.is_ready?' · Ready':'');roster.appendChild(tag)})}
async function loadMessages(){
 if(!team)return;const {data,error}=await sb.from('configkit_team_play_messages').select('id,user_id,body,created_at').eq('team_id',team.id).order('created_at',{ascending:true}).limit(100);
 if(error){$('voiceStatus').textContent='Chat refresh failed: '+error.message;return}
 const log=$('chatLog'),wasBottom=log.scrollHeight-log.scrollTop-log.clientHeight<50;log.innerHTML='';
 (data||[]).forEach(m=>{const item=document.createElement('div');item.className='message';const name=document.createElement('strong');name.textContent=members.find(member=>member.user_id===m.user_id)?.display_name||(m.user_id===user.id?'You':'Player');const body=document.createElement('div');body.textContent=m.body;const time=document.createElement('time');time.textContent=new Date(m.created_at).toLocaleTimeString();item.append(name,body,time);log.appendChild(item)});
 if(wasBottom)log.scrollTop=log.scrollHeight;
 const newest=data?.[data.length-1];if(autoSpeak&&newest&&newest.id!==loadMessages.lastSpoken){loadMessages.lastSpoken=newest.id;if(newest.user_id!==user.id)speak(newest.body)}
}
function updateChatCount(){const count=Array.from($('chatInput').value).length;$('chatCount').textContent=count+' / 5,000 characters including emoji';$('chatCount').style.color=count>5000?'#b91c1c':''}
async function sendMessage(){
 if(!team){say('Create or join a team before chatting.');return}const body=$('chatInput').value.trim();if(!body)return;if(Array.from(body).length>5000){say('Messages can be up to 5,000 characters, including emoji.');return}
 const {error}=await sb.from('configkit_team_play_messages').insert({team_id:team.id,user_id:user.id,body});if(error){say('Message not sent: '+error.message);return}$('chatInput').value='';await loadMessages();
}
function insertEmoji(char){const el=$('chatInput'),start=el.selectionStart,end=el.selectionEnd;el.value=el.value.slice(0,start)+char+el.value.slice(end);el.focus();el.selectionStart=el.selectionEnd=start+char.length}
async function copyCode(){if(!team)return;try{await navigator.clipboard.writeText(team.invite_code);say('Team code copied!')}catch(_){say('Your team code is '+team.invite_code+'. You can select and copy it.')}}
async function leaveTeam(){if(!team)return;const id=team.id;const {error}=await sb.from('configkit_team_play_members').delete().eq('team_id',id).eq('user_id',user.id);if(error){say('Could not leave team: '+error.message);return}if(timer)clearInterval(timer);timer=null;if(teamChannel){await sb.removeChannel(teamChannel);teamChannel=null}team=null;members=[];$('teamPanel').hidden=true;renderGames();say('You left the team. You can create or join another one anytime.')}
function dictate(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){$('voiceStatus').textContent='Speech recognition is not supported in this browser. You can type your message instead.';return}
 const rec=new SR();rec.lang=navigator.language||'en-AU';rec.interimResults=false;rec.maxAlternatives=1;$('voiceStatus').textContent='Listening… speak your message.';rec.onresult=e=>{$('chatInput').value+=($('chatInput').value?' ':'')+e.results[0][0].transcript;$('voiceStatus').textContent='Speech added to your message. Press Send when ready.'};rec.onerror=e=>$('voiceStatus').textContent='Microphone unavailable: '+e.error;rec.onend=()=>{};rec.start();
}
function speak(text){if(!window.speechSynthesis){$('voiceStatus').textContent='Read-aloud is not supported in this browser.';return}window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=navigator.language||'en-AU';window.speechSynthesis.speak(u)}
function listenLatest(){const msgs=$('chatLog').querySelectorAll('.message');if(!msgs.length){$('voiceStatus').textContent='There are no messages to listen to yet.';return}speak(msgs[msgs.length-1].children[1].textContent)}
function toggleSpeaker(){autoSpeak=!autoSpeak;$('speakerToggle').setAttribute('aria-pressed',String(autoSpeak));$('speakerToggle').textContent=autoSpeak?'🔈 Speaker on':'🔈 Speaker off';$('voiceStatus').textContent=autoSpeak?'New messages from teammates will be read aloud.':'Automatic read-aloud is off.'}
init().catch(e=>{$('accountNotice').textContent='Could not start Team Multiplayer: '+e.message;console.error(e)});
})();