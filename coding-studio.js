/* ConfigKit Coding Studio — local-first editor with private Supabase project storage. */
(() => {
 'use strict';
 const root=document.getElementById('coding-studio');if(!root)return;
 const $=id=>document.getElementById(id);
 const editor=$('cs-code'),status=$('cs-status'),preview=$('cs-preview-frame');
 const KEY='configkit-coding-studio-v1';
 const templates={
  html:'<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>My project</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <main>\n    <h1>Hello, ConfigKit!</h1>\n    <p>Start building something.</p>\n  </main>\n  <script src="script.js"><\\/script>\n</body>\n</html>',
  css:'/* Project styles */\n:root { font-family: system-ui, sans-serif; color: #17231f; }\nbody { margin: 2rem; }\nmain { max-width: 720px; margin: auto; }',
  javascript:'// JavaScript starter\nconst greeting = "Hello, ConfigKit!";\nconsole.log(greeting);',
  json:'{\n  "name": "my-configkit-project",\n  "version": "1.0.0"\n}',
  markdown:'# My project\n\nWrite your project notes here.',
  python:'# Python starter\nprint("Hello, ConfigKit!")',
  sql:'-- SQL scratchpad\nselect current_timestamp as checked_at;'
 };
 const features=[
 'Multi-language editor','HTML, CSS and JavaScript templates','JSON, Markdown, Python and SQL modes','Line numbers','Line and character counter','Word wrap toggle','Editor font size controls','Dark and light editor themes','Tab key indentation','Indent selected lines','Outdent selected lines','Toggle line comments','Duplicate current line','Delete current line','Jump to line','Find text','Find and replace','Copy all code','Download source file','Upload source file','Local autosave','Private Supabase cloud save','Load cloud projects','Rename cloud projects','Delete cloud projects','JSON formatter','JSON validator','JavaScript syntax checker','HTML live preview sandbox','Preview refresh','HTML escape and unescape','Base64 encode and decode','SHA-256 text hash','UUID generator','Sort selected lines','Remove duplicate lines','Trim trailing whitespace','Minify JSON','Starter code snippets','Project status and error feedback'
 ];
 let client=null,user=null,projectId=null,projectName='Untitled project',dirty=false,wordWrap=true,dark=true;
 const say=(m,bad=false)=>{status.textContent=m;status.classList.toggle('error',bad);};
 const lang=()=> $('cs-language').value;
 const fileExt={html:'html',css:'css',javascript:'js',json:'json',markdown:'md',python:'py',sql:'sql'};
 const safeName=v=>String(v||'Untitled project').trim().slice(0,120)||'Untitled project';
 function localSave(){try{localStorage.setItem(KEY,JSON.stringify({code:editor.value,language:lang(),name:projectName}));}catch(_){say('Local autosave is unavailable: browser storage may be full.',true);}}
 function stats(){const value=editor.value;const lines=value?value.split('\n').length:1;$('cs-stats').textContent=lines+' lines · '+value.length.toLocaleString()+' characters · '+new Blob([value]).size.toLocaleString()+' bytes';$('cs-gutter').textContent=Array.from({length:lines},(_,i)=>i+1).join('\n');}
 function setCode(value){editor.value=value;dirty=true;stats();localSave();$('cs-project-name').value=projectName;}
 function getRangeLines(){const start=editor.selectionStart,end=editor.selectionEnd;const before=editor.value.slice(0,start),selected=editor.value.slice(start,end);return {start,end,before,selected};}
 function replaceSelection(value){editor.setRangeText(value,editor.selectionStart,editor.selectionEnd,'select');editor.dispatchEvent(new Event('input',{bubbles:true}));}
 function download(name,content,type='text/plain;charset=utf-8'){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function currentFile(){return (projectName.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'project')+'.'+fileExt[lang()];}
 function renderFeatures(){const list=$('cs-feature-list');features.forEach((feature,i)=>{const li=document.createElement('li');li.textContent=(i+1)+'. '+feature;list.append(li);});}
 function restore(){try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved&&typeof saved.code==='string'){editor.value=saved.code;if(templates[saved.language])$('cs-language').value=saved.language;projectName=safeName(saved.name);$('cs-project-name').value=projectName;say('Restored your latest local coding workspace.');}}catch(_){}stats();}
 function runPreview(){
  if(lang()!=='html'){say('Switch to HTML to preview a page, or use the Preview HTML button with HTML source.',true);return;}
  const source=editor.value;
  preview.srcdoc='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\';"><body>'+source+'</body>';
  $('cs-preview-wrap').hidden=false;say('Preview refreshed in a sandboxed frame. Scripts cannot access ConfigKit or your account.');
 }
 function checkCode(){
  const value=editor.value;
  try{
   if(lang()==='json'){JSON.parse(value);say('JSON is valid.');}
   else if(lang()==='javascript'){new Function(value);say('JavaScript syntax check passed. Code was not executed.');}
   else if(lang()==='html'){const doc=new DOMParser().parseFromString(value,'text/html');const title=doc.querySelector('title');say('HTML parsed. '+doc.querySelectorAll('*').length+' elements found; title '+(title?'present':'missing')+'.');}
   else if(lang()==='css'){const sheet=new CSSStyleSheet();sheet.replaceSync(value);say('CSS parsed successfully.');}
   else say('Basic checks complete for '+lang()+'. No language runtime is connected.');
  }catch(error){say('Check failed: '+error.message,true);}
 }
 async function cloudSave(){
  if(!client||!user){say('Sign in to save private cloud projects.',true);return;}
  const name=safeName($('cs-project-name').value);$('cs-save-cloud').disabled=true;
  try{
   let query;
   if(projectId)query=await client.from('configkit_developer_code_projects').update({name,language:lang(),source_code:editor.value,updated_at:new Date().toISOString()}).eq('id',projectId).eq('user_id',user.id).select('id').maybeSingle();
   else query=await client.from('configkit_developer_code_projects').insert({user_id:user.id,name,language:lang(),source_code:editor.value}).select('id').single();
   if(query.error)throw query.error;
   if(!query.data?.id)throw new Error('Project was not saved. Check your access and try again.');
   projectId=query.data.id;projectName=name;dirty=false;await loadProjects();say('Saved "'+name+'" privately to your Supabase account.');
  }catch(error){say('Cloud save failed: '+error.message,true);}
  finally{$('cs-save-cloud').disabled=false;}
 }
 async function loadProjects(){
  if(!client||!user){$('cs-cloud-projects').replaceChildren(new Option('Sign in to load cloud projects',''));return;}
  const {data,error}=await client.from('configkit_developer_code_projects').select('id,name,language,updated_at').order('updated_at',{ascending:false}).limit(50);
  if(error){say('Could not load cloud projects: '+error.message,true);return;}
  const select=$('cs-cloud-projects');select.replaceChildren(new Option('Choose a saved project…',''));
  (data||[]).forEach(row=>select.add(new Option(row.name+' · '+row.language+' · '+new Date(row.updated_at).toLocaleDateString(),row.id)));
 }
 async function cloudLoad(){
  const id=$('cs-cloud-projects').value;if(!id||!client||!user)return;
  const {data,error}=await client.from('configkit_developer_code_projects').select('id,name,language,source_code').eq('id',id).eq('user_id',user.id).maybeSingle();
  if(error||!data){say('Could not load that project: '+(error?.message||'not found'),true);return;}
  projectId=data.id;projectName=data.name;$('cs-project-name').value=projectName;$('cs-language').value=data.language;editor.value=data.source_code;dirty=false;stats();localSave();say('Loaded '+projectName+'.');
 }
 async function cloudDelete(){
  const id=$('cs-cloud-projects').value;if(!id||!client||!user){say('Choose one of your saved projects first.',true);return;}
  if(!confirm('Delete this saved project from your ConfigKit account?'))return;
  const {error}=await client.from('configkit_developer_code_projects').delete().eq('id',id).eq('user_id',user.id);
  if(error){say('Delete failed: '+error.message,true);return;}
  if(projectId===id){projectId=null;projectName='Untitled project';$('cs-project-name').value=projectName;}
  await loadProjects();say('Cloud project deleted.');
 }
 $('cs-language').addEventListener('change',()=>{if(!editor.value.trim()||confirm('Load the starter template for '+lang()+'?'))setCode(templates[lang()]);});
 $('cs-template').addEventListener('click',()=>{if(editor.value.trim()&&!confirm('Replace the current code with the selected starter template?'))return;setCode(templates[lang()]);say(lang()+' starter template loaded.');});
 $('cs-new').addEventListener('click',()=>{if(dirty&&!confirm('Start a new project? Your current changes remain in local autosave.'))return;projectId=null;projectName='Untitled project';$('cs-project-name').value=projectName;setCode('');say('New local project ready.');});
 $('cs-code').addEventListener('input',()=>{dirty=true;stats();localSave();});
 $('cs-code').addEventListener('scroll',()=>{$('cs-gutter').scrollTop=editor.scrollTop;});
 $('cs-code').addEventListener('keydown',event=>{if(event.key==='Tab'){event.preventDefault();replaceSelection('  ');}if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)){event.preventDefault();checkCode();}});
 $('cs-wrap').addEventListener('click',()=>{wordWrap=!wordWrap;editor.style.whiteSpace=wordWrap?'pre-wrap':'pre';editor.style.overflowX=wordWrap?'hidden':'auto';$('cs-wrap').textContent='Word wrap: '+(wordWrap?'On':'Off');});
 $('cs-theme').addEventListener('click',()=>{dark=!dark;editor.style.background=dark?'#0f1a16':'#fff';editor.style.color=dark?'#e6f1eb':'#17231f';$('cs-theme').textContent=dark?'Dark editor':'Light editor';});
 $('cs-font-down').addEventListener('click',()=>{const size=parseInt(getComputedStyle(editor).fontSize,10);editor.style.fontSize=Math.max(10,size-1)+'px';});
 $('cs-font-up').addEventListener('click',()=>{const size=parseInt(getComputedStyle(editor).fontSize,10);editor.style.fontSize=Math.min(24,size+1)+'px';});
 $('cs-indent').addEventListener('click',()=>replaceSelection(editor.value.slice(editor.selectionStart,editor.selectionEnd).split('\n').map(x=>'  '+x).join('\n')));
 $('cs-outdent').addEventListener('click',()=>replaceSelection(editor.value.slice(editor.selectionStart,editor.selectionEnd).split('\n').map(x=>x.replace(/^ {1,2}/,'')).join('\n')));
 $('cs-comment').addEventListener('click',()=>{const {start,before,selected}=getRangeLines();const prefix=lang()==='html'?'<!-- ':lang()==='css'?'/* ':'// ',suffix=lang()==='html'?' -->':lang()==='css'?' */':'';replaceSelection(prefix+selected+suffix);});
 $('cs-duplicate').addEventListener('click',()=>{const pos=editor.selectionStart,lineStart=editor.value.lastIndexOf('\n',pos-1)+1,lineEnd=editor.value.indexOf('\n',pos);const end=lineEnd<0?editor.value.length:lineEnd;const line=editor.value.slice(lineStart,end);editor.setRangeText(line+'\n',end,end,'end');editor.dispatchEvent(new Event('input',{bubbles:true}));});
 $('cs-delete-line').addEventListener('click',()=>{const pos=editor.selectionStart,start=editor.value.lastIndexOf('\n',pos-1)+1,end0=editor.value.indexOf('\n',pos),end=end0<0?editor.value.length:end0+1;editor.setRangeText('',start,end,'start');editor.dispatchEvent(new Event('input',{bubbles:true}));});
 $('cs-goto').addEventListener('click',()=>{const line=Number(prompt('Go to line number:','1'));if(!Number.isInteger(line)||line<1)return;const lines=editor.value.split('\n');const offset=lines.slice(0,Math.min(line-1,lines.length)).reduce((n,s)=>n+s.length+1,0);editor.focus();editor.setSelectionRange(offset,offset);});
 $('cs-find').addEventListener('click',()=>{const term=prompt('Find text:');if(!term)return;const index=editor.value.indexOf(term,editor.selectionEnd);const found=index>=0?index:editor.value.indexOf(term);if(found<0){say('Text not found.');return;}editor.focus();editor.setSelectionRange(found,found+term.length);});
 $('cs-replace').addEventListener('click',()=>{const from=prompt('Find:');if(from===null||!from)return;const to=prompt('Replace with:');if(to===null)return;const count=editor.value.split(from).length-1;setCode(editor.value.split(from).join(to));say(count+' replacement(s) made.');});
 $('cs-check').addEventListener('click',checkCode);$('cs-run-preview').addEventListener('click',runPreview);
 $('cs-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(editor.value);say('Code copied.');}catch(_){say('Clipboard access unavailable. Select the code and copy it.');}});
 $('cs-download').addEventListener('click',()=>download(currentFile(),editor.value));
 $('cs-upload').addEventListener('change',async()=>{const file=$('cs-upload').files[0];$('cs-upload').value='';if(!file)return;if(file.size>200000) {say('Files must be 200 KB or smaller.',true);return;}setCode(await file.text());projectName=safeName(file.name.replace(/\.[^.]+$/,''));$('cs-project-name').value=projectName;say('Imported '+file.name+'.');});
 $('cs-save-local').addEventListener('click',()=>{localSave();say('Saved locally in this browser.');});
 $('cs-save-cloud').addEventListener('click',cloudSave);$('cs-load-cloud').addEventListener('click',cloudLoad);$('cs-delete-cloud').addEventListener('click',cloudDelete);
 $('cs-format-json').addEventListener('click',()=>{try{if(lang()!=='json')throw new Error('Choose JSON mode first.');setCode(JSON.stringify(JSON.parse(editor.value),null,2));say('JSON formatted.');}catch(e){say('JSON format failed: '+e.message,true);}});
 $('cs-minify-json').addEventListener('click',()=>{try{if(lang()!=='json')throw new Error('Choose JSON mode first.');setCode(JSON.stringify(JSON.parse(editor.value)));say('JSON minified.');}catch(e){say('JSON minify failed: '+e.message,true);}});
 $('cs-escape').addEventListener('click',()=>replaceSelection(editor.value.slice(editor.selectionStart,editor.selectionEnd).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))));
 $('cs-unescape').addEventListener('click',()=>{const t=document.createElement('textarea');t.innerHTML=editor.value.slice(editor.selectionStart,editor.selectionEnd);replaceSelection(t.value);});
 $('cs-base64').addEventListener('click',()=>{try{replaceSelection(btoa(unescape(encodeURIComponent(editor.value.slice(editor.selectionStart,editor.selectionEnd)))));say('Selection encoded as Base64.');}catch(e){say(e.message,true);}});
 $('cs-unbase64').addEventListener('click',()=>{try{replaceSelection(decodeURIComponent(escape(atob(editor.value.slice(editor.selectionStart,editor.selectionEnd)))));say('Selection decoded from Base64.');}catch(e){say('Invalid Base64 selection.',true);}});
 $('cs-hash').addEventListener('click',async()=>{const bytes=new TextEncoder().encode(editor.value);const digest=await crypto.subtle.digest('SHA-256',bytes);const hex=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');say('SHA-256: '+hex);});
 $('cs-uuid').addEventListener('click',()=>replaceSelection(crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);})));
 $('cs-sort').addEventListener('click',()=>replaceSelection(editor.value.slice(editor.selectionStart,editor.selectionEnd).split('\n').sort((a,b)=>a.localeCompare(b)).join('\n')));
 $('cs-dedupe').addEventListener('click',()=>replaceSelection([...new Set(editor.value.slice(editor.selectionStart,editor.selectionEnd).split('\n'))].join('\n')));
 $('cs-trim').addEventListener('click',()=>setCode(editor.value.split('\n').map(line=>line.replace(/[ \t]+$/g,'')).join('\n')));
 $('cs-snippet').addEventListener('click',()=>{const snippets={console:'console.log("Hello, ConfigKit!");',function:'function greet(name) {\n  return `Hello, ${name}!`;\n}',fetch:'async function loadData(url) {\n  const response = await fetch(url);\n  if (!response.ok) throw new Error("Request failed");\n  return response.json();\n}',button:'<button type="button">Click me</button>',media:'@media (max-width: 600px) {\n  /* Mobile styles */\n}'};const key=prompt('Snippet: console, function, fetch, button or media','console');if(key&&snippets[key])replaceSelection(snippets[key]);else if(key)say('Snippet not found.');});
 $('cs-project-name').addEventListener('change',()=>{projectName=safeName($('cs-project-name').value);$('cs-project-name').value=projectName;dirty=true;localSave();});
 renderFeatures();restore();
 window.addEventListener('configkit:developer-ready',event=>{client=event.detail?.client;user=event.detail?.user;if(client&&user)loadProjects();});
 if(window.CONFIGKIT_DEVELOPER){client=window.CONFIGKIT_DEVELOPER.client;user=window.CONFIGKIT_DEVELOPER.user;if(client&&user)loadProjects();}
})();