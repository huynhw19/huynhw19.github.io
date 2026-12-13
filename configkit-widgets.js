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

    ['stopwatch','Stopwatch','Track elapsed time with start, pause and reset.','⏱️','utility'],
    ['timer','Custom timer','Set a countdown in minutes and seconds.','⏳','utility'],
    ['text-counter','Text counter','Count words, characters and lines.','🔢','utility'],
    ['case-converter','Case converter','Convert text between common letter cases.','🔠','utility'],
    ['percentage','Percentage calculator','Calculate percentages and percentage changes.','％','utility'],
    ['date-calculator','Date calculator','Add days to a date or calculate the gap between dates.','🗓️','utility'],
    ['timezone','Time zone converter','Compare a chosen time across time zones.','🌐','utility'],
    ['reading-list','Reading list','Keep a personal list of things to read.','📚','productivity'],
    ['meeting-notes','Meeting notes','Save notes and action items.','🗒️','productivity'],
    ['daily-checklist','Daily checklist','A separate checklist for today.','✅','productivity'],
    ['idea-board','Idea board','Capture ideas and revisit them later.','💭','productivity'],
    ['link-saver','Link saver','Save useful links with a short description.','🔗','productivity'],
    ['json-formatter','JSON formatter','Format and validate JSON text locally.','{ }','utility'],
    ['markdown-preview','Markdown notes','Write notes with a simple live text preview.','📝','productivity'],
    ['unit-storage','Storage converter','Convert KB, MB, GB and TB.','💾','utility'],
    ['number-base','Number base converter','Convert decimal, binary and hexadecimal.','🔣','utility'],
    ['random-number','Random number','Generate a random number in a chosen range.','🎰','utility'],
    ['decision-wheel','Decision helper','Pick a random option from a list.','🎡','utility'],
    ['study-session','Study session','Set a study goal and track a session.','📖','productivity'],
    ['expense-split','Split calculator','Split a total evenly between people.','🧾','utility']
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

    else if(key==='stopwatch'){const out=el('strong',{},'00:00.0');let started=0,elapsed=0,tick=null;const draw=()=>{const t=elapsed+(started?Date.now()-started:0);const tenths=Math.floor(t/100)%10;const sec=Math.floor(t/1000)%60;const min=Math.floor(t/60000);out.textContent=String(min).padStart(2,'0')+':'+String(sec).padStart(2,'0')+'.'+tenths;};box.append(out,button('Start / pause',()=>{if(started){elapsed+=Date.now()-started;started=0;clearInterval(tick);tick=null;}else{started=Date.now();tick=setInterval(draw,100);}}),button('Reset',()=>{if(tick)clearInterval(tick);tick=null;started=0;elapsed=0;draw();}));}
    else if(key==='timer'){const mins=field('Minutes','5'),secs=field('Seconds','00'),out=el('strong',{},'Ready');let tick=null,left=0;box.append(mins,secs,out,button('Start',()=>{if(tick)return;left=Math.max(0,Number(mins.value)*60+Number(secs.value));if(!Number.isFinite(left)||left<=0){out.textContent='Enter a valid duration.';return;}const draw=()=>{out.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');if(left<=0){clearInterval(tick);tick=null;out.textContent='Timer complete!';}left--;};draw();tick=setInterval(draw,1000);}),button('Stop',()=>{if(tick)clearInterval(tick);tick=null;}));}
    else if(key==='text-counter'){const area=el('textarea',{placeholder:'Type or paste text…'});area.rows=4;area.style.cssText='width:100%;padding:.6rem;border:1px solid var(--line);border-radius:.55rem;font:inherit';const out=el('p',{},'0 words · 0 characters · 0 lines');area.addEventListener('input',()=>{const t=area.value;out.textContent=(t.trim()?t.trim().split(/\\s+/).length:0)+' words · '+t.length+' characters · '+(t? t.split(/\\n/).length:0)+' lines';});box.append(area,out);}
    else if(key==='case-converter'){const area=el('textarea',{placeholder:'Enter text…'});area.rows=3;area.style.cssText='width:100%;padding:.6rem;border:1px solid var(--line);border-radius:.55rem;font:inherit';const out=el('textarea',{readOnly:true});out.rows=3;out.style.cssText=area.style.cssText;box.append(area,button('UPPERCASE',()=>out.value=area.value.toUpperCase()),button('lowercase',()=>out.value=area.value.toLowerCase()),button('Title Case',()=>out.value=area.value.toLowerCase().replace(/\\b\\w/g,c=>c.toUpperCase())),out);}
    else if(key==='percentage'){const a=field('What is the percentage?','10'),b=field('Of what number?','100'),out=el('strong',{},'Result');box.append(a,b,button('Calculate',()=>{const x=Number(a.value),y=Number(b.value);out.textContent=a.value.trim()&&b.value.trim()&&Number.isFinite(x)&&Number.isFinite(y)?(x/100*y).toLocaleString():'Enter valid numbers.';}),out);}
    else if(key==='date-calculator'){const date=el('input',{type:'date'}),days=field('Days to add (negative to subtract)','7'),out=el('p',{},'Choose a date.');box.append(date,days,button('Calculate date',()=>{if(!date.value||!Number.isFinite(Number(days.value))){out.textContent='Enter a date and number of days.';return;}const d=new Date(date.value+'T12:00:00');d.setDate(d.getDate()+Number(days.value));out.textContent=d.toLocaleDateString(undefined,{dateStyle:'full'});}),out);}
    else if(key==='timezone'){const date=el('input',{type:'datetime-local'});const zone=el('select');['Australia/Melbourne','Pacific/Auckland','Asia/Tokyo','Asia/Singapore','Europe/London','Europe/Paris','America/New_York','America/Los_Angeles'].forEach(z=>zone.append(el('option',{value:z},z)));const out=el('p',{},'Choose a local date and time.');box.append(date,zone,button('Convert',()=>{if(!date.value){out.textContent='Choose a date and time.';return;}out.textContent=new Date(date.value).toLocaleString('en-AU',{timeZone:zone.value,dateStyle:'medium',timeStyle:'short',timeZoneName:'short'});}),out);}
    else if(key==='reading-list'||key==='daily-checklist'||key==='idea-board'){const input=field(key==='reading-list'?'Book, article or resource':key==='idea-board'?'Write an idea…':'Add today’s item…');const list=el('ul');(s.items||[]).forEach((it,i)=>{const li=el('li');const label=el('span',{},it.text);if(it.done)label.style.textDecoration='line-through';li.append(label,button(it.done?'Undo':'Done',()=>{const items=[...(s.items||[])];items[i]={...items[i],done:!items[i].done};persistSetting(key,{items});}),button('Remove',()=>persistSetting(key,{items:(s.items||[]).filter((_,j)=>j!==i)})));list.append(li);});box.append(input,button('Add',()=>{if(input.value.trim())persistSetting(key,{items:[...(s.items||[]),{text:input.value.trim(),done:false}]});}),list);}
    else if(key==='meeting-notes'||key==='markdown-preview'){const area=el('textarea',{placeholder:key==='meeting-notes'?'Meeting notes and action items…':'Write your notes…'});area.rows=5;area.value=s.text||'';area.style.cssText='width:100%;padding:.6rem;border:1px solid var(--line);border-radius:.55rem;font:inherit';const preview=el('pre');preview.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;background:var(--paper);padding:.7rem;border-radius:.5rem';area.addEventListener('input',()=>{preview.textContent=area.value;});box.append(area,button('Save notes',()=>persistSetting(key,{text:area.value})),preview);preview.textContent=area.value;}
    else if(key==='link-saver'){const label=field('Link title'),url=field('https://example.com');const list=el('ul');(s.items||[]).forEach((it,i)=>{const li=el('li');const a=el('a',{href:it.url,target:'_blank',rel:'noopener noreferrer'},it.title||it.url);li.append(a,button('Remove',()=>persistSetting(key,{items:(s.items||[]).filter((_,j)=>j!==i)})));list.append(li);});box.append(label,url,button('Save link',()=>{try{const u=new URL(url.value);if(!['http:','https:'].includes(u.protocol))throw Error();persistSetting(key,{items:[...(s.items||[]),{title:label.value.trim()||u.hostname,url:u.href}]});}catch(e){alert('Enter a valid http or https link.');}}),list);}
    else if(key==='json-formatter'){const area=el('textarea',{placeholder:'Paste JSON…'});area.rows=5;area.style.cssText='width:100%;padding:.6rem;border:1px solid var(--line);border-radius:.55rem;font:inherit';const out=el('pre');out.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';box.append(area,button('Format JSON',()=>{try{out.textContent=JSON.stringify(JSON.parse(area.value),null,2);}catch(e){out.textContent='Invalid JSON: '+e.message;}}),out);}
    else if(key==='unit-storage'){const n=field('Value','1'),from=el('select'),to=el('select'),out=el('p',{},'Result');['KB','MB','GB','TB'].forEach(u=>{from.append(el('option',{value:u},u));to.append(el('option',{value:u},u));});to.value='GB';box.append(n,from,to,button('Convert',()=>{const v=Number(n.value),units={KB:1,MB:1024,GB:1048576,TB:1073741824};out.textContent=Number.isFinite(v)?(v*units[from.value]/units[to.value]).toFixed(4)+' '+to.value:'Enter a valid number.';}),out);}
    else if(key==='number-base'){const n=field('Enter a decimal, binary or hex number','255'),base=el('select');[['10','Decimal'],['2','Binary'],['16','Hexadecimal']].forEach(([v,t])=>base.append(el('option',{value:v},t)));const out=el('p',{},'Converted values appear here.');box.append(n,base,button('Convert',()=>{const v=parseInt(n.value,Number(base.value));out.textContent=Number.isFinite(v)?'Decimal '+v+' · Binary '+v.toString(2)+' · Hex '+v.toString(16).toUpperCase():'Enter a valid value for the selected base.';}),out);}
    else if(key==='random-number'){const min=field('Minimum','1'),max=field('Maximum','100'),out=el('strong',{},'Your number');box.append(min,max,button('Generate',()=>{const a=Math.ceil(Number(min.value)),b=Math.floor(Number(max.value));out.textContent=Number.isFinite(a)&&Number.isFinite(b)&&b>=a?String(Math.floor(Math.random()*(b-a+1))+a):'Enter a valid range.';}),out);}
    else if(key==='decision-wheel'){const input=field('Options separated by commas','Option 1, Option 2, Option 3'),out=el('strong',{},'Ready to decide');box.append(input,button('Choose for me',()=>{const a=input.value.split(',').map(x=>x.trim()).filter(Boolean);out.textContent=a.length?a[Math.floor(Math.random()*a.length)]:'Add at least one option.';}),out);}
    else if(key==='study-session'){const goal=field('What will you study?',s.goal||''),mins=field('Session length (minutes)','20'),out=el('p',{},'Set a goal and start when ready.');let timer=null;box.append(goal,mins,button('Start study session',()=>{if(timer)return;let left=Math.max(1,Number(mins.value))*60;if(!goal.value.trim()||!Number.isFinite(left)){out.textContent='Enter a study goal and valid duration.';return;}persistSetting(key,{goal:goal.value});timer=setInterval(()=>{left--;out.textContent='Studying: '+goal.value+' · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');if(left<=0){clearInterval(timer);timer=null;out.textContent='Study session complete!';}},1000);out.textContent='Study session started.';}),button('Stop',()=>{if(timer)clearInterval(timer);timer=null;out.textContent='Session stopped.';}),out);}
    else if(key==='expense-split'){const total=field('Total amount','100'),people=field('Number of people','2'),out=el('strong',{},'Each person pays');box.append(total,people,button('Split evenly',()=>{const a=Number(total.value),b=Math.floor(Number(people.value));out.textContent=Number.isFinite(a)&&a>=0&&b>0?(a/b).toFixed(2)+' each':'Enter a valid total and people count.';}),out);}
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
  document.getElementById('configkit-widgets-reset')?.addEventListener('click',()=>{if(!confirm('Restore all 50 widgets to the default layout?'))return;rows=defaults.map(x=>({...x}));render();save();});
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