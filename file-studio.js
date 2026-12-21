(()=>{'use strict';
const $=id=>document.getElementById(id);
const ids=['fs-project-name','fs-preset','fs-custom-ext','fs-add','fs-files','fs-filename','fs-rename','fs-delete','fs-content','fs-download','fs-zip','fs-import','fs-import-input','fs-clear','fs-format','fs-validate','fs-copy','fs-status','fs-preview'];
if(ids.some(id=>!$(id)))return;
const key='configkit-file-studio-v1';
let files=[],active=-1;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=s=>$('fs-status').textContent=s;
const safeName=s=>String(s||'untitled').trim().replace(/[\\/:*?"<>|]/g,'_').replace(/^\.+$/,'untitled').slice(0,120)||'untitled';
const extension=s=>(String(s).split('.').pop()||'txt').toLowerCase();
const download=(name,content)=>{const blob=new Blob([content],{type:'application/octet-stream'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=safeName(name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200)};
const templates={
txt:'Hello from ConfigKit!\n',
js:"// JavaScript created with ConfigKit\nconsole.log('Hello, ConfigKit!');\n",
html:'<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>My page</title></head>\n<body><h1>Hello, ConfigKit!</h1></body>\n</html>\n',
css:'/* ConfigKit stylesheet */\n:root { color-scheme: light dark; }\nbody { font-family: system-ui, sans-serif; }\n',
json:'{\n  "name": "my-configkit-project",\n  "version": 1\n}\n',
md:'# My ConfigKit Project\n\nAdd your notes here.\n',
csv:'name,description\nConfigKit,My project\n',
xml:'<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <item>Example</item>\n</root>\n',
yaml:'name: my-configkit-project\nversion: 1\n',
yml:'name: my-configkit-project\nversion: 1\n',
sql:'-- ConfigKit SQL starter\nSELECT 1 AS ready;\n',
mobileconfig:'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n  <key>PayloadContent</key><array/>\n  <key>PayloadDisplayName</key><string>ConfigKit Example Profile</string>\n  <key>PayloadIdentifier</key><string>com.example.configkit.profile</string>\n  <key>PayloadUUID</key><string>00000000-0000-4000-8000-000000000001</string>\n  <key>PayloadVersion</key><integer>1</integer>\n  <key>PayloadType</key><string>Configuration</string>\n</dict>\n</plist>\n'
};
function persist(){try{localStorage.setItem(key,JSON.stringify({project:$('fs-project-name').value,files}))}catch(_){status('Local autosave unavailable; download your work to keep it.')}}
function render(){const select=$('fs-files');select.replaceChildren();files.forEach((f,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=f.name;select.append(o)});if(active>=0&&files[active]){select.value=String(active);$('fs-filename').value=files[active].name;$('fs-content').value=files[active].content}else{$('fs-filename').value='';$('fs-content').value=''}$('fs-preview').textContent=files.length?files.map((f,i)=>(i===active?'▶ ':'')+f.name+' — '+new Blob([f.content]).size+' bytes').join('\n'):'No files in this project yet.';persist()}
function addFile(){let ext=$('fs-preset').value;if(ext==='custom'){ext=$('fs-custom-ext').value.trim().replace(/^\./,'').toLowerCase();if(!/^[a-z0-9_-]{1,16}$/.test(ext)){status('Enter a valid custom extension (letters, numbers, _ or -).');return}}let name=safeName('new-file.'+ext);if(!name.includes('.'))name+='.'+ext;let n=2,base=name.replace(/\.[^.]+$/,''),suffix='.'+extension(name);while(files.some(f=>f.name.toLowerCase()===name.toLowerCase()))name=base+'-'+n+++suffix;files.push({name,content:templates[ext]??''});active=files.length-1;render();status('Added '+name+'.')}
$('fs-preset').addEventListener('change',()=>{$('fs-custom-ext').hidden=$('fs-preset').value!=='custom'});
$('fs-add').addEventListener('click',addFile);
$('fs-files').addEventListener('change',e=>{saveActive();active=Number(e.target.value);render()});
function saveActive(){if(active>=0&&files[active]){files[active].name=safeName($('fs-filename').value);files[active].content=$('fs-content').value}}
$('fs-content').addEventListener('input',()=>{if(active>=0){files[active].content=$('fs-content').value;persist();$('fs-preview').textContent=files.map((f,i)=>(i===active?'▶ ':'')+f.name+' — '+new Blob([f.content]).size+' bytes').join('\n')}});
$('fs-rename').addEventListener('click',()=>{if(active<0)return status('Choose a file first.');const name=safeName($('fs-filename').value);if(files.some((f,i)=>i!==active&&f.name.toLowerCase()===name.toLowerCase()))return status('A file with that name already exists.');files[active].name=name;render();status('File renamed.')});
$('fs-delete').addEventListener('click',()=>{if(active<0)return;files.splice(active,1);active=files.length?Math.min(active,files.length-1):-1;render();status('File deleted from this local project.')});
const dup=document.createElement('button');dup.type='button';dup.className='secondary';dup.textContent='Duplicate file';dup.addEventListener('click',()=>{if(active<0)return;saveActive();const f=files[active],name=f.name.replace(/(\.[^.]+)$/,'-copy$1');files.push({name,content:f.content});active=files.length-1;render();status('File duplicated.')});$('fs-rename').after(dup);
$('fs-download').addEventListener('click',()=>{if(active<0)return status('Choose a file first.');saveActive();download(files[active].name,files[active].content);status('Downloaded '+files[active].name+'.')});
$('fs-zip').addEventListener('click',async()=>{saveActive();if(!files.length)return status('Add at least one file first.');if(!window.JSZip)return status('ZIP library is not available. Refresh and try again.');try{const zip=new JSZip(),folder=zip.folder(safeName($('fs-project-name').value)||'configkit-project');files.forEach(f=>folder.file(f.name,f.content));const blob=await zip.generateAsync({type:'blob'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=safeName($('fs-project-name').value)+'.zip';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);status('Project ZIP exported with '+files.length+' file(s).')}catch(e){status('ZIP export failed: '+e.message)}});
$('fs-import').addEventListener('click',()=>$('fs-import-input').click());
$('fs-import-input').addEventListener('change',async e=>{const chosen=[...(e.target.files||[])];let count=0;for(const file of chosen){if(file.size>2*1024*1024){status('Skipped '+file.name+': files must be 2 MB or smaller.');continue}try{const content=await file.text();files.push({name:safeName(file.name),content});count++}catch(_){}}active=files.length?files.length-1:-1;render();status('Imported '+count+' text file(s). Binary files are not editable in this text workspace.');e.target.value=''});
$('fs-clear').addEventListener('click',()=>{files=[];active=-1;render();status('Project cleared from this browser workspace.')});
$('fs-format').addEventListener('click',()=>{if(active<0)return status('Choose a file first.');try{files[active].content=JSON.stringify(JSON.parse($('fs-content').value),null,2)+'\n';render();status('JSON formatted.')}catch(e){status('JSON formatting failed: '+e.message)}});
$('fs-validate').addEventListener('click',()=>{if(active<0)return status('Choose a file first.');const f=files[active],ext=extension(f.name),value=$('fs-content').value;try{if(ext==='json'){JSON.parse(value);status('Valid JSON.')}else if(['xml','mobileconfig','plist'].includes(ext)){const doc=new DOMParser().parseFromString(value,'application/xml');const err=doc.querySelector('parsererror');status(err?'XML parsing error: '+err.textContent.slice(0,180):'XML is well-formed. This does not verify that a profile is valid or trusted.')}else status('Basic validation is available for JSON and XML-based files.')}catch(e){status('Validation failed: '+e.message)}});
$('fs-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('fs-content').value);status('Contents copied.')}catch(_){status('Clipboard unavailable; select and copy the contents manually.')}});
$('fs-project-name').addEventListener('input',persist);
try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&Array.isArray(saved.files)){files=saved.files.filter(f=>f&&typeof f.name==='string'&&typeof f.content==='string').slice(0,100);$('fs-project-name').value=saved.project||'my-configkit-project';active=files.length?0:-1}}catch(_){}
render();
})();