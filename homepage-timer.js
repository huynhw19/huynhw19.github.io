(() => {
  'use strict';
  const root = document.getElementById('configkit-timer');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = 'true';
  const $ = id => root.querySelector('#' + id);
  const STORAGE_KEY = 'configkit_home_timer_v1';
  const defaults = {mode:'countdown',duration:300,work:1500,rest:300,rounds:4,autoNext:true,sound:true,soundId:'chime-01',notify:false,theme:'forest',label:'Focus session'};
  let state = {...defaults}, remaining = 300, elapsed = 0, running = false, interval = null, endAt = 0, round = 1, phase = 'work', startedAt = 0, sessionStartedAt = 0;
  let db = null, user = null, presets = [], history = [], audioContext = null;
  let noiseStream=null,noiseContext=null,noiseAnalyser=null,noiseFrame=0,noiseData=null;
  const stopNoiseMeter = (message='Listening stopped') => {
    if(noiseFrame)cancelAnimationFrame(noiseFrame);noiseFrame=0;
    if(noiseStream){noiseStream.getTracks().forEach(track=>track.stop());noiseStream=null;}
    if(noiseContext){noiseContext.close().catch(()=>{});noiseContext=null;}
    noiseAnalyser=null;noiseData=null;
    const button=$('timer-noise-start');if(button)button.textContent='Start listening 👂';
    const level=$('timer-noise-level');if(level)level.textContent=message;
  };
  const startNoiseMeter = async () => {
    if(noiseStream){stopNoiseMeter();return;}
    if(!navigator.mediaDevices?.getUserMedia){$('timer-noise-level').textContent='Microphone access is unavailable in this browser.';return;}
    $('timer-noise-start').disabled=true;$('timer-noise-level').textContent='Requesting microphone permission…';
    try{
      noiseStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
      const AudioContextClass=window.AudioContext||window.webkitAudioContext;
      if(!AudioContextClass)throw new Error('Audio analysis is not supported by this browser.');
      noiseContext=new AudioContextClass();await noiseContext.resume();
      noiseAnalyser=noiseContext.createAnalyser();noiseAnalyser.fftSize=1024;noiseAnalyser.smoothingTimeConstant=.72;
      noiseContext.createMediaStreamSource(noiseStream).connect(noiseAnalyser);noiseData=new Uint8Array(noiseAnalyser.fftSize);
      $('timer-noise-start').textContent='Stop listening';$('timer-noise-level').textContent='Listening to room sound…';
      const draw=()=>{if(!noiseAnalyser)return;noiseAnalyser.getByteTimeDomainData(noiseData);let sum=0;for(let i=0;i<noiseData.length;i++){const v=(noiseData[i]-128)/128;sum+=v*v;}const rms=Math.sqrt(sum/noiseData.length);const percent=Math.max(0,Math.min(100,Math.round(rms*360)));$('timer-noise-fill').style.width=percent+'%';$('timer-noise-percent').textContent=percent+'%';$('timer-noise-level').textContent=percent<12?'Very quiet':percent<32?'Quiet':percent<58?'Moderate sound':percent<80?'Loud room':'Very loud room';$('timer-noise-meter').setAttribute('aria-valuenow',String(percent));noiseFrame=requestAnimationFrame(draw);};draw();
    }catch(error){stopNoiseMeter('Could not start microphone: '+(error.name==='NotAllowedError'?'permission was not granted':error.message||'try again'));}
    finally{$('timer-noise-start').disabled=false;}
  };

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clamp = (n,min,max) => Math.min(max,Math.max(min,Number(n)||0));
  const fmt = seconds => {
    seconds = Math.max(0,Math.floor(seconds));
    const h = Math.floor(seconds/3600), m = Math.floor(seconds%3600/60), s = seconds%60;
    return [h,m,s].map(v=>String(v).padStart(2,'0')).join(':');
  };
  const parseInputs = () => {
    const h=clamp($('timer-hours').value,0,168),m=clamp($('timer-minutes').value,0,59),s=clamp($('timer-seconds').value,0,59);
    return Math.max(1,h*3600+m*60+s);
  };
  const durationInputs = seconds => {
    const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
    $('timer-hours').value=h;$('timer-minutes').value=m;$('timer-seconds').value=s;
  };
  const say = (message, error=false) => { $('timer-status').textContent=message; $('timer-status').classList.toggle('error',!!error); };
  const localData = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}'); } catch (_) { return {}; } };
  const saveLocal = () => { try { const existing=localData(); localStorage.setItem(STORAGE_KEY,JSON.stringify({presets:user?(existing.presets||[]):presets.slice(0,40),history:user?(existing.history||[]):history.slice(0,100),settings:state})); } catch (_) {} };
  const unlockAudio = async () => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) { say('This browser does not support Web Audio. Try a current version of Chrome, Edge, Firefox, or Safari.', true); return false; }
      if (!audioContext || audioContext.state === 'closed') {
        audioContext = new AudioContextClass();
        const master = audioContext.createGain();
        master.gain.value = 0.8;
        master.connect(audioContext.destination);
        audioContext.__configKitMaster = master;
      }
      if (audioContext.state !== 'running') await audioContext.resume();
      if (audioContext.state !== 'running') {
        say('Your browser has not enabled audio yet. Tap Test sound again, then check that the tab and device are not muted.', true);
        return false;
      }
      return true;
    } catch (error) {
      say('Could not enable audio: ' + (error.message || error.name || 'unknown browser error'), true);
      return false;
    }
  };
  const soundFamilies = [
    {id:'chime',name:'Soft Chimes',wave:'sine',base:660,shape:[0,4,7]},
    {id:'bell',name:'Bright Bells',wave:'sine',base:880,shape:[0,7,12]},
    {id:'digital',name:'Digital Beeps',wave:'square',base:520,shape:[0,3,8]},
    {id:'piano',name:'Warm Piano Tones',wave:'triangle',base:330,shape:[0,4,7]},
    {id:'marimba',name:'Marimba Taps',wave:'triangle',base:440,shape:[0,7,3]},
    {id:'riser',name:'Rising Alerts',wave:'sawtooth',base:420,shape:[0,5,10]},
    {id:'wood',name:'Woodblock Tones',wave:'triangle',base:260,shape:[0,0,7]},
    {id:'glass',name:'Glass Drops',wave:'sine',base:1040,shape:[0,12,7]},
    {id:'arpeggio',name:'Arpeggios',wave:'triangle',base:392,shape:[0,4,7]},
    {id:'gong',name:'Deep Resonance',wave:'sine',base:196,shape:[0,7,12]}
  ];
  const soundCatalog = soundFamilies.flatMap((family,fi)=>Array.from({length:50},(_,i)=>({
    id:family.id+'-'+String(i+1).padStart(2,'0'),
    name:family.name+' '+String(i+1).padStart(2,'0'),
    family:family.id,wave:family.wave,base:family.base*Math.pow(2,((i%10)-5)/18),
    shape:family.shape,variant:i,description:family.name+' variation '+(i+1)
  })));
  let soundLimit=30;
  const soundById = id => soundCatalog.find(sound=>sound.id===id)||soundCatalog[0];
  const playSound = async (id=state.soundId) => {
    try {
      if (!await unlockAudio()) return false;
      const sound=soundById(id), now=audioContext.currentTime, output=audioContext.__configKitMaster || audioContext.destination;
      sound.shape.forEach((step,index)=>{
        const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
        const variation=1+((sound.variant%7)*.012);
        const frequency=Math.max(90,Math.min(1800,sound.base*Math.pow(2,step/12)*variation));
        const offset=index*.24, duration=.58;
        oscillator.type=sound.wave;oscillator.frequency.setValueAtTime(frequency,now+offset);
        gain.gain.setValueAtTime(.0001,now+offset);
        gain.gain.exponentialRampToValueAtTime(.22,now+offset+.035);
        gain.gain.exponentialRampToValueAtTime(.0001,now+offset+duration);
        oscillator.connect(gain);gain.connect(output);
        oscillator.start(now+offset);oscillator.stop(now+offset+duration+.03);
      });
      return true;
    } catch (error) {
      say('Sound playback failed: '+(error.message || error.name || 'unknown browser error'),true);
      return false;
    }
  };
  const beep = async () => { if(state.sound) await playSound(state.soundId); };
  const renderSoundLibrary = () => {
    const query=$('timer-sound-search').value.trim().toLowerCase();
    const filtered=soundCatalog.filter(sound=>(sound.name+' '+sound.family+' '+sound.description).toLowerCase().includes(query));
    const shown=filtered.slice(0,soundLimit);
    $('timer-sound-count').textContent=filtered.length+' of 500 sounds';
    $('timer-sound-results').innerHTML=shown.map(sound=>'<div class="timer-sound-item '+(sound.id===state.soundId?'is-selected':'')+'"><span class="timer-sound-name" title="'+esc(sound.name)+'">'+esc(sound.name)+'</span><span class="timer-sound-actions"><button type="button" data-sound-preview="'+sound.id+'" aria-label="Preview '+esc(sound.name)+'">▶</button><button type="button" data-sound-select="'+sound.id+'">'+(sound.id===state.soundId?'Selected':'Use')+'</button></span></div>').join('')||'<p class="timer-empty">No sounds match your search.</p>';
    $('timer-sound-more').hidden=filtered.length<=soundLimit;
    $('timer-sound-more').textContent='Show more sounds ('+Math.min(30,filtered.length-soundLimit)+' more)';
    $('timer-sound-selected').textContent='Selected: '+soundById(state.soundId).name;
  };

  const notify = message => {
    if (state.notify && 'Notification' in window && Notification.permission==='granted') new Notification('ConfigKit Timer',{body:message,icon:'configkit-favicon.svg'});
  };
  const applyTheme = () => root.dataset.theme=state.theme;
  const updateDisplay = () => {
    const total = state.mode==='stopwatch' ? Math.max(1,elapsed) : state.mode==='interval' ? (phase==='work'?state.work:state.rest) : state.mode==='pomodoro' ? (phase==='work'?state.work:state.rest) : state.duration;
    const value = state.mode==='stopwatch' ? elapsed : remaining;
    $('timer-display').textContent=fmt(value);
    $('timer-phase').textContent=state.mode==='stopwatch'?'Stopwatch':state.mode==='interval'?'Round '+round+' of '+state.rounds+' · '+(phase==='work'?'Work':'Rest'):state.mode==='pomodoro'?(phase==='work'?'Focus time':'Break time'):'Countdown';
    $('timer-ring').style.setProperty('--progress',Math.max(0,Math.min(100,(value/Math.max(1,total))*100))+'%');
    $('timer-round').textContent=state.mode==='interval'||state.mode==='pomodoro'?'Round '+round:'Ready';
    $('timer-start').textContent=running?'Pause':'Start';
    $('timer-start').setAttribute('aria-label',running?'Pause timer':'Start timer');
    $('timer-start').classList.toggle('is-running',running);
    $('timer-mode').value=state.mode;
    $('timer-sound').checked=state.sound;
    $('timer-notify').checked=state.notify;
    $('timer-auto-next').checked=state.autoNext;
    $('timer-theme').value=state.theme;
  };
  const stopLoop = () => { if(interval) clearInterval(interval); interval=null; running=false; };
  const finishSession = async completed => {
    stopLoop(); stopNoiseMeter('Timer finished · listening stopped'); beep(); notify(completed?'Timer completed':'Timer stopped');
    const item={label:state.label||'Timer session',mode:state.mode,planned_seconds:state.duration,elapsed_seconds:Math.max(0,elapsed),completed,completed_at:new Date().toISOString()};
    history.unshift(item);history=history.slice(0,100);saveLocal();renderHistory();
    if(user&&db){const {error}=await db.from('configkit_timer_history').insert({user_id:user.id,...item});if(error)say('Timer finished. Cloud history could not sync: '+error.message,true);else say(completed?'Session complete — saved to your account.':'Session saved to your account.');}
    else say(completed?'Session complete — saved on this device.':'Session saved on this device.');
  };
  const advancePhase = () => {
    beep();notify(phase==='work'?'Focus interval complete':'Break complete');
    if(state.mode==='pomodoro'){
      phase=phase==='work'?'rest':'work';remaining=phase==='work'?state.work:state.rest;
      if(phase==='work') round++;
      if(state.autoNext){endAt=Date.now()+remaining*1000;say(phase==='work'?'Break over — next focus session.':'Focus complete — time for a break.');}
      else {stopLoop();say('Phase complete. Start when you are ready.');}
    } else if(state.mode==='interval'){
      if(phase==='work'){phase='rest';remaining=state.rest;}
      else {round++;if(round>state.rounds){finishSession(true);return;}phase='work';remaining=state.work;}
      if(state.autoNext){endAt=Date.now()+remaining*1000;say('Moving to '+phase+' · round '+round+'.');}
      else {stopLoop();say('Interval complete. Start the next phase when ready.');}
    } else finishSession(true);
  };
  const tick = () => {
    elapsed=Math.max(0,Math.floor((Date.now()-sessionStartedAt)/1000));
    if(state.mode==='stopwatch'){updateDisplay();return;}
    remaining=Math.max(0,Math.ceil((endAt-Date.now())/1000));
    updateDisplay();
    if(remaining<=0) advancePhase();
  };
  const start = async () => {
    if(running){stopLoop();stopNoiseMeter('Timer paused · listening stopped');say('Paused. Your timer is ready to resume.');updateDisplay();return;}
    if(state.sound) await unlockAudio();
    if(state.mode==='countdown' && remaining<=0) remaining=state.duration;
    if((state.mode==='pomodoro'||state.mode==='interval')&&remaining<=0) remaining=phase==='work'?state.work:state.rest;
    sessionStartedAt=Date.now()-elapsed*1000;
    if(state.mode==='stopwatch') startedAt=Date.now()-elapsed*1000;
    else endAt=Date.now()+remaining*1000;
    running=true;startedAt=startedAt||Date.now();interval=setInterval(tick,200);say('Timer running. You can pause at any time.');updateDisplay();
  };
  const reset = () => {
    stopLoop();stopNoiseMeter('Timer reset · listening stopped');round=1;phase='work';elapsed=0;startedAt=0;sessionStartedAt=0;remaining=state.mode==='stopwatch'?0:state.mode==='pomodoro'||state.mode==='interval'?state.work:state.duration;
    updateDisplay();say('Timer reset.');
  };
  const setMode = mode => {
    stopLoop();state.mode=mode;round=1;phase='work';elapsed=0;
    if(mode==='stopwatch')remaining=0;
    else if(mode==='pomodoro'||mode==='interval')remaining=state.work;
    else {state.duration=parseInputs();remaining=state.duration;}
    updateDisplay();saveLocal();
  };
  const renderPresets = () => {
    $('timer-presets').innerHTML=presets.length?presets.map((p,i)=>'<button type="button" class="timer-preset" data-preset="'+i+'"><span>'+esc(p.name)+'</span><small>'+esc(fmt(p.duration_seconds))+'</small></button>').join(''):'<p class="timer-empty">Your saved presets will appear here.</p>';
  };
  const renderHistory = () => {
    $('timer-history').innerHTML=history.length?history.slice(0,8).map(item=>'<li><span><strong>'+esc(item.label)+'</strong><small>'+esc(new Date(item.completed_at).toLocaleString())+'</small></span><b>'+esc(fmt(item.elapsed_seconds))+'</b></li>').join(''):'<li class="timer-empty">Your recent sessions will appear here.</li>';
  };
  const savePreset = async () => {
    const name=$('timer-label').value.trim()||'My timer';
    const preset={name,mode:state.mode,duration_seconds:state.mode==='stopwatch'?0:state.duration,settings:{work:state.work,rest:state.rest,rounds:state.rounds,autoNext:state.autoNext,soundId:state.soundId}};
    if(user&&db){
      const {data,error}=await db.from('configkit_timer_presets').insert({user_id:user.id,...preset}).select('id,name,mode,duration_seconds,settings').single();
      if(error){say('Could not save preset to your account: '+error.message,true);return;}
      presets.unshift(data);
    } else presets.unshift({...preset,id:'local-'+Date.now()});
    presets=presets.slice(0,40);saveLocal();renderPresets();say(user?'Preset saved to your ConfigKit account.':'Preset saved on this device.');
  };
  const loadPreset = p => {
    stopLoop();state.mode=p.mode||'countdown';state.duration=p.duration_seconds||300;
    state.work=p.settings?.work||1500;state.rest=p.settings?.rest||300;state.rounds=p.settings?.rounds||4;state.soundId=p.settings?.soundId||state.soundId;state.label=p.name||'Focus session';
    $('timer-work-minutes').value=Math.round(state.work/60);$('timer-rest-minutes').value=Math.round(state.rest/60);$('timer-rounds').value=state.rounds;
    $('timer-label').value=state.label;durationInputs(state.duration);round=1;phase='work';remaining=state.mode==='stopwatch'?0:(state.mode==='pomodoro'||state.mode==='interval'?state.work:state.duration);
    updateDisplay();renderSoundLibrary();say('Loaded '+p.name+'.');
  };
  const syncAccount = async () => {
    const cfg=window.CONFIGKIT_AUTH;
    if(!cfg?.getClient||!window.supabase?.createClient){$('timer-account').textContent='Guest mode · local saving';return;}
    try{
      db=cfg.getClient();
      const {data:{session}}=await db.auth.getSession();
      user=session?.user||null;
      if(!user){const guest=localData();presets=guest.presets||[];history=guest.history||[];state={...defaults,...guest.settings};if(!soundCatalog.some(sound=>sound.id===state.soundId))state.soundId=defaults.soundId;remaining=state.duration;durationInputs(state.duration);applyTheme();renderPresets();renderHistory();renderSoundLibrary();updateDisplay();$('timer-account').textContent='Guest mode · local saving';return;}
      $('timer-account').textContent='Signed in · syncing with Supabase';
      const [p,h]=await Promise.all([
        db.from('configkit_timer_presets').select('id,name,mode,duration_seconds,settings').order('updated_at',{ascending:false}).limit(40),
        db.from('configkit_timer_history').select('label,mode,planned_seconds,elapsed_seconds,completed,completed_at').order('completed_at',{ascending:false}).limit(100)
      ]);
      if(!p.error)presets=p.data||[];
      if(!h.error)history=h.data||[];
      renderPresets();renderHistory();$('timer-account').textContent='Signed in · cloud sync active';
    }catch(error){$('timer-account').textContent='Signed in · cloud sync unavailable';say('Timer is still usable. Cloud sync could not start: '+error.message,true);}
  };
  $('timer-start').addEventListener('click',start);
  $('timer-noise-start').addEventListener('click',startNoiseMeter);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&noiseStream)stopNoiseMeter('Paused while this tab is hidden.');});
  $('timer-sound-search').addEventListener('input',()=>{soundLimit=30;renderSoundLibrary();});
  $('timer-sound-more').addEventListener('click',()=>{soundLimit+=30;renderSoundLibrary();});
  $('timer-sound-results').addEventListener('click',async e=>{const preview=e.target.closest('[data-sound-preview]'),select=e.target.closest('[data-sound-select]');if(preview){await playSound(preview.dataset.soundPreview);return;}if(select){state.soundId=select.dataset.soundSelect;saveLocal();renderSoundLibrary();say('Timer sound set to '+soundById(state.soundId).name+'.');}});

  $('timer-test-sound').addEventListener('click',async()=>{
    state.sound=true;$('timer-sound').checked=true;saveLocal();
    say('Enabling audio and playing a test tone…');
    const played=await playSound(state.soundId);
    if(played) say('Test tone sent to your device. If it is still silent, check device volume, silent mode, output device, and browser tab mute.');
  });
  $('timer-reset').addEventListener('click',reset);
  $('timer-mode').addEventListener('change',e=>setMode(e.target.value));
  $('timer-set').addEventListener('click',()=>{state.duration=parseInputs();remaining=state.duration;state.mode='countdown';$('timer-mode').value='countdown';reset();say('Custom countdown set to '+fmt(state.duration)+'.');});
  $('timer-presets-quick').addEventListener('click',e=>{const b=e.target.closest('[data-seconds]');if(!b)return;state.duration=Number(b.dataset.seconds);state.mode='countdown';durationInputs(state.duration);setMode('countdown');remaining=state.duration;updateDisplay();say('Quick timer set to '+fmt(remaining)+'.');});
  $('timer-save-preset').addEventListener('click',savePreset);
  $('timer-presets').addEventListener('click',e=>{const b=e.target.closest('[data-preset]');if(b)loadPreset(presets[Number(b.dataset.preset)]);});
  $('timer-sound').addEventListener('change',e=>{state.sound=e.target.checked;saveLocal();});
  $('timer-notify').addEventListener('change',async e=>{state.notify=e.target.checked;if(state.notify&&'Notification'in window&&Notification.permission==='default'){const permission=await Notification.requestPermission();state.notify=permission==='granted';e.target.checked=state.notify;}saveLocal();});
  $('timer-auto-next').addEventListener('change',e=>{state.autoNext=e.target.checked;saveLocal();});
  $('timer-theme').addEventListener('change',e=>{state.theme=e.target.value;applyTheme();saveLocal();});
  $('timer-label').addEventListener('input',e=>{state.label=e.target.value.slice(0,80);});
  const updateIntervals=()=>{state.work=clamp($('timer-work-minutes').value,1,240)*60;state.rest=clamp($('timer-rest-minutes').value,1,120)*60;state.rounds=clamp($('timer-rounds').value,1,20);if(state.mode==='pomodoro'||state.mode==='interval'){round=1;phase='work';remaining=state.work;stopLoop();updateDisplay();}saveLocal();};
  ['timer-work-minutes','timer-rest-minutes','timer-rounds'].forEach(id=>$(id).addEventListener('change',updateIntervals));
  $('timer-fullscreen').addEventListener('click',()=>{if(!document.fullscreenElement)root.requestFullscreen?.().catch(()=>{});else document.exitFullscreen?.();});
  $('timer-export').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({presets,history,settings:state},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='configkit-timer-backup.json';a.click();URL.revokeObjectURL(url);say('Timer backup exported.');});
  $('timer-import').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(user&&db){const modeOk=m=>['countdown','pomodoro','interval','stopwatch'].includes(m)?m:'countdown';const pRows=(Array.isArray(data.presets)?data.presets:[]).slice(0,40).map(p=>({user_id:user.id,name:String(p.name||'Imported timer').slice(0,80),mode:modeOk(p.mode),duration_seconds:clamp(p.duration_seconds,1,604800),settings:p.settings&&typeof p.settings==='object'?p.settings:{}}));const hRows=(Array.isArray(data.history)?data.history:[]).slice(0,100).map(h=>({user_id:user.id,label:String(h.label||'Imported session').slice(0,120),mode:modeOk(h.mode),planned_seconds:clamp(h.planned_seconds,0,604800),elapsed_seconds:clamp(h.elapsed_seconds,0,604800),completed:!!h.completed,completed_at:h.completed_at||new Date().toISOString()}));if(pRows.length){const {error}=await db.from('configkit_timer_presets').insert(pRows);if(error)throw error;}if(hRows.length){const {error}=await db.from('configkit_timer_history').insert(hRows);if(error)throw error;}await syncAccount();say('Backup imported and synced to your ConfigKit account.');}else{if(Array.isArray(data.presets))presets=[...data.presets,...presets].slice(0,40);if(Array.isArray(data.history))history=[...data.history,...history].slice(0,100);saveLocal();renderPresets();renderHistory();say('Timer backup imported on this device.');}}catch(error){say('That backup could not be imported: '+error.message,true);}e.target.value='';});
  $('timer-clear-history').addEventListener('click',async()=>{if(!confirm('Clear the timer history shown on this device?'))return;history=[];saveLocal();renderHistory();if(user&&db){const {error}=await db.from('configkit_timer_history').delete().eq('user_id',user.id);if(error)say('Local history cleared; cloud history could not be cleared.',true);else say('Timer history cleared.');}else say('Timer history cleared.');});
  document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))return;if(e.code==='Space'&&root.contains(document.activeElement)){e.preventDefault();start();}if(e.key.toLowerCase()==='r'&&root.contains(document.activeElement))reset();});
  const saved=localData();state={...defaults,...saved.settings};if(!soundCatalog.some(sound=>sound.id===state.soundId))state.soundId=defaults.soundId;presets=saved.presets||[];history=saved.history||[];
  remaining=state.duration;durationInputs(state.duration);$('timer-work-minutes').value=Math.round(state.work/60);$('timer-rest-minutes').value=Math.round(state.rest/60);$('timer-rounds').value=state.rounds;applyTheme();renderPresets();renderHistory();renderSoundLibrary();updateDisplay();syncAccount();
  if(db)db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_IN'||event==='SIGNED_OUT'||event==='TOKEN_REFRESHED'){user=session?.user||null;syncAccount();}});
})();

// Load the homepage Download Manager after the page and shared Supabase client are ready.
if (document.getElementById('configkit-timer')) {
  const downloadManager = document.createElement('script');
  downloadManager.src = 'download-manager.js?v=20261213';
  downloadManager.defer = true;
  document.body.append(downloadManager);
}
