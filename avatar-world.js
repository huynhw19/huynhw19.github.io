(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const page = document.body.dataset.avatarPage || 'world';
  const KEY = 'configkit-avatar-world-v1';
  const state = { sb:null, user:null, places:[], features:[], characters:[], items:[], worlds:[], currentPlace:null, currentWorldId:null, currentWorldTitle:'My Creative Place', currentWorldDescription:'A place made in ConfigKit Avatar World.', visited:[], favourites:[], sort:'id', category:'all', region:'all', movement:{x:480,y:240,colour:'#8b72e8',place_id:null}, remotePlayers:{}, movementChannel:null, movementTeamId:null, playerName:'Player', movementKeys:{}, movementFrame:0, lastMoveAt:0 };
  const say = (id,msg,type='') => { const el=$(id); if(el){el.textContent=msg;el.className='notice '+type;} };
  const readLocal = (key,fallback) => { try{return JSON.parse(localStorage.getItem(KEY+':'+key)) ?? fallback;}catch(_){return fallback;} };
  const writeLocal = (key,value) => { try{localStorage.setItem(KEY+':'+key,JSON.stringify(value));return true;}catch(_){return false;} };
  const safe = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16);});
  const setAuthStatus = () => { const el=$('accountStatus'); if(el) el.textContent=state.user ? 'Signed in — cloud characters and creations are available.' : 'Guest mode — explore and keep local drafts on this device. Sign in to save to your account and publish.'; };
  async function connect(){
    try{
      if(!window.CONFIGKIT_AUTH?.getClient) throw new Error('ConfigKit account service unavailable');
      state.sb=window.CONFIGKIT_AUTH.getClient();
      const {data}=await state.sb.auth.getSession(); state.user=data?.session?.user||null;
      state.sb.auth.onAuthStateChange((_event,session)=>{state.user=session?.user||null;setAuthStatus();if(state.user&&page!=='public')loadAccountData();});
    }catch(e){console.warn('Avatar World account connection:',e.message);}
    setAuthStatus();
  }
  async function loadWorldData(){
    if(!state.sb)return;
    const [p,f]=await Promise.all([
      state.sb.from('configkit_avatar_places').select('id,name,category,region,description,map_x,map_y').order('id').limit(500),
      state.sb.from('configkit_avatar_features').select('id,audience,feature_key,title,description,active,sort_order').eq('active',true).order('audience').order('sort_order').limit(100)
    ]);
    if(!p.error&&p.data)state.places=p.data;
    if(!f.error&&f.data)state.features=f.data;
  }
  async function loadAccountData(){
    if(!state.sb||!state.user)return;
    if(page==='world'){
      const {data,error}=await state.sb.from('configkit_avatar_characters').select('id,name,avatar,created_at,updated_at').eq('user_id',state.user.id).order('created_at').limit(50);
      if(!error){state.characters=data||[];renderCharacters();}
    }
    if(page==='studio'){
      const {data,error}=await state.sb.from('configkit_avatar_worlds').select('id,title,description,items,status,visibility,published_at,updated_at').eq('user_id',state.user.id).order('updated_at',{ascending:false}).limit(50);
      if(!error){state.worlds=data||[];renderWorldList();}
    }
  }
  function renderPlaces(){
    const root=$('placeGrid'); if(!root)return;
    let rows=[...state.places];
    const q=($('placeSearch')?.value||'').trim().toLowerCase();
    if(q)rows=rows.filter(p=>(p.name+' '+p.category+' '+p.region+' '+p.description).toLowerCase().includes(q));
    if(state.category!=='all')rows=rows.filter(p=>p.category===state.category);
    if(state.region!=='all')rows=rows.filter(p=>p.region===state.region);
    if(state.sort==='name')rows.sort((a,b)=>a.name.localeCompare(b.name));
    if(state.sort==='region')rows.sort((a,b)=>a.region.localeCompare(b.region)||a.name.localeCompare(b.name));
    if(state.sort==='random')rows.sort(()=>Math.random()-.5);
    root.replaceChildren();
    rows.forEach(p=>{
      const b=document.createElement('button');b.type='button';b.className='place-card';b.dataset.placeId=p.id;
      b.innerHTML='<span class="place-number">PLACE '+String(p.id).padStart(3,'0')+'</span><strong>'+safe(p.name)+'</strong><span>'+safe(p.category)+' · '+safe(p.region)+'</span><small>'+safe(p.description)+'</small><b>Open place →</b>';
      b.addEventListener('click',()=>visitPlace(p.id));root.append(b);
    });
    if($('placeCount'))$('placeCount').textContent=rows.length+' of '+state.places.length+' places';
  }
  function renderFilters(){
    const cat=$('categoryFilter'),reg=$('regionFilter');if(!cat||!reg)return;
    const categories=[...new Set(state.places.map(p=>p.category))].sort(),regions=[...new Set(state.places.map(p=>p.region))].sort();
    cat.innerHTML='<option value="all">All categories</option>'+categories.map(x=>'<option>'+safe(x)+'</option>').join('');
    reg.innerHTML='<option value="all">All regions</option>'+regions.map(x=>'<option>'+safe(x)+'</option>').join('');
  }
  function visitPlace(id){
    const p=state.places.find(x=>Number(x.id)===Number(id));if(!p)return;
    state.currentPlace=p;if(state.movement){state.movement.place_id=p.id;broadcastAvatarPosition();}state.visited=[p.id,...state.visited.filter(x=>x!==p.id)].slice(0,20);writeLocal('visited',state.visited);
    const panel=$('placeDetails');if(panel){panel.hidden=false;$('placeTitle').textContent=p.name;$('placeDescription').textContent=p.description;$('placeMeta').textContent=p.category+' · '+p.region+' · Place '+p.id;panel.scrollIntoView({behavior:'smooth',block:'nearest'});}
    if($('visitCount'))$('visitCount').textContent=String(Number($('visitCount').textContent||0)+1);
  }
  function renderFeatures(){
    const guest=$('guestFeatures'),account=$('accountFeatures');if(!guest||!account)return;
    const draw=(root,audience)=>{root.replaceChildren();state.features.filter(f=>f.audience===audience&&f.active).forEach(f=>{
      const b=document.createElement('button');b.className='feature';b.type='button';b.dataset.featureKey=f.feature_key;b.innerHTML='<strong>'+safe(f.title)+'</strong><small>'+safe(f.description)+'</small>';
      b.addEventListener('click',()=>{if(audience==='account'&&!state.user){say('worldStatus','Sign in to use account features. Guest features are available without an account.');return;}runFeature(f.feature_key);});root.append(b);
    });};
    draw(guest,'guest');draw(account,'account');
    const gc=state.features.filter(f=>f.audience==='guest'&&f.active).length,ac=state.features.filter(f=>f.audience==='account'&&f.active).length;
    if($('featureCounts'))$('featureCounts').textContent=gc+' guest + '+ac+' account features active';
  }
  function runFeature(key){
    const actions={
      'world-map':()=> $('mapSection')?.scrollIntoView({behavior:'smooth'}),
      'place-directory':()=> $('directorySection')?.scrollIntoView({behavior:'smooth'}),
      'place-search':()=> $('placeSearch')?.focus(),
      'category-filter':()=> $('categoryFilter')?.focus(),
      'region-filter':()=> $('regionFilter')?.focus(),
      'place-details':()=>state.currentPlace?visitPlace(state.currentPlace.id):visitPlace(state.places[0]?.id),
      'place-visit':()=>visitPlace(state.currentPlace?.id||state.places[0]?.id),
      'place-back':()=>{$('placeDetails').hidden=true;$('mapSection')?.scrollIntoView({behavior:'smooth'});},
      'map-grid':()=>{$('placeGrid').classList.remove('list-view');},
      'list-view':()=>{$('placeGrid').classList.add('list-view');},
      'sort-az':()=>{state.sort='name';renderPlaces();},
      'sort-region':()=>{state.sort='region';renderPlaces();},
      'random-place':()=>visitPlace(state.places[Math.floor(Math.random()*state.places.length)]?.id),
      'place-favourites':()=>{const p=state.currentPlace||state.places[0];if(!p)return;state.favourites=readLocal('favourites',[]);state.favourites.includes(p.id)?state.favourites=state.favourites.filter(x=>x!==p.id):state.favourites.push(p.id);writeLocal('favourites',state.favourites);say('worldStatus','Favourite places: '+state.favourites.length);},
      'recent-visits':()=>say('worldStatus','Recent visits: '+state.visited.map(id=>state.places.find(p=>p.id===id)?.name).filter(Boolean).join(', ')),
      'visit-counter':()=>say('worldStatus','You have visited '+state.visited.length+' unique place(s) on this device.'),
      'world-summary':()=>say('worldStatus','Avatar World contains '+state.places.length+' clickable places across '+new Set(state.places.map(p=>p.region)).size+' regions.'),
      'character-preview':()=> $('characterEditor')?.scrollIntoView({behavior:'smooth'}),
      'character-create-local':()=>createCharacter(false),
      'character-customise':()=> $('characterName')?.focus(),
      'character-duplicate':()=>duplicateCharacter(),
      'character-delete':()=>deleteSelectedCharacter(),
      'studio-canvas':()=>location.href='avatar-world-studio.html',
      'item-palette':()=>location.href='avatar-world-studio.html#palette',
      'place-items':()=>location.href='avatar-world-studio.html',
      'move-items':()=>location.href='avatar-world-studio.html#preview',
      'remove-items':()=>location.href='avatar-world-studio.html#preview',
      'draft-autosave':()=>saveLocalCharacters(),
      'public-gallery':()=>location.href='avatar-world-public.html',
      'gallery-search':()=>location.href='avatar-world-public.html#publicSearch',
      'account-sync':()=>loadAccountData(),
      'character-cloud-save':()=>saveSelectedCharacter(),
      'character-cloud-load':()=>loadAccountData(),
      'character-rename':()=>renameSelectedCharacter(),
      'character-update':()=>saveSelectedCharacter(),
      'character-delete-cloud':()=>deleteSelectedCharacter(true),
      'character-limit':()=>say('worldStatus','Character Editor limit: 50 characters per account.'),
      'world-draft-save':()=>location.href='avatar-world-studio.html',
      'world-draft-load':()=>location.href='avatar-world-studio.html#myWorlds',
      'world-draft-update':()=>location.href='avatar-world-studio.html',
      'world-draft-delete':()=>location.href='avatar-world-studio.html#myWorlds',
      'world-publish':()=>location.href='avatar-world-studio.html#publish',
      'world-unpublish':()=>location.href='avatar-world-studio.html#myWorlds',
      'world-public-preview':()=>location.href='avatar-world-public.html',
      'world-item-limit':()=>location.href='avatar-world-studio.html#palette',
      'world-item-counter':()=>location.href='avatar-world-studio.html#preview',
      'world-duplicate':()=>location.href='avatar-world-studio.html#myWorlds',
      'world-rename':()=>{location.href='avatar-world-studio.html#worldTitle';},
      'world-description':()=>{location.href='avatar-world-studio.html#worldDescription';},
      'world-search-own':()=>location.href='avatar-world-studio.html#myWorldSearch',
      'world-status':()=>location.href='avatar-world-studio.html#myWorlds',
      'gallery-manage':()=>location.href='avatar-world-studio.html#myWorlds',
      'gallery-edit-link':()=>location.href='avatar-world-studio.html#myWorlds',
      'gallery-search-account':()=>location.href='avatar-world-public.html',
      'character-export':()=>exportCharacters(),
      'character-import':()=> $('characterImport')?.click(),
      'world-export':()=>exportWorld(),
      'world-import':()=> $('worldImport')?.click(),
      'account-privacy':()=>say('worldStatus','Your drafts are private to your signed-in account until you publish them.'),
      'account-gallery':()=>location.href='avatar-world-public.html'
    };
    const fn=actions[key];if(fn)fn();else say('worldStatus','Feature opened: '+key);
  }
  function characterForm(){return {name:($('characterName')?.value||'New Avatar').trim().slice(0,40)||'New Avatar',avatar:{style:$('characterStyle')?.value||'Explorer',colour:$('characterColour')?.value||'#8b72e8',accessory:$('characterAccessory')?.value||'None',mood:$('characterMood')?.value||'Happy'}};}
  function renderCharacters(){
    const root=$('characterList');if(!root)return;root.replaceChildren();
    state.characters.forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.className='character-card';b.innerHTML='<strong>🧑 '+safe(c.name)+'</strong><small>'+safe(c.avatar?.style||'Explorer')+' · '+safe(c.avatar?.accessory||'None')+'</small>';b.addEventListener('click',()=>{state.selectedCharacter=c.id||String(i);$('characterName').value=c.name;$('characterStyle').value=c.avatar?.style||'Explorer';$('characterColour').value=c.avatar?.colour||'#8b72e8';$('characterAccessory').value=c.avatar?.accessory||'None';$('characterMood').value=c.avatar?.mood||'Happy';say('characterStatus','Selected '+c.name);});root.append(b);});
    if($('characterCount'))$('characterCount').textContent=state.characters.length+' / 50 characters';
  }
  async function createCharacter(cloud=false){
    if(state.characters.length>=50){say('characterStatus','Maximum reached: 50 characters. Delete one before creating another.','error');return;}
    const c=characterForm();c.id=uid();c.created_at=new Date().toISOString();
    if(cloud&&(!state.user||!state.sb)){say('characterStatus','Sign in to save a character to your account.','error');return;}
    if(cloud&&state.user&&state.sb){const {data,error}=await state.sb.from('configkit_avatar_characters').insert({user_id:state.user.id,name:c.name,avatar:c.avatar}).select('id,name,avatar,created_at,updated_at').single();if(error){say('characterStatus','Cloud save failed: '+error.message,'error');return;}state.characters.push({...data,_cloud:true});c.id=data.id;}
    else{state.characters.push(c);saveLocalCharacters();}
    state.selectedCharacter=c.id;renderCharacters();say('characterStatus','Created '+c.name+(cloud?' in your account.':' as a local draft.'));
  }
  function saveLocalCharacters(){writeLocal('characters',state.characters.filter(c=>!c._cloud));say('characterStatus','Character drafts saved on this device.');}
  async function saveSelectedCharacter(){
    const id=state.selectedCharacter;if(!id){say('characterStatus','Select a character first.');return;}
    const form=characterForm(),idx=state.characters.findIndex(c=>(c.id||String(state.characters.indexOf(c)))===id);
    if(idx<0)return;
    if(state.user&&state.sb&&state.characters[idx]._cloud){const {data,error}=await state.sb.from('configkit_avatar_characters').update({name:form.name,avatar:form.avatar,updated_at:new Date().toISOString()}).eq('id',id).select('id,name,avatar,created_at,updated_at').single();if(error){say('characterStatus','Update failed: '+error.message,'error');return;}state.characters[idx]={...data,_cloud:true};}
    else if(state.user&&state.sb&&!state.characters[idx]._cloud){const {data,error}=await state.sb.from('configkit_avatar_characters').insert({user_id:state.user.id,name:form.name,avatar:form.avatar}).select('id,name,avatar,created_at,updated_at').single();if(error){say('characterStatus','Cloud save failed: '+error.message,'error');return;}state.characters[idx]={...data,_cloud:true};}
    else state.characters[idx]={...state.characters[idx],...form};
    saveLocalCharacters();renderCharacters();
  }
  async function deleteSelectedCharacter(forceCloud=false){
    const id=state.selectedCharacter;if(!id){say('characterStatus','Select a character first.');return;}
    const c=state.characters.find((x,i)=>(x.id||String(i))===id);if(!c)return;
    if(c._cloud&&state.user&&state.sb){const {error}=await state.sb.from('configkit_avatar_characters').delete().eq('id',id);if(error){say('characterStatus','Delete failed: '+error.message,'error');return;}}
    state.characters=state.characters.filter(x=>x!==c);saveLocalCharacters();state.selectedCharacter=null;renderCharacters();say('characterStatus','Character deleted.');
  }
  function duplicateCharacter(){const id=state.selectedCharacter,c=state.characters.find((x,i)=>(x.id||String(i))===id);if(!c){say('characterStatus','Select a character to duplicate.');return;}if(state.characters.length>=50){say('characterStatus','Maximum reached: 50 characters.','error');return;}const copy={id:uid(),name:c.name+' Copy',avatar:{...c.avatar},created_at:new Date().toISOString()};state.characters.push(copy);saveLocalCharacters();renderCharacters();}
  async function renameSelectedCharacter(){const id=state.selectedCharacter;if(!id)return say('characterStatus','Select a character first.');await saveSelectedCharacter();}
  async function exportCharacters(){const blob=new Blob([JSON.stringify(state.characters,null,2)],{type:'application/json'});download(blob,'configkit-avatar-characters.json');}
  async function exportWorld(){const blob=new Blob([JSON.stringify({title:state.currentWorldTitle,description:state.currentWorldDescription,items:state.items},null,2)],{type:'application/json'});download(blob,'configkit-avatar-place.json');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
  function bindWorldPage(){
    state.characters=readLocal('characters',[]).slice(0,50);state.visited=readLocal('visited',[]);state.favourites=readLocal('favourites',[]);
    $('placeSearch')?.addEventListener('input',renderPlaces);$('categoryFilter')?.addEventListener('change',e=>{state.category=e.target.value;renderPlaces();});$('regionFilter')?.addEventListener('change',e=>{state.region=e.target.value;renderPlaces();});
    $('sortPlaces')?.addEventListener('change',e=>{state.sort=e.target.value;renderPlaces();});
    $('createCharacter')?.addEventListener('click',()=>createCharacter(false));$('saveCharacter')?.addEventListener('click',()=>saveSelectedCharacter());$('deleteCharacter')?.addEventListener('click',()=>deleteSelectedCharacter(false));$('duplicateCharacter')?.addEventListener('click',duplicateCharacter);
    $('saveCharacterCloud')?.addEventListener('click',()=>createCharacter(true));$('characterImport')?.addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());const list=Array.isArray(data)?data:[data];state.characters=[...state.characters,...list].slice(0,50);saveLocalCharacters();renderCharacters();}catch(_){say('characterStatus','That character file could not be read.','error');}});
    renderCharacters();
  }
  const palette=[['🌳','Tree'],['🌸','Blossom tree'],['🪑','Bench'],['💡','Lamp'],['🛋️','Sofa'],['🪴','Plant'],['🖼️','Painting'],['🛏️','Bed'],['🪟','Window'],['🚪','Door'],['📚','Bookshelf'],['🧸','Toy'],['🎨','Art table'],['🪑','Chair'],['🧱','Wall'],['🪜','Stairs'],['🪞','Mirror'],['🕯️','Light'],['🪴','Flower pot'],['🎀','Decoration']];
  function renderItems(){
    const root=$('itemStrip');if(!root)return;root.replaceChildren();
    state.items.forEach((item,i)=>{const el=document.createElement('div');el.className='placed-item';el.dataset.itemIndex=i;el.style.transform='translateX('+Math.max(-1200,Math.min(2200,Number(item.x)||0))+'px)';el.innerHTML='<span>'+safe(item.icon)+'</span><strong>'+safe(item.name)+'</strong><small>Item '+(i+1)+'</small><div class="item-controls"><button type="button" data-move="-1" aria-label="Move item left">←</button><button type="button" data-move="1" aria-label="Move item right">→</button><button type="button" data-remove="1" aria-label="Remove item">×</button></div>';root.append(el);});
    if($('itemCount'))$('itemCount').textContent=state.items.length+' / 1,000 items';
  }
  function renderWorldList(){
    const root=$('myWorlds');if(!root)return;root.replaceChildren();
    const q=($('myWorldSearch')?.value||'').trim().toLowerCase();state.worlds.filter(w=>(w.title+' '+w.description).toLowerCase().includes(q)).forEach(w=>{const card=document.createElement('article');card.className='card';card.innerHTML='<strong>'+safe(w.title)+'</strong><p>'+safe(w.description)+'</p><small>'+safe(w.status)+' · '+safe(w.visibility)+'</small><div class="controls"><button type="button" data-load-world="'+safe(w.id)+'">Load / edit</button><button type="button" data-duplicate-world="'+safe(w.id)+'" class="secondary">Duplicate</button>'+(w.status==='published'?'<button type="button" data-unpublish-world="'+safe(w.id)+'" class="secondary">Unpublish</button>':'')+'<button type="button" data-delete-world="'+safe(w.id)+'" class="secondary">Delete</button></div>';root.append(card);});
  }
  function bindStudio(){
    state.items=readLocal('items',[]).slice(0,1000);state.currentWorldTitle=readLocal('title','My Creative Place');state.currentWorldDescription=readLocal('description','A place made in ConfigKit Avatar World.');
    if($('worldTitle'))$('worldTitle').value=state.currentWorldTitle;if($('worldDescription'))$('worldDescription').value=state.currentWorldDescription;
    palette.forEach(([icon,name])=>{const b=document.createElement('button');b.type='button';b.className='palette-item';b.innerHTML='<span>'+icon+'</span>'+name;b.addEventListener('click',()=>addItem(icon,name));$('palette')?.append(b);});
    $('worldTitle')?.addEventListener('input',e=>state.currentWorldTitle=e.target.value.slice(0,80));$('worldDescription')?.addEventListener('input',e=>state.currentWorldDescription=e.target.value.slice(0,500));
    $('itemStrip')?.addEventListener('click',e=>{const card=e.target.closest('[data-item-index]');if(!card)return;const i=Number(card.dataset.itemIndex);if(e.target.dataset.remove){state.items.splice(i,1);saveItemsLocal();}else if(e.target.dataset.move){const direction=Number(e.target.dataset.move);state.items[i].x=Math.max(-1200,Math.min(2200,(Number(state.items[i].x)||0)+direction*150));saveItemsLocal();}renderItems();if(e.target.dataset.move){const moved=$('itemStrip')?.querySelector('[data-item-index="'+i+'"]');moved?.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'});}});
    const preview=$('previewViewport');const scrollPreview=direction=>{if(!preview)return;const distance=Math.max(320,Math.floor(preview.clientWidth*.8));preview.scrollBy({left:direction*distance,behavior:'smooth'});};$('scrollLeft')?.addEventListener('click',()=>scrollPreview(-1));$('scrollRight')?.addEventListener('click',()=>scrollPreview(1));preview?.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();scrollPreview(e.key==='ArrowLeft'?-1:1);}});
    $('saveDraft')?.addEventListener('click',saveDraft);$('publishWorld')?.addEventListener('click',publishWorld);$('newWorld')?.addEventListener('click',()=>{state.currentWorldId=null;state.items=[];state.currentWorldTitle='My Creative Place';state.currentWorldDescription='A place made in ConfigKit Avatar World.';$('worldTitle').value=state.currentWorldTitle;$('worldDescription').value=state.currentWorldDescription;saveItemsLocal();renderItems();});
    $('exportWorld')?.addEventListener('click',exportWorld);$('worldImport')?.addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.items)||d.items.length>1000)throw new Error('Item limit exceeded');state.items=d.items;state.currentWorldTitle=String(d.title||'Imported Place').slice(0,80);state.currentWorldDescription=String(d.description||'').slice(0,500);$('worldTitle').value=state.currentWorldTitle;$('worldDescription').value=state.currentWorldDescription;saveItemsLocal();renderItems();say('studioStatus','Place imported.');}catch(err){say('studioStatus',err.message,'error');}});
    $('myWorlds')?.addEventListener('click',async e=>{const load=e.target.closest('[data-load-world]'),del=e.target.closest('[data-delete-world]'),dup=e.target.closest('[data-duplicate-world]'),unpub=e.target.closest('[data-unpublish-world]');if(load){const w=state.worlds.find(x=>x.id===load.dataset.loadWorld);if(w){state.currentWorldId=w.id;state.items=w.items||[];state.currentWorldTitle=w.title;state.currentWorldDescription=w.description;$('worldTitle').value=w.title;$('worldDescription').value=w.description;saveItemsLocal();renderItems();say('studioStatus','Loaded '+w.title+'.');}}if(dup){const w=state.worlds.find(x=>x.id===dup.dataset.duplicateWorld);if(w&&state.sb&&state.user){const {data,error}=await state.sb.from('configkit_avatar_worlds').insert({user_id:state.user.id,title:(w.title+' Copy').slice(0,80),description:w.description,items:w.items,status:'draft',visibility:'private'}).select('id,title,description,items,status,visibility,published_at,updated_at').single();if(error){say('studioStatus','Duplicate failed: '+error.message,'error');return;}state.worlds=[data,...state.worlds];renderWorldList();say('studioStatus','Created a private draft copy.');}}if(unpub){const id=unpub.dataset.unpublishWorld;const {data,error}=await state.sb.from('configkit_avatar_worlds').update({status:'draft',visibility:'private',published_at:null,updated_at:new Date().toISOString()}).eq('id',id).select('id,title,description,items,status,visibility,published_at,updated_at').single();if(error){say('studioStatus','Unpublish failed: '+error.message,'error');return;}state.worlds=state.worlds.map(w=>w.id===id?data:w);renderWorldList();say('studioStatus','Place unpublished and returned to private drafts.');}if(del){const id=del.dataset.deleteWorld;if(state.sb&&state.user){const {error}=await state.sb.from('configkit_avatar_worlds').delete().eq('id',id);if(error){say('studioStatus','Delete failed: '+error.message,'error');return;}state.worlds=state.worlds.filter(x=>x.id!==id);renderWorldList();}}});
    $('myWorldSearch')?.addEventListener('input',renderWorldList);renderItems();if(state.user)loadAccountData();
  }
  function saveItemsLocal(){writeLocal('items',state.items);writeLocal('title',state.currentWorldTitle);writeLocal('description',state.currentWorldDescription);}
  async function saveDraft(){
    if(state.items.length>1000)return say('studioStatus','Maximum is 1,000 items per place.','error');
    saveItemsLocal();
    if(state.user&&state.sb){
      const payload={user_id:state.user.id,title:state.currentWorldTitle||'Untitled Place',description:state.currentWorldDescription,items:state.items,status:'draft',visibility:'private',updated_at:new Date().toISOString()};
      let result;
      if(state.currentWorldId)result=await state.sb.from('configkit_avatar_worlds').update(payload).eq('id',state.currentWorldId).select('id,title,description,items,status,visibility,published_at,updated_at').single();
      else result=await state.sb.from('configkit_avatar_worlds').insert(payload).select('id,title,description,items,status,visibility,published_at,updated_at').single();
      if(result.error)return say('studioStatus','Cloud draft save failed: '+result.error.message,'error');
      state.currentWorldId=result.data.id;state.worlds=[result.data,...state.worlds.filter(x=>x.id!==result.data.id)];renderWorldList();return say('studioStatus','Draft saved to your ConfigKit account.');
    }
    say('studioStatus','Guest draft saved on this device. Sign in to save to your account or publish.');
  }
  async function publishWorld(){
    if(!state.user||!state.sb)return say('studioStatus','Sign in with your ConfigKit account to publish a place. Your guest draft is still saved locally.','error');
    if(state.items.length>1000)return say('studioStatus','Maximum is 1,000 items per place.','error');
    const payload={user_id:state.user.id,title:state.currentWorldTitle||'Untitled Place',description:state.currentWorldDescription,items:state.items,status:'published',visibility:'public',published_at:new Date().toISOString(),updated_at:new Date().toISOString()};
    let result;
    if(state.currentWorldId)result=await state.sb.from('configkit_avatar_worlds').update(payload).eq('id',state.currentWorldId).select('id,title,description,items,status,visibility,published_at,updated_at').single();
    else result=await state.sb.from('configkit_avatar_worlds').insert(payload).select('id,title,description,items,status,visibility,published_at,updated_at').single();
    if(result.error)return say('studioStatus','Publish failed: '+result.error.message,'error');
    state.currentWorldId=result.data.id;state.worlds=[result.data,...state.worlds.filter(x=>x.id!==result.data.id)];renderWorldList();say('studioStatus','Published! Your place is now visible in the public gallery.');
  }
  function addItem(icon,name){
    if(state.items.length>=1000)return say('studioStatus','Maximum reached: 1,000 items per place.','error');
    state.items.push({id:uid(),icon,name,x:state.items.length*110,y:0});saveItemsLocal();renderItems();say('studioStatus',name+' added to your place.');
  }
  async function loadPublic(){
    const root=$('publicGallery');if(!root)return;if(!state.sb)return say('publicStatus','The account service is unavailable. Please refresh and try again.','error');
    say('publicStatus','Loading published places…');
    const {data,error}=await state.sb.from('configkit_avatar_worlds').select('id,title,description,items,published_at').eq('status','published').eq('visibility','public').order('published_at',{ascending:false}).limit(100);
    if(error){say('publicStatus','Could not load the public gallery: '+error.message,'error');return;}
    state.worlds=data||[];renderPublic();
  }
  function renderPublic(){
    const root=$('publicGallery');if(!root)return;root.replaceChildren();
    const q=($('publicSearch')?.value||'').trim().toLowerCase();
    const rows=state.worlds.filter(w=>(w.title+' '+w.description).toLowerCase().includes(q));
    rows.forEach(w=>{const card=document.createElement('article');card.className='card';const items=Array.isArray(w.items)?w.items:[];card.innerHTML='<h2>🌍 '+safe(w.title)+'</h2><p>'+safe(w.description)+'</p><p class="muted">'+items.length+' items · Published '+(w.published_at?new Date(w.published_at).toLocaleDateString():'recently')+'</p><div class="mini-preview">'+items.slice(0,8).map(x=>'<span title="'+safe(x.name)+'">'+safe(x.icon)+'</span>').join('')+'</div>';root.append(card);});
    say('publicStatus',rows.length+' public place(s) found.');
  }

  function cleanPlayerName(value){
    const name=String(value||'').trim().replace(/\s+/g,' ').slice(0,24);
    if(name.length<2||/@|https?:|www\./i.test(name))return '';
    return name;
  }
  function avatarMovementStatus(message,type=''){say('movementStatus',message,type);}
  function drawAvatarWorld(){
    const canvas=$('avatarWorldCanvas');if(!canvas)return;const ctx=canvas.getContext('2d');if(!ctx)return;
    const w=canvas.width,h=canvas.height;
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#dff3e8';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#c6e8d1';for(let x=25;x<w;x+=95)for(let y=25;y<h;y+=90){ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle='#f7e6bd';ctx.fillRect(0,205,w,68);ctx.fillRect(425,0,75,h);
    ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.setLineDash([12,12]);ctx.beginPath();ctx.moveTo(0,239);ctx.lineTo(w,239);ctx.moveTo(462,0);ctx.lineTo(462,h);ctx.stroke();ctx.setLineDash([]);
    const buildings=[['Sakura Town',110,85],['Garden',710,80],['School',120,345],['Cafe',710,345]];
    buildings.forEach(([label,x,y])=>{ctx.fillStyle='#fff';ctx.fillRect(x,y,145,72);ctx.strokeStyle='#9e8bd8';ctx.lineWidth=3;ctx.strokeRect(x,y,145,72);ctx.fillStyle='#5543a4';ctx.font='bold 16px system-ui';ctx.textAlign='center';ctx.fillText(label,x+72,y+43);});
    const drawPlayer=(p,isMe)=>{const x=Math.max(20,Math.min(w-20,Number(p.x)||0)),y=Math.max(35,Math.min(h-20,Number(p.y)||0));ctx.fillStyle=p.colour||'#8b72e8';ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y-4,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#282344';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText(String(p.player_name||'Player').slice(0,24),x,y-23);if(isMe){ctx.strokeStyle='#f2c94c';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,19,0,Math.PI*2);ctx.stroke();}};
    Object.values(state.remotePlayers).forEach(p=>drawPlayer(p,false));drawPlayer({...state.movement,player_name:state.playerName},true);
    ctx.textAlign='left';ctx.fillStyle='#3d365f';ctx.font='12px system-ui';ctx.fillText('Use WASD / arrows or the touch pad to explore',16,h-12);
    renderAvatarRoster();
  }
  function renderAvatarRoster(){
    const root=$('avatarPlayerRoster');if(!root)return;root.replaceChildren();
    const add=(name,me=false)=>{const tag=document.createElement('span');tag.textContent=(me?'You — ':'')+name;root.append(tag);};
    add(state.playerName,true);Object.values(state.remotePlayers).forEach(p=>add(p.player_name||'Player'));
  }
  function syncAvatarPresence(){
    if(!state.movementChannel)return;
    const roster=state.movementChannel.presenceState();const next={};
    Object.entries(roster).forEach(([key,rows])=>(rows||[]).forEach(p=>{if(p.user_id&&p.user_id!==state.user?.id)next[p.user_id]={x:Number(p.x)||480,y:Number(p.y)||240,player_name:cleanPlayerName(p.player_name)||'Player',colour:p.colour||'#e28ab8',place_id:p.place_id||null};}));
    state.remotePlayers=next;drawAvatarWorld();
  }
  async function broadcastAvatarPosition(){
    if(!state.movementChannel||!state.user)return;
    const payload={user_id:state.user.id,player_name:state.playerName,x:Math.round(state.movement.x),y:Math.round(state.movement.y),colour:state.movement.colour,place_id:state.movement.place_id||null};
    try{await state.movementChannel.send({type:'broadcast',event:'player-move',payload});}catch(e){console.warn('Avatar movement broadcast failed:',e);}
  }
  async function connectAvatarMovement(){
    const canvas=$('avatarWorldCanvas');if(!canvas)return;
    const input=$('avatarPlayerName');const meta=state.user?.user_metadata||{};
    state.playerName=cleanPlayerName(meta.display_name||meta.full_name||'Player')||'Player';
    if(input)input.value=state.playerName;
    drawAvatarWorld();
    const params=new URLSearchParams(location.search),teamId=params.get('team');
    if(teamId&&/^[0-9a-f-]{36}$/i.test(teamId)&&state.user&&state.sb){
      const [teamResult,memberResult]=await Promise.all([
        state.sb.from('configkit_team_play_teams').select('id,game_slug,status,expires_at').eq('id',teamId).maybeSingle(),
        state.sb.from('configkit_team_play_members').select('display_name').eq('team_id',teamId).eq('user_id',state.user.id).maybeSingle()
      ]);
      const team=teamResult.data,member=memberResult.data;
      if(!teamResult.error&&team&&member&&team.game_slug==='avatar-world'&&team.status==='active'&&new Date(team.expires_at)>new Date()){
        state.movementTeamId=teamId;state.playerName=cleanPlayerName(member.display_name)||state.playerName;if(input)input.value=state.playerName;
        try{
          const session=(await state.sb.auth.getSession()).data?.session;if(session?.access_token)await state.sb.realtime.setAuth(session.access_token);
          const channel=state.sb.channel('avatar-world-team:'+teamId,{config:{private:true,presence:{key:state.user.id}}});
          state.movementChannel=channel;
          channel.on('presence',{event:'sync'},syncAvatarPresence)
            .on('broadcast',{event:'player-move'},({payload})=>{
              if(!payload||payload.user_id===state.user.id)return;
              const name=cleanPlayerName(payload.player_name);const x=Number(payload.x),y=Number(payload.y);
              if(!name||!Number.isFinite(x)||!Number.isFinite(y))return;
              state.remotePlayers[payload.user_id]={player_name:name,x:Math.max(20,Math.min(940,x)),y:Math.max(35,Math.min(460,y)),colour:/^#[0-9a-f]{6}$/i.test(payload.colour||'')?payload.colour:'#e28ab8',place_id:payload.place_id||null};drawAvatarWorld();
            }).subscribe(async status=>{
              if(status==='SUBSCRIBED'){
                await channel.track({user_id:state.user.id,player_name:state.playerName,x:state.movement.x,y:state.movement.y,colour:state.movement.colour,place_id:state.movement.place_id});
                avatarMovementStatus('🟢 Multiplayer connected — your name and movement are live for your team.');
                syncAvatarPresence();
              }else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED'){
                avatarMovementStatus('Multiplayer connection unavailable. Solo movement still works.','error');
              }
            });
          window.addEventListener('pagehide',()=>{if(state.movementChannel)state.sb.removeChannel(state.movementChannel);});
        }catch(e){avatarMovementStatus('Could not connect multiplayer: '+e.message,'error');}
      }else avatarMovementStatus('This team link is not an active Avatar World team for your account. Solo movement remains available.','error');
    }else if(teamId)avatarMovementStatus('Sign in and join this Avatar World team to see teammates. Solo movement remains available.');
    else avatarMovementStatus('Solo movement ready. Open Multiplayer + Chat, create or join an Avatar World team, then choose Play together to sync movement.');
    $('setAvatarPlayerName')?.addEventListener('click',async()=>{
      const name=cleanPlayerName(input?.value);
      if(!name){avatarMovementStatus('Choose a name with 2–24 characters. Do not use an email address or web link.','error');return;}
      state.playerName=name;if(input)input.value=name;
      if(state.movementChannel){await state.movementChannel.track({user_id:state.user.id,player_name:name,x:state.movement.x,y:state.movement.y,colour:state.movement.colour,place_id:state.movement.place_id});await broadcastAvatarPosition();}
      drawAvatarWorld();avatarMovementStatus('Your player name is now '+name+'.');
    });
    const nameButton=$('setAvatarPlayerName');if(nameButton)nameButton.dataset.avatarNameReady='true';
    document.querySelectorAll('[data-move-x][data-move-y]').forEach(button=>button.addEventListener('click',()=>moveAvatar(Number(button.dataset.moveX),Number(button.dataset.moveY))));
    window.addEventListener('keydown',e=>{
      if(/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName||''))return;
      const key=e.key.toLowerCase(),map={arrowup:'up',w:'up',arrowdown:'down',s:'down',arrowleft:'left',a:'left',arrowright:'right',d:'right'};
      if(map[key]){e.preventDefault();state.movementKeys[map[key]]=true;}
    });
    window.addEventListener('keyup',e=>{const key=e.key.toLowerCase(),map={arrowup:'up',w:'up',arrowdown:'down',s:'down',arrowleft:'left',a:'left',arrowright:'right',d:'right'};if(map[key])state.movementKeys[map[key]]=false;});
    state.movementFrame=requestAnimationFrame(avatarMovementLoop);
    drawAvatarWorld();
  }
  function moveAvatar(dx,dy){
    const length=Math.hypot(dx,dy)||1;state.movement.x=Math.max(20,Math.min(940,state.movement.x+dx/length*22));state.movement.y=Math.max(35,Math.min(460,state.movement.y+dy/length*22));drawAvatarWorld();broadcastAvatarPosition();
  }
  function avatarMovementLoop(time){
    const k=state.movementKeys,dx=(k.right?1:0)-(k.left?1:0),dy=(k.down?1:0)-(k.up?1:0);
    if(dx||dy){const length=Math.hypot(dx,dy);state.movement.x=Math.max(20,Math.min(940,state.movement.x+dx/length*4));state.movement.y=Math.max(35,Math.min(460,state.movement.y+dy/length*4));drawAvatarWorld();if(time-state.lastMoveAt>110){state.lastMoveAt=time;broadcastAvatarPosition();}}
    state.movementFrame=requestAnimationFrame(avatarMovementLoop);
  }
  function setupTeamRoomShortcut(){const teamId=new URLSearchParams(location.search).get('team');const link=$('avatarTeamRoomLink');if(teamId&&link){link.href='team-multiplayer.html?game=avatar-world&team='+encodeURIComponent(teamId);link.hidden=false;}}
  async function init(){
    await connect();setupTeamRoomShortcut();
    if(page==='world'){
      const local=readLocal('characters',[]);state.characters=local.slice(0,50);
      if(state.sb)await loadWorldData();
      if(!state.places.length){state.places=Array.from({length:500},(_,i)=>({id:i+1,name:'Avatar World Place '+String(i+1).padStart(3,'0'),category:['Town','Nature','School','Shop','Waterfront'][i%5],region:['Central World','North District','East District','South District','West District'][i%5],description:'Explore this colourful place in ConfigKit Avatar World.',map_x:i%100,map_y:Math.floor(i/100)}));}
      renderFilters();renderPlaces();renderFeatures();bindWorldPage();if(state.user)await loadAccountData();await connectAvatarMovement();
    }else if(page==='studio'){bindStudio();}
    else if(page==='public'){await loadPublic();$('publicSearch')?.addEventListener('input',renderPublic);}
  }
  document.addEventListener('DOMContentLoaded',init);
})();