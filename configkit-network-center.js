(() => {
'use strict';
const $=id=>document.getElementById(id);
const status=$('nc-status');
const grid=$('nc-features');
const featureData=[
['Live connection','Live online/offline state and browser connection hints.'],
['Connection type','Effective network type, when the browser exposes it.'],
['Online status','Automatic online/offline change detection.'],
['Latency check','Measure a same-origin response time without scanning other devices.'],
['Download estimate','Estimate response throughput using a small same-origin page response.'],
['Data saver','Read the browser reduced-data preference, when supported.'],
['Wi-Fi profile library','Create and store multiple network setup note profiles.'],
['Profile editor','Edit a saved profile name and its non-secret notes.'],
['Default profile','Set one saved profile as your preferred reference.'],
['Profile export','Export one or all saved profiles as JSON.'],
['DNS guide','Learn what DNS does and record a resolver choice in your profile notes.'],
['Private DNS guide','Understand encrypted DNS and device-level setup boundaries.'],
['DoH guide','Learn DNS-over-HTTPS and its privacy trade-offs.'],
['DoT guide','Learn DNS-over-TLS and its privacy trade-offs.'],
['IP address guide','Understand local versus public IP addresses and privacy.'],
['IPv4 guide','Validate an IPv4 address format locally.'],
['IPv6 guide','Recognise IPv6 address notation.'],
['Subnet guide','Calculate an IPv4 network range from an address and prefix.'],
['Gateway guide','Understand the default gateway and where to view it on your device.'],
['Ports guide','Look up common service-port concepts.'],
['Firewall checklist','Review a safe personal-device firewall checklist.'],
['Router checklist','Review basic home-router security settings.'],
['Guest network guide','Plan a separate guest Wi-Fi network.'],
['Network segmentation','Understand separating trusted and guest devices.'],
['VPN guide','Understand what a VPN can and cannot protect.'],
['Proxy guide','Understand proxy settings and privacy considerations.'],
['TLS guide','Understand encrypted website connections.'],
['Certificate guide','Understand browser certificate warnings.'],
['Captive portal help','Troubleshoot public Wi-Fi sign-in pages safely.'],
['Troubleshooting wizard','Follow a guided, non-invasive connection checklist.'],
['Network notes','Save private, non-secret network notes with your account.'],
['Diagnostics history','View the last 20 actions saved to your account.'],
['Profile backup','Download a complete JSON backup of saved profiles.'],
['Restore preview','Validate and preview a backup before importing it.'],
['Privacy controls','Choose whether diagnostics and activity are saved.'],
['Activity timeline','Review recent Network Center activity.'],
['Help center','Read help and browser capability notes.'],
['Accessibility','Use keyboard navigation and reduced-motion settings.'],
['Device overview','View browser and connection capabilities without fingerprinting.'],
['Network glossary','Search a concise networking glossary.']
];
const guideText=[
'Your browser reports whether it can currently reach the network. This is not a guarantee that every website is available.',
'The effective connection type is a browser hint (for example 4g). It may be missing or approximate.',
'Online and offline events are detected by the browser. A device can be online while a particular service is unavailable.',
'The check measures a same-origin page response only. It does not ping external hosts or scan your local network.',
'This is a rough estimate based on a small same-origin response and includes server and cache effects. It is not a broadband speed test.',
'Reduced-data preference is browser-dependent. Unsupported means the browser does not expose this setting.',
'Profiles store labels and notes only. Never save Wi-Fi passwords, recovery codes, API keys or private keys.',
'Use Edit on a profile to change its label or notes. Updates are saved to your signed-in account.',
'Only one profile is marked as the default reference. This does not change your device network settings.',
'Export creates a local JSON file. Keep backups private because your notes may contain personal information.',
'DNS translates domain names into IP addresses. Resolver choice is configured in your operating system or router, not by this webpage.',
'Private DNS commonly refers to encrypted DNS configured at device or network level. Availability varies by platform.',
'DNS-over-HTTPS sends DNS queries through HTTPS. Choose a reputable provider and review its privacy policy.',
'DNS-over-TLS encrypts DNS traffic between a device and resolver. It requires device or router support.',
'A private IP is used inside a local network; a public IP is visible to internet services. This page does not discover or publish your IP.',
'IPv4 uses four decimal octets from 0 to 255, separated by dots. Validation here happens locally in your browser.',
'IPv6 uses hexadecimal groups separated by colons and may use :: once to compress consecutive zero groups.',
'Subnet calculator: enter an IPv4 address and prefix length. The calculation runs locally and does not contact a server.',
'The default gateway is usually your router address. Check your device network settings; browsers cannot reliably read it.',
'Ports identify services on a device. A port number alone does not show whether a service is running or reachable.',
'Keep the built-in firewall enabled, install updates, and allow only apps you recognise. Ask a trusted adult or administrator before changing managed-device settings.',
'Use a unique router admin password, modern Wi-Fi security, current firmware, and a guest network for visitors. Never share credentials here.',
'A guest network can keep visitor devices separate from personal devices when supported by your router.',
'Segmentation separates device groups to reduce accidental access. Plan changes with the network owner or administrator.',
'A VPN encrypts traffic between your device and its VPN provider, but does not make you anonymous or protect against every risk.',
'A proxy forwards selected traffic. Its operator may be able to see connection metadata; use only a service approved by your network owner.',
'TLS protects data in transit between a browser and a website when the certificate is valid.',
'Do not bypass certificate warnings. Check the address and date, and ask the site owner or administrator if a warning persists.',
'Public Wi-Fi may show a sign-in page. Open a normal website, check the network name with venue staff, and avoid entering sensitive details on unexpected pages.',
'Try: confirm Wi-Fi is enabled; check airplane mode; reconnect to the known network; restart the browser; test another trusted website; ask the network owner for help.',
'Keep notes general. Do not store passwords, full IP logs, account recovery details or other secrets.',
'Activity history stores only the action labels and small diagnostic summaries you choose to save.',
'Backup downloads a JSON copy to your device. Protect the file and delete it when no longer needed.',
'Restore preview checks the file structure first. You must explicitly confirm import; existing profiles are not overwritten.',
'When disabled, new diagnostic events are not written to your ConfigKit activity history. Core profile saving still works.',
'The timeline lists recent events saved to your account. You can clear the visible history from this page.',
'Network Center is limited by browser permissions. It cannot read Wi-Fi passwords, change router settings or scan your LAN.',
'All tools support keyboard focus. The page respects your device reduced-motion preference.',
'Only basic browser and connection hints are displayed. ConfigKit does not build a unique device fingerprint.',
'Search terms such as DNS, gateway, latency, subnet and TLS to find concise definitions.'
];
let client=null,user=null,profiles=[],preferences={save_diagnostics:true,save_activity:true},editingId=null,restoreRows=[];
const connection=()=>{const c=navigator.connection||navigator.mozConnection||navigator.webkitConnection;return {online:navigator.onLine,type:c?.effectiveType||'Not exposed by this browser',downlink:c?.downlink?c.downlink+' Mbps':'Not exposed by this browser',rtt:c?.rtt?c.rtt+' ms':'Not exposed by this browser',saveData:typeof c?.saveData==='boolean'?(c.saveData?'On':'Off'):'Not exposed by this browser'}};
function note(message,kind=''){status.textContent=message;status.className='status '+kind}
function paint(){const c=connection();$('nc-online').textContent=c.online?'Online':'Offline';$('nc-type').textContent=c.type;$('nc-downlink').textContent=c.downlink;$('nc-rtt').textContent=c.rtt;$('nc-saver').textContent=c.saveData}
function download(name,data){const u=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name.replace(/[^a-z0-9._-]/gi,'_');a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function add(tag,parent,txt,cls){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;parent.append(e);return e}
async function log(type,title,details={}){if(!client||!user||preferences.save_activity===false||(type==='diagnostic'&&preferences.save_diagnostics===false))return;const {error}=await client.from('configkit_network_events').insert({user_id:user.id,event_type:type,title,details});if(error)console.warn('Network activity was not saved:',error.message)}
async function loadProfiles(){const {data,error}=await client.from('configkit_network_profiles').select('*').eq('user_id',user.id).order('updated_at',{ascending:false});if(error)throw error;profiles=data||[];renderProfiles()}
function renderProfiles(){const list=$('nc-profiles');list.replaceChildren();if(!profiles.length){add('p',list,'No saved profiles yet.');return}profiles.forEach(p=>{const row=add('div',list,undefined,'profile-row');const label=add('span',row,p.name+(p.is_default?' · Default':''));label.style.fontWeight='700';const actions=add('div',row,undefined,'actions');const edit=add('button',actions,'Edit');edit.onclick=()=>{editingId=p.id;$('nc-name').value=p.name;$('nc-notes').value=p.settings?.notes||'';$('nc-save').textContent='Update profile';$('nc-name').focus()};const def=add('button',actions,p.is_default?'Default':'Set default');def.disabled=!!p.is_default;def.onclick=()=>setDefault(p.id);const exp=add('button',actions,'Export');exp.onclick=()=>download(p.name+'.json',JSON.stringify({version:1,profile:p},null,2));const del=add('button',actions,'Delete');del.onclick=async()=>{if(!confirm('Delete this saved profile?'))return;const {error}=await client.from('configkit_network_profiles').delete().eq('id',p.id).eq('user_id',user.id);if(error)return note(error.message,'error');await log('profile_deleted','Deleted a network profile');await loadProfiles();await loadEvents()}})}
async function setDefault(id){const {error:e1}=await client.from('configkit_network_profiles').update({is_default:false}).eq('user_id',user.id);if(e1)return note(e1.message,'error');const {error:e2}=await client.from('configkit_network_profiles').update({is_default:true}).eq('id',id).eq('user_id',user.id);if(e2)return note(e2.message,'error');await log('profile_default','Changed default network profile');await loadProfiles();note('Default profile updated. Device settings were not changed.','good')}
async function loadEvents(){const el=$('nc-events');el.replaceChildren();if(!user){add('li',el,'Sign in to view account activity.');return}const {data,error}=await client.from('configkit_network_events').select('title,event_type,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(20);if(error)throw error;(data||[]).forEach(e=>add('li',el,new Date(e.created_at).toLocaleString()+' · '+e.title));if(!data?.length)add('li',el,'No saved activity yet.')}
async function loadPreferences(){if(!user)return;const {data,error}=await client.from('configkit_network_preferences').select('preferences').eq('user_id',user.id).maybeSingle();if(error)throw error;if(data?.preferences)preferences={...preferences,...data.preferences}}
async function savePreferences(){if(!user)return note('Sign in to sync privacy preferences.','error');const {error}=await client.from('configkit_network_preferences').upsert({user_id:user.id,preferences,updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error)return note(error.message,'error');note('Privacy preferences saved to your account.','good')}
function panel(title,desc){const p=$('nc-tool-panel');p.hidden=false;p.replaceChildren();add('h2',p,title);add('p',p,desc);const close=add('button',p,'Close tool');close.onclick=()=>{p.hidden=true};p.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});return p}
function field(parent,label,id,placeholder='',type='text'){add('label',parent,label).htmlFor=id;const x=add('input',parent);x.id=id;x.type=type;x.placeholder=placeholder;return x}
function action(parent,label,fn,cls='primary'){const b=add('button',parent,label,'button '+cls);b.type='button';b.onclick=fn;return b}
function showFeature(i){const title=featureData[i][0],p=panel('Feature '+(i+1)+': '+title,featureData[i][1]);add('p',p,guideText[i]);
if(i===0||i===1||i===2||i===5||i===38){const c=connection();const pre=add('pre',p,JSON.stringify({browser:navigator.userAgentData?.platform||navigator.platform||'Platform details unavailable',online:c.online,connectionType:c.type,downlinkHint:c.downlink,rttHint:c.rtt,dataSaver:c.saveData},null,2));pre.style.whiteSpace='pre-wrap';action(p,'Refresh values',()=>{paint();showFeature(i)},'')}
if(i===3||i===4){action(p,i===3?'Run latency check':'Estimate response throughput',async()=>{const start=performance.now();try{const r=await fetch(location.pathname+'?ncprobe='+Date.now(),{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error('Same-origin response unavailable');const blob=await r.blob(),ms=Math.max(1,performance.now()-start),kbps=blob.size*8/ms;const msg=i===3?'Same-origin response: '+Math.round(ms)+' ms':'Approximate page-response throughput: '+(kbps/1000).toFixed(2)+' Mbps';add('p',p,msg);if(i===3)$('nc-rtt').textContent=Math.round(ms)+' ms (measured)';else $('nc-downlink').textContent=(kbps/1000).toFixed(2)+' Mbps (estimated)';if(preferences.save_diagnostics)await log('diagnostic',title,{response_ms:Math.round(ms),bytes:blob.size});await loadEvents()}catch(e){add('p',p,'Check unavailable: '+e.message)}})}
if(i===7){const name=field(p,'Profile name','edit-name');const notes=add('textarea',p);notes.id='edit-notes';notes.maxLength=2000;notes.placeholder='Non-secret setup notes';const sel=add('select',p);profiles.forEach(x=>{const o=add('option',sel,x.name);o.value=x.id});action(p,'Load selected profile',()=>{const x=profiles.find(v=>v.id===sel.value);if(x){name.value=x.name;notes.value=x.settings?.notes||''}} ,'');action(p,'Save changes',async()=>{const x=profiles.find(v=>v.id===sel.value);if(!x)return;const {error}=await client.from('configkit_network_profiles').update({name:name.value.trim(),settings:{...x.settings,notes:notes.value},updated_at:new Date().toISOString()}).eq('id',x.id).eq('user_id',user.id);if(error)return note(error.message,'error');await loadProfiles();note('Profile updated.','good')})}
if(i===8){const s=add('select',p);profiles.forEach(x=>{const o=add('option',s,x.name);o.value=x.id});action(p,'Set as default',()=>s.value&&setDefault(s.value))}
if(i===9||i===32){action(p,'Download JSON backup',()=>download('configkit-network-backup.json',JSON.stringify({version:1,exported_at:new Date().toISOString(),profiles},null,2)))}
if(i===15){const x=field(p,'IPv4 address','ipv4-input','192.168.1.10');action(p,'Validate IPv4',()=>{const parts=x.value.trim().split('.');const ok=parts.length===4&&parts.every(v=>/^(0|[1-9]\d{0,2})$/.test(v)&&Number(v)<=255);add('p',p,ok?'Valid IPv4 dotted-decimal format.':'That is not a valid IPv4 dotted-decimal address.')},'')}
if(i===17){const ip=field(p,'IPv4 address','subnet-ip','192.168.1.25');const prefix=field(p,'Prefix length (0–32)','subnet-prefix','24','number');action(p,'Calculate subnet',()=>{const a=ip.value.trim().split('.').map(Number),n=Number(prefix.value);if(a.length!==4||a.some((v,j)=>!Number.isInteger(v)||v<0||v>255||!/^(0|[1-9]\d{0,2})$/.test(ip.value.trim().split('.')[j]))||!Number.isInteger(n)||n<0||n>32)return add('p',p,'Enter a valid IPv4 address and prefix from 0 to 32.');const num=(((a[0]<<24)>>>0)+(a[1]<<16)+(a[2]<<8)+a[3])>>>0;const mask=n===0?0:(0xffffffff<<(32-n))>>>0;const net=(num&mask)>>>0,bc=(net|(~mask>>>0))>>>0;const fmt=v=>[(v>>>24)&255,(v>>>16)&255,(v>>>8)&255,v&255].join('.');add('pre',p,JSON.stringify({network:fmt(net),broadcast:fmt(bc),subnetMask:fmt(mask),prefix:'/'+n},null,2))})}
if(i===19){const ports={'20':'FTP data','21':'FTP control','22':'SSH secure remote login','25':'SMTP mail transfer','53':'DNS','80':'HTTP web','123':'NTP time','443':'HTTPS web','587':'Mail submission','993':'IMAP over TLS'};const x=field(p,'Port number','port-input','443','number');action(p,'Look up port',()=>add('p',p,ports[x.value]||'No entry in this small reference list. A port number does not prove a service is active.'),'')}
if(i===29){const steps=['Is airplane mode off?','Is Wi-Fi enabled?','Are you connected to the intended network?','Can another trusted website load?','Have you tried reloading the page or restarting the browser?','If still offline, ask the network owner or administrator for help.'];steps.forEach((s,j)=>{const l=add('label',p);const c=add('input',l);c.type='checkbox';c.id='trouble-'+j;add('span',l,s)});const out=add('p',p,'0 of 6 checks completed.');p.querySelectorAll('input[type=checkbox]').forEach(c=>c.onchange=()=>{out.textContent=p.querySelectorAll('input:checked').length+' of 6 checks completed.'})}
if(i===31){action(p,'Load recent diagnostics and events',async()=>{await loadEvents();add('p',p,'The latest account activity is shown in the Network activity section.')});}
if(i===30){const x=field(p,'Network note title','note-title','Router model or setup reminder');const y=add('textarea',p);y.id='note-body';y.maxLength=2000;y.placeholder='Do not enter passwords or secret keys.';action(p,'Save note as profile',async()=>{if(!user)return note('Sign in to save notes.','error');if(!x.value.trim())return note('Enter a title.','error');const {error}=await client.from('configkit_network_profiles').insert({user_id:user.id,name:x.value.trim(),settings:{notes:y.value,kind:'note'}});if(error)return note(error.message,'error');await loadProfiles();await log('note_saved','Saved a network note');note('Note saved.','good')})}
if(i===33){const file=field(p,'Choose backup JSON','restore-file','','file');file.accept='application/json';const preview=add('pre',p,'No file selected.');action(p,'Validate backup',async()=>{try{const d=JSON.parse(await file.files[0].text());restoreRows=Array.isArray(d.profiles)?d.profiles:(d.profile?[d.profile]:[]);if(!restoreRows.length)throw Error('No profiles array found.');if(restoreRows.some(x=>typeof x.name!=='string'||!x.name.trim()||typeof x.settings!=='object'||x.settings===null))throw Error('One or more profiles have an invalid structure.');preview.textContent=restoreRows.length+' valid profile(s):\n'+restoreRows.map(x=>'• '+x.name).join('\n');action(p,'Import validated profiles',async()=>{if(!user)return note('Sign in before importing.','error');const rows=restoreRows.map(x=>({user_id:user.id,name:x.name.slice(0,100),settings:{notes:String(x.settings.notes||'').slice(0,2000),kind:'imported'}}));const {error}=await client.from('configkit_network_profiles').insert(rows);if(error)return note(error.message,'error');await loadProfiles();await log('backup_imported','Imported network profiles',{count:rows.length});note('Profiles imported. Existing profiles were left unchanged.','good')})}catch(e){preview.textContent=e.message}})}
if(i===34){const a=add('label',p);const c=add('input',a);c.type='checkbox';c.checked=preferences.save_diagnostics!==false;add('span',a,'Save diagnostic summaries');c.onchange=()=>preferences.save_diagnostics=c.checked;const b=add('label',p);const d=add('input',b);d.type='checkbox';d.checked=preferences.save_activity!==false;add('span',b,'Save activity timeline events');d.onchange=()=>preferences.save_activity=d.checked;action(p,'Save privacy settings',savePreferences)}
if(i===35){action(p,'Refresh activity',async()=>{await loadEvents();add('p',p,'Activity list refreshed.')});action(p,'Clear my activity history',async()=>{if(!user||!confirm('Clear your Network Center activity history?'))return;const {error}=await client.from('configkit_network_events').delete().eq('user_id',user.id);if(error)return note(error.message,'error');await loadEvents();note('Network Center activity cleared.','good')},'')}
if(i===36){add('p',p,'This page uses browser-provided connection hints and same-origin checks. It cannot inspect router configuration, Wi-Fi passwords, nearby devices or private traffic.');const a=add('a',p,'Open ConfigKit home');a.href='index.html'}
if(i===37){add('p',p,'Keyboard: Tab to move, Enter or Space to activate. The page respects prefers-reduced-motion. Use browser zoom for larger text.')}
if(i===39){const words={'DNS':'Turns domain names into IP addresses.','DHCP':'Automatically provides local network settings.','Gateway':'The next-hop router used to reach other networks.','IP address':'A numerical address for a network interface.','IPv4':'The familiar four-octet IP address format.','IPv6':'A newer IP format using hexadecimal groups.','Latency':'Time taken for a request and response.','Subnet':'A logical range of IP addresses.','TLS':'Encryption used to protect data in transit.','VPN':'An encrypted connection to a VPN provider.'};const x=field(p,'Search glossary','glossary-search','Try DNS, gateway, TLS…');const out=add('div',p);const draw=()=>{out.replaceChildren();Object.entries(words).filter(([k,v])=>(k+' '+v).toLowerCase().includes(x.value.toLowerCase())).forEach(([k,v])=>{add('h3',out,k);add('p',out,v)})};x.oninput=draw;draw()}
}
featureData.forEach((f,i)=>{const card=add('article',grid,undefined,'feature');add('span',card,String(i+1).padStart(2,'0'),'num');add('h3',card,f[0]);add('p',card,f[1]);const b=add('button',card,'Open tool');b.onclick=()=>showFeature(i)});
$('nc-refresh').onclick=paint;
$('nc-test').onclick=()=>showFeature(3);
$('nc-save').onclick=async()=>{if(!user)return note('Sign in before saving a profile.','error');const name=$('nc-name').value.trim();if(!name)return note('Enter a profile name.','error');const settings={notes:$('nc-notes').value.slice(0,2000),connection:connection(),saved_from:'ConfigKit Network Center'};let q;if(editingId)q=await client.from('configkit_network_profiles').update({name,settings,updated_at:new Date().toISOString()}).eq('id',editingId).eq('user_id',user.id);else q=await client.from('configkit_network_profiles').insert({user_id:user.id,name,settings});if(q.error)return note(q.error.message,'error');await log(editingId?'profile_updated':'profile_saved',editingId?'Updated a network profile':'Saved a network profile');editingId=null;$('nc-name').value='';$('nc-notes').value='';$('nc-save').textContent='Save profile';await loadProfiles();await loadEvents();note('Profile saved to your account.','good')};
$('nc-backup').onclick=()=>download('configkit-network-backup.json',JSON.stringify({version:1,exported_at:new Date().toISOString(),profiles},null,2));
$('nc-import').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());const rows=Array.isArray(d.profiles)?d.profiles:[];if(rows.some(x=>typeof x.name!=='string'||!x.settings||typeof x.settings!=='object'))throw Error('Backup structure is invalid.');$('nc-import-preview').textContent=rows.length+' profile(s) validated. Open Restore Preview to import.';restoreRows=rows}catch(err){$('nc-import-preview').textContent=err.message}};
$('nc-search').oninput=e=>{const q=e.target.value.toLowerCase();[...grid.children].forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(q))};
const withTimeout=(promise,label,ms=7000)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(label+' timed out. You can still use the public tools; refresh or sign in again later.')),ms))]);
async function init(){paint();window.addEventListener('online',paint);window.addEventListener('offline',paint);(navigator.connection||{}).addEventListener?.('change',paint);$('nc-account').textContent='Checking account…';note('Network tools are ready. Checking account connection…');if(!window.CONFIGKIT_AUTH?.getClient){$('nc-account').textContent='Guest mode';note('Account connection is unavailable. Public guides and local tools are ready.','error');return}try{client=window.CONFIGKIT_AUTH.getClient();const result=await withTimeout(client.auth.getSession(),'Account check');if(result.error)throw result.error;user=result.data.session?.user||null;if(!user){$('nc-account').textContent='Guest mode';note('Guest mode: public guides and local tools are ready. Sign in to sync profiles.');return}$('nc-account').textContent='Signed in';await withTimeout(loadPreferences(),'Loading privacy preferences');await withTimeout(loadProfiles(),'Loading saved profiles');await withTimeout(loadEvents(),'Loading activity');note('Connected to your ConfigKit account.','good')}catch(e){$('nc-account').textContent=user?'Signed in · limited':'Guest mode · account unavailable';note('Account loading stopped: '+e.message+' Public guides and local tools remain available.','error')}}
init();
})();