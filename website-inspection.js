/* ConfigKit Website Inspection — same-origin, script-disabled page analysis. */
(() => {
 'use strict';
 const panel=document.getElementById('website-inspection');
 if(!panel)return;
 const $=id=>document.getElementById(id);
 const say=(message,error=false)=>{$('wi-status').textContent=message;$('wi-status').classList.toggle('error',error);};
 let client=null,user=null,lastReport=null,frame=null,activeDoc=null;
 const escapeUrl=value=>{const u=new URL(value,location.href);if(u.origin!==location.origin)throw new Error('For safety, inspect pages hosted on this ConfigKit website only.');if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw new Error('Enter a valid same-site HTTP or HTTPS page.');u.search='';u.hash='';return u;};
 const addIssue=(issues,severity,code,message)=>issues.push({severity,code,message});
 function inspectDocument(doc,href){
  const issues=[],all=[...doc.querySelectorAll('*')],images=[...doc.images],links=[...doc.querySelectorAll('a[href]')],buttons=[...doc.querySelectorAll('button,input[type=button],input[type=submit]')],forms=[...doc.forms];
  const title=(doc.title||'').trim(),description=doc.querySelector('meta[name="description"]')?.content?.trim()||'',h1=doc.querySelectorAll('h1'),headings=[...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')];
  if(!title)addIssue(issues,'error','missing-title','Page title is missing.');
  if(!description)addIssue(issues,'warning','missing-description','Meta description is missing.');
  if(!doc.documentElement.lang)addIssue(issues,'warning','missing-lang','HTML language attribute is missing.');
  if(!doc.querySelector('meta[name="viewport"]'))addIssue(issues,'warning','missing-viewport','Viewport meta tag is missing.');
  if(h1.length===0)addIssue(issues,'warning','missing-h1','No level-one heading was found.');
  if(h1.length>1)addIssue(issues,'warning','multiple-h1','More than one level-one heading was found.');
  headings.forEach((h,i)=>{const next=headings[i+1];if(next&&Number(next.tagName[1])>Number(h.tagName[1])+1)addIssue(issues,'warning','heading-skip','Heading levels skip from '+h.tagName.toLowerCase()+' to '+next.tagName.toLowerCase()+'.');});
  const missingAlt=images.filter(img=>!img.hasAttribute('alt')).length;
  if(missingAlt)addIssue(issues,'error','image-alt',missingAlt+' image(s) do not have an alt attribute.');
  const unnamedButtons=buttons.filter(b=>!(b.innerText||b.value||b.getAttribute('aria-label')||b.getAttribute('title')||b.querySelector('img[alt]'))).length;
  if(unnamedButtons)addIssue(issues,'error','button-name',unnamedButtons+' button(s) have no accessible name.');
  const unlabeledInputs=[...doc.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea')].filter(el=>{const id=el.id;return !(el.labels&&el.labels.length)&&!(id&&doc.querySelector('label[for="'+CSS.escape(id)+'"]'))&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby');}).length;
  if(unlabeledInputs)addIssue(issues,'error','form-label',unlabeledInputs+' form control(s) have no associated label.');
  const ids=all.filter(el=>el.id).map(el=>el.id),duplicates=ids.filter((id,i)=>ids.indexOf(id)!==i);
  if(duplicates.length)addIssue(issues,'warning','duplicate-id',new Set(duplicates).size+' duplicate element ID(s) found.');
  const insecureLinks=links.filter(a=>a.target==='_blank'&&!/\bnoopener\b/.test(a.rel));
  if(insecureLinks.length)addIssue(issues,'warning','external-link-rel',insecureLinks.length+' new-tab link(s) should include rel="noopener".');
  const brokenAnchors=links.filter(a=>{try{const u=new URL(a.href,href);return u.origin===location.origin&&u.pathname===location.pathname&&u.hash&&!doc.getElementById(decodeURIComponent(u.hash.slice(1)));}catch(_){return false;}});
  if(brokenAnchors.length)addIssue(issues,'warning','broken-anchor',brokenAnchors.length+' same-page anchor link(s) do not match an element ID.');
  if(!issues.length)addIssue(issues,'success','baseline-pass','No issues were found by the selected checks.');
  const resources=[...doc.defaultView.performance.getEntriesByType('resource')].slice(0,80).map(entry=>({name:entry.name.split('?')[0].split('/').pop()||entry.name,type:entry.initiatorType||'other',duration:Math.round(entry.duration)}));
  const outline=[];const walk=(node,depth)=>{if(outline.length>=80||depth>4)return;[...node.children].slice(0,30).forEach(child=>{const tag=child.tagName.toLowerCase(),id=child.id?'#'+child.id:'',cls=typeof child.className==='string'&&child.className.trim()?'.'+child.className.trim().split(/\\s+/).slice(0,2).join('.'):'';outline.push({depth,label:tag+id+cls});walk(child,depth+1);});};walk(doc.body,0);
  const counts={elements:all.length,images:images.length,links:links.length,buttons:buttons.length,forms:forms.length,headings:headings.length,resources:resources.length,issues:issues.filter(x=>x.severity==='error').length,warnings:issues.filter(x=>x.severity==='warning').length};
  return {url:href,title,description,checkedAt:new Date().toISOString(),counts,issues,outline,resources};
 }
 function renderReport(report){
  lastReport=report;$('wi-report').hidden=false;
  const counts=report.counts;
  $('wi-metrics').replaceChildren();
  [['Elements',counts.elements],['Images',counts.images],['Links',counts.links],['Forms',counts.forms],['Resources',counts.resources],['Errors',counts.issues],['Warnings',counts.warnings]].forEach(([label,value])=>{const box=document.createElement('div');box.className='wi-metric';const strong=document.createElement('strong');strong.textContent=value;const span=document.createElement('span');span.textContent=label;box.append(strong,span);$('wi-metrics').append(box);});
  $('wi-issues').replaceChildren();
  $('wi-dom-outline').replaceChildren();
  report.outline.forEach(node=>{const li=document.createElement('li');li.className='wi-dom-node';li.style.paddingLeft=(node.depth*14)+'px';li.textContent=node.label;$('wi-dom-outline').append(li);});
  $('wi-resources').replaceChildren();
  report.resources.forEach(resource=>{const li=document.createElement('li');li.textContent=resource.type+' · '+resource.name+' · '+resource.duration+' ms';$('wi-resources').append(li);});
  report.issues.forEach(issue=>{const li=document.createElement('li');li.className='wi-'+issue.severity;const b=document.createElement('strong');b.textContent=issue.severity.toUpperCase()+' · '+issue.code+' — ';li.append(b,document.createTextNode(issue.message));$('wi-issues').append(li);});
  $('wi-save').disabled=!client||!user;
 }
 function setFrame(url){
  if(frame)frame.remove();
  frame=document.createElement('iframe');frame.title='Isolated page preview for website inspection';
  frame.setAttribute('sandbox','allow-same-origin');frame.referrerPolicy='no-referrer';
  frame.style.cssText='position:absolute;width:1px;height:1px;left:-10000px;top:auto;overflow:hidden;border:0';
  frame.src=url.href;document.body.append(frame);
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('The page took too long to load.')),12000);
   frame.addEventListener('load',()=>{clearTimeout(timer);try{const doc=frame.contentDocument;if(!doc||!doc.documentElement)throw new Error('The page could not be inspected.');resolve(doc);}catch(_){reject(new Error('The page could not be read in this browser.'));}},{once:true});
   frame.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('The page could not be loaded.'));},{once:true});
  });
 }
 async function run(){
  $('wi-run').disabled=true;say('Loading page in isolated inspection mode…');
  try{const url=escapeUrl($('wi-url').value||location.href);$('wi-url').value=url.href;const doc=await setFrame(url);activeDoc=doc;const report=inspectDocument(doc,url.href);renderReport(report);say('Inspection complete. Page scripts were disabled in the inspection frame.');}
  catch(error){say(error.message||'Inspection failed.',true);}
  finally{$('wi-run').disabled=false;}
 }
 async function loadHistory(){
  if(!client||!user)return;
  const {data,error}=await client.from('configkit_website_inspections').select('id,page_url,page_title,inspected_at,summary').order('inspected_at',{ascending:false}).limit(20);
  if(error){$('wi-history').textContent='Saved reports could not be loaded.';return;}
  $('wi-history').replaceChildren();
  if(!data?.length){$('wi-history').textContent='No saved reports yet.';return;}
  data.forEach(row=>{const li=document.createElement('li');const label=document.createElement('span');label.textContent=(row.page_title||row.page_url)+' · '+new Date(row.inspected_at).toLocaleString();const del=document.createElement('button');del.type='button';del.textContent='Delete';del.addEventListener('click',async()=>{del.disabled=true;const {error}=await client.from('configkit_website_inspections').delete().eq('id',row.id).eq('user_id',user.id);if(error){say('Could not delete this saved report.',true);del.disabled=false;return;}loadHistory();});li.append(label,del);$('wi-history').append(li);});
 }
 $('wi-run').addEventListener('click',run);
 $('wi-query-run').addEventListener('click',()=>{
  const selector=$('wi-selector').value.trim(),list=$('wi-query-results');list.replaceChildren();
  if(!activeDoc){say('Run an inspection first.',true);return;}
  if(!selector){say('Enter a CSS selector to search the Elements panel.',true);return;}
  try{const matches=[...activeDoc.querySelectorAll(selector)].slice(0,100);if(!matches.length){const li=document.createElement('li');li.textContent='No elements matched that selector.';list.append(li);}
   matches.forEach((el,index)=>{const li=document.createElement('li');li.textContent=(index+1)+'. <'+el.tagName.toLowerCase()+'>'+(el.id?' #'+el.id:'')+(typeof el.className==='string'&&el.className.trim()?' .'+el.className.trim().split(/\\s+/).join('.'):'')+' · '+el.children.length+' child element(s)';list.append(li);});
   say(matches.length+' matching element(s) shown'+(matches.length===100?' (limit 100)':'')+'.');
  }catch(error){say('Invalid CSS selector: '+error.message,true);}
 });
 $('wi-url').value=location.origin+'/';
 $('wi-save').addEventListener('click',async()=>{
  if(!lastReport||!client||!user)return;
  $('wi-save').disabled=true;
  const safeSummary={counts:lastReport.counts,issues:lastReport.issues.map(({severity,code})=>({severity,code})),checkedAt:lastReport.checkedAt};
  const {error}=await client.from('configkit_website_inspections').insert({user_id:user.id,page_url:lastReport.url,page_title:lastReport.title,summary:safeSummary});
  if(error){say('Could not save report: '+error.message,true);$('wi-save').disabled=false;return;}
  say('Inspection summary saved privately to your ConfigKit account. Page content was not saved.');await loadHistory();$('wi-save').disabled=false;
 });
 window.addEventListener('configkit:developer-ready',event=>{client=event.detail?.client;user=event.detail?.user;if(client&&user){$('wi-save').disabled=!lastReport;loadHistory();}});
 if(window.CONFIGKIT_DEVELOPER){client=window.CONFIGKIT_DEVELOPER.client;user=window.CONFIGKIT_DEVELOPER.user;if(client&&user)loadHistory();}
})();
