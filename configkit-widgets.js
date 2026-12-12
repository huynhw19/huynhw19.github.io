(() => {
  'use strict';
  const root = document.getElementById('configkit-widgets-grid');
  if (!root) return;
  const status = document.getElementById('configkit-widgets-status');
  const search = document.getElementById('configkit-widgets-search');
  const catalog = [
    ['clock','Live clock','See the current local time.','◷','utility'],
    ['date','Today & date','A clear date and weekday display.','📅','utility'],
    ['calendar','Calendar','Open your ConfigKit calendar.','🗓️','planner','calendar.html'],
    ['weather','Weather','Check a city forecast using Open-Meteo.','🌤️','utility'],
    ['calculator','Calculator','A quick four-function calculator.','🧮','utility'],
    ['notes','Quick notes','Save a personal note to your account.','📝','productivity'],
    ['tasks','Task list','Keep a short personal checklist.','☑️','productivity'],
    ['focus','Focus session','Start a 25-minute focus session.','⏱️','productivity'],
    ['world-clock','World clocks','Compare Melbourne, London and New York.','🌍','utility'],
    ['countdown','Countdown','Set a date and track the days remaining.','⌛','utility'],
    ['bookmarks','Quick links','Keep your favourite ConfigKit destinations handy.','🔖','productivity'],
    ['quote','Daily inspiration','A positive prompt for the day.','💡','utility'],
    ['random','Random picker','Pick an item from your own list.','🎲','utility'],
    ['converter','Unit converter','Convert common length and temperature units.','📐','utility'],
    ['color','Colour picker','Choose and copy a colour value.','🎨','utility'],
    ['goals','Goals','Write a goal and a next step.','🎯','productivity'],
    ['habits','Habit check-in','Tick off a daily habit.','🌱','productivity'],
    ['scratchpad','Scratchpad','A temporary writing area saved with your settings.','✍️','productivity'],
    ['links','ConfigKit shortcuts','Open your most-used ConfigKit tools.','⚡','productivity'],
    ['drive','Drive status','Jump to your cloud files.','☁️','productivity','drive.html'],
    ['forms','Forms status','Create and manage forms.','📋','productivity','forms.html'],
    ['messages','Messages','Open your ConfigKit inbox.','✉️','productivity','mail.html'],
    ['notifications','Notifications','Review your account alerts.','🔔','productivity','notifications.html'],
    ['community','Community','Visit the ConfigKit community.','👥','community','community.html'],
    ['learning','Learning','Open the learning zone.','🎓','learning-zone.html','learning-zone.html'],
    ['system','System monitor','View live service health and status.','🖥️','system','system-monitor.html'],
    ['ai','ConfigKit AI','Open your AI workspace.','✨','productivity','ai-control.html'],
    ['sync','Sync settings','Review your account sync preferences.','🔄','productivity','account-settings.html'],
    ['help','Help centre','Find guides and support.','❔','productivity','support.html'],
    ['achievements','Achievements','Visit your rewards and achievements.','🏆','productivity','rewards-center.html']
  ];
  const defaults = catalog.map((w,i)=>({widget_key:w[0],title:w[1],settings:{},position:i,is_visible:true}));
  let rows = defaults.map(x=>({...x}));
  let userId = null, client = null, saving = false;
  const el = (tag, attrs={}, text='') => { const n=document.createElement(tag); Object.entries(attrs).forEach(([k,v])=>{if(k==='class')n.className=v;else if(k==='type'||k==='href'||k==='aria-label')n.setAttribute(k,v);else n[k]=v;}); if(text)n.textContent=text; return n; };
  const setStatus = message => { if(status) status.textContent=message; };
  const widget = key => catalog.find(w=>w[0]===key);
  const save = async () => {
    if(!client||!userId||saving)return;
    saving=true;setStatus('Saving your widget layout to Supabase…');
    try {
      const payload=rows.map(r=>({user_id:userId,widget_key:r.widget_key,title:r.title,settings:r.settings||{},position:r.position,is_visible:r.is_visible!==false,updated_at:new Date().toISOString()}));
      const {error}=await client.from('configkit_dashboard_widgets').upsert(payload,{onConflict:'user_id,widget_key'});
      if(error)throw error;
      setStatus('All widget changes saved to your ConfigKit account.');
    } catch(e){setStatus('Could not sync widgets: '+(e.message||'Please try again.'));}
    finally{saving=false;}
  };
  const persistSetting = async (key,settings) => { const row=rows.find(r=>r.widget_key===key); if(!row)return;row.settings={...(row.settings||{}),...settings}; await save(); };
  const field=(placeholder,value='')=>{const i=el('input',{type:'text',placeholder,value});i.style.cssText='width:100%;min-width:0;padding:.55rem;border:1px solid var(--line);border-radius:.55rem;font:inherit';return i;};
  const button=(label,fn)=>{const b=el('button',{type:'button'},label);b.addEventListener('click',fn);return b;};
  function bodyFor(key,row){
    const box=el('div',{class:'ck-widget-body'});
    const s=row.settings||{};
    if(key==='clock'||key==='date'){const value=el('strong',{},'Loading…');value.style.fontSize=key==='clock'?'1.65rem':'1.1rem';box.append(value);const update=()=>value.textContent=key==='clock'?new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'}):new Date().toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});update();if(key==='clock')setInterval(update,1000);}
    else if(key==='weather'){const city=field('City or town',s.city||'Melbourne');const out=el('p',{},'Enter a place and check its current conditions.');box.append(city,button('Check weather',async()=>{out.textContent='Looking up '+city.value+'…';try{const g=await fetch('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(city.value)+'&count=1&language=en&format=json');const gd=await g.json();if(!gd.results?.length)throw Error('Place not found.');const p=gd.results[0];const q=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+p.latitude+'&longitude='+p.longitude+'&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m');const d=await q.json();out.textContent=p.name+': '+d.current.temperature_2m+'°C · feels like '+d.current.apparent_temperature+'°C · wind '+d.current.wind_speed_10m+' km/h';await persistSetting(key,{city:city.value});}catch(e){out.textContent=e.message||'Weather could not be loaded.';}}),out);}
    else if(key==='calculator'){const a=field('First number','');const op=el('select');['+','−','×','÷'].forEach(v=>op.append(el('option',{value:v},v)));op.style.cssText='padding:.55rem;border:1px solid var(--line);border-radius:.5rem';const b=field('Second number','');const out=el('strong',{},'Result appears here');box.append(a,op,b,button('Calculate',()=>{const x=Number(a.value),y=Number(b.value);if(!a.value.trim()||!b.value.trim()||!Number.isFinite(x)||!Number.isFinite(y)){out.textContent='Enter two valid numbers.';return;}if(op.value==='÷'&&y===0){out.textContent='Cannot divide by zero.';return;}out.textContent='Result: '+({'+':x+y,'−':x-y,'×':x*y,'÷':x/y}[op.value]);}),out);}
    else if(key==='notes'||key==='scratchpad'){const area=el('textarea',{placeholder:key==='notes'?'Write a note…':'Scratchpad…'});area.value=s.text||'';area.rows=4;area.style.cssText='width:100%;padding:.6rem;border:1px solid var(--line);border-radius:.55rem;font:inherit';box.append(area,button('Save text',()=>persistSetting(key,{text:area.value})));}
    else if(key==='tasks'||key==='habits'){const input=field(key==='habits'?'Habit to complete':'Add a task');const list=el('ul');(s.items||[]).forEach((item,index)=>{const li=el('li');const cb=el('input',{type:'checkbox'});cb.checked=!!item.done;cb.addEventListener('change',()=>{const items=[...(s.items||[])];items[index].done=cb.checked;persistSetting(key,{items});});li.append(cb,document.createTextNode(' '+item.text));list.append(li);});box.append(input,button('Add',()=>{if(!input.value.trim())return;persistSetting(key,{items:[...(s.items||[]),{text:input.value.trim(),done:false}]});}),list);}
    else if(key==='focus'){const out=el('strong',{},'25:00');let timer=null;box.append(out,button('Start focus',()=>{if(timer)return;let left=1500;timer=setInterval(()=>{left--;out.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');if(left<=0){clearInterval(timer);timer=null;out.textContent='Focus session complete!';}},1000);}),button('Reset',()=>{if(timer)clearInterval(timer);timer=null;out.textContent='25:00';}));}
    else if(key==='world-clock'){['Australia/Melbourne','Europe/London','America/New_York'].forEach(zone=>{const p=el('p',{},zone.replace('_',' ')+': '+new Date().toLocaleTimeString([], {timeZone:zone}));box.append(p);});}
    else if(key==='countdown'){const date=el('input',{type:'date',value:s.date||''});const out=el('p',{},'Choose a date.');box.append(date,button('Update countdown',()=>{const diff=new Date(date.value+'T00:00:00')-new Date();out.textContent=date.value?(diff>=0?Math.ceil(diff/86400000)+' days remaining':Math.floor(-diff/86400000)+' days since this date'):'Choose a date.';persistSetting(key,{date:date.value});}),out);}
    else if(key==='quote'){box.append(el('p',{},['Small steps add up.','Curiosity is a great starting point.','Make progress, then improve it.','You can learn something new today.'][new Date().getDate()%4]));}
    else if(key==='random'){const input=field('Enter items separated by commas',s.itemsText||'');const out=el('strong',{},'Your pick will appear here.');box.append(input,button('Pick one',()=>{const list=input.value.split(',').map(x=>x.trim()).filter(Boolean);out.textContent=list.length?list[Math.floor(Math.random()*list.length)]:'Add at least one item.';persistSetting(key,{itemsText:input.value});}),out);}
    else if(key==='converter'){const n=field('Value','1');const kind=el('select');[['km-mi','Kilometres → miles'],['mi-km','Miles → kilometres'],['c-f','Celsius → Fahrenheit'],['f-c','Fahrenheit → Celsius']].forEach(([v,t])=>kind.append(el('option',{value:v},t)));kind.style.cssText='width:100%;padding:.5rem';const out=el('p',{},'Result');box.append(n,kind,button('Convert',()=>{const v=Number(n.value),f={'km-mi':v*.621371,'mi-km':v/0.621371,'c-f':v*9/5+32,'f-c':(v-32)*5/9}[kind.value];out.textContent=Number.isFinite(f)?f.toFixed(2):'Enter a valid number.';}),out);}
    else if(key==='color'){const c=el('input',{type:'color',value:s.color||'#226b51'});const out=el('strong',{},c.value);c.addEventListener('input',()=>out.textContent=c.value);box.append(c,out,button('Save colour',()=>persistSetting(key,{color:c.value})));}
    else if(key==='goals'){const goal=field('My goal',s.goal||'');const step=field('Next step',s.step||'');box.append(goal,step,button('Save goal',()=>persistSetting(key,{goal:goal.value,step:step.value})));}
    else if(key==='bookmarks'||key==='links'){const urls=[['Dashboard','dashboard.html'],['Drive','drive.html'],['Notes','notes.html'],['Forms','forms.html'],['AI','ai-control.html']];urls.forEach(([label,url])=>{const a=el('a',{href:url},label+' →');a.style.display='block';box.append(a);});}
    else {const item=widget(key);if(item?.[5]){const a=el('a',{href:item[5]},'Open '+item[1]+' →');box.append(a);}else{const p=el('p',{},'Quick access to '+(item?.[1]||'this ConfigKit feature')+'.');const a=el('a',{href:'dashboard.html#'+key},'Open widget details →');box.append(p,a);}}
    return box;
  }
  function render(){
    root.replaceChildren();
    const term=(search?.value||'').trim().toLowerCase();
    const visible=rows.filter(r=>r.is_visible!==false&&(!term||(widget(r.widget_key)?.join(' ')||'').toLowerCase().includes(term)));
    visible.sort((a,b)=>a.position-b.position);
    visible.forEach(row=>{
      const meta=widget(row.widget_key);if(!meta)return;
      const card=el('article',{class:'card ck-widget-card'});card.append(el('div',{class:'ck-widget-head'},''));const head=card.firstChild;
      const title=el('h3',{},meta[3]+' '+row.title);const hide=button('Hide',()=>{row.is_visible=false;render();save();});hide.setAttribute('aria-label','Hide '+row.title);head.append(title,hide);
      card.append(bodyFor(row.widget_key,row));
      root.append(card);
    });
    const hidden=rows.filter(r=>r.is_visible===false).length;
    const count=document.getElementById('configkit-widgets-count');if(count)count.textContent=visible.length+' shown · '+hidden+' hidden · '+catalog.length+' available';
    const select=document.getElementById('configkit-widgets-add');if(select){select.replaceChildren(el('option',{value:''},'Add a widget…'));catalog.filter(w=>rows.find(r=>r.widget_key===w[0])?.is_visible===false).forEach(w=>select.append(el('option',{value:w[0]},w[1])));}
  }
  document.getElementById('configkit-widgets-add')?.addEventListener('change',e=>{const row=rows.find(r=>r.widget_key===e.target.value);if(row){row.is_visible=true;render();save();}e.target.value='';});
  document.getElementById('configkit-widgets-reset')?.addEventListener('click',()=>{if(!confirm('Restore all 30 widgets to the default layout?'))return;rows=defaults.map(x=>({...x}));render();save();});
  search?.addEventListener('input',render);
  async function init(){
    const config=window.CONFIGKIT_AUTH||{};
    if(!config.supabaseUrl||!config.supabaseAnonKey||!window.supabase?.createClient){setStatus('Supabase configuration is missing. Widgets are shown in default mode.');render();return;}
    client=config.getClient?config.getClient():window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey);
    const {data,error}=await client.auth.getUser();
    if(error||!data?.user){setStatus('Sign in to sync your personal widget layout.');render();return;}
    userId=data.user.id;
    const {data:saved,error:loadError}=await client.from('configkit_dashboard_widgets').select('widget_key,title,settings,position,is_visible').order('position');
    if(loadError){setStatus('Could not load saved widgets: '+loadError.message);render();return;}
    if(saved?.length){const map=new Map(saved.map(r=>[r.widget_key,r]));rows=defaults.map(d=>({...d,...(map.get(d.widget_key)||{}),settings:map.get(d.widget_key)?.settings||{},is_visible:map.get(d.widget_key)?.is_visible??true}));}
    render();setStatus('Your widget layout is synced with Supabase. Changes are saved to your account.');
  }
  init().catch(e=>{setStatus('Widgets could not start: '+(e.message||'Unknown error'));render();});
})();