(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const authNode=$('serverMonitorAuth'), uptimeNode=$('serverUptime'), checksNode=$('serverChecks');
 const logsNode=$('serverLogs'), incidentsNode=$('serverIncidents'), performanceNode=$('serverPerformance');
 if(!authNode||!uptimeNode||!checksNode) return;
 const names={'supabase-database':'Supabase database','configkit-website':'ConfigKit website','github-platform':'GitHub platform','supabase-platform':'Supabase platform','configkit-edge-functions':'ConfigKit Edge Functions'};
 const clear=node=>{while(node.firstChild)node.removeChild(node.firstChild);};
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 function item(node,title,detail,status){
  const wrap=el('div','event'),h=el('strong','',title),d=el('div','',detail),s=el('small','status '+(status==='operational'||status==='resolved'?'ok':status==='degraded'||status==='warning'?'warn':'bad'),status||'unknown');
  wrap.append(h,d,s);node.append(wrap);
 }
 const date=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'Unknown time':d.toLocaleString();};
 function drawPerformance(rows){
  clear(performanceNode);
  if(!rows.length){item(performanceNode,'Collecting historical data','Hourly charts appear after the first completed hourly rollup.','unavailable');return;}
  const groups={};rows.slice().reverse().forEach(r=>(groups[r.service_key]??=[]).push(r));
  Object.entries(groups).forEach(([key,points])=>{
   const section=el('div','event'),head=el('strong','',names[key]||key),latest=points[points.length-1];
   const stats=el('div','', 'Latest hourly average: '+(latest.avg_response_ms??'—')+' ms · p95: '+(latest.p95_response_ms??'—')+' ms · uptime: '+(latest.uptime_percent??'—')+'%');
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 640 120');svg.setAttribute('role','img');svg.setAttribute('aria-label',(names[key]||key)+' hourly average response time chart');svg.setAttribute('width','100%');svg.setAttribute('height','120');
   const vals=points.map(p=>Number(p.avg_response_ms)||0),max=Math.max(1,...vals);
   const coords=vals.map((v,i)=>(12+i*(616/Math.max(1,vals.length-1)))+','+(106-(v/max)*92)).join(' ');
   const line=document.createElementNS('http://www.w3.org/2000/svg','polyline');
   line.setAttribute('points',coords);line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','2.5');line.setAttribute('stroke-linejoin','round');svg.append(line);
   section.append(head,stats,svg,el('small','muted',points.length+' hourly samples · '+date(points[0].hour_start)+' to '+date(latest.hour_start)));performanceNode.append(section);
  });
 }
 async function refresh(){
  authNode.className='status warn';authNode.textContent='Checking owner access…';
  try{
   const config=window.CONFIGKIT_AUTH;
   if(!config?.supabaseUrl||!config?.supabaseAnonKey||!window.supabase?.createClient)throw new Error('ConfigKit authentication is not available on this page.');
   const client=window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{storageKey:config.sessionStorageKey||'sb-gwhqnqzzlgslwgijkkpt-auth-token',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
   if(typeof config.trackSession==='function')config.trackSession(client);
   const {data:sessionData,error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;
   if(!sessionData?.session){
    authNode.className='status warn';authNode.textContent='Sign in with the ConfigKit owner account to view server-side monitoring.';
    [uptimeNode,checksNode,logsNode,incidentsNode,performanceNode].filter(Boolean).forEach(clear);
    item(checksNode,'Authentication required','Server records are private and unavailable to public visitors.','unavailable');return;
   }
   const {data,error}=await client.functions.invoke('configkit-system-monitor-data',{body:{}});
   if(error)throw error;if(!data?.success)throw new Error(data?.error||'Monitor API did not return data.');
   authNode.className='status ok';authNode.textContent='Owner authenticated · Last refresh '+new Date().toLocaleTimeString();
   clear(uptimeNode);if(!(data.uptime_24h||[]).length)item(uptimeNode,'Waiting for scheduled checks','The first scheduled run has not produced history yet.','unavailable');
   (data.uptime_24h||[]).forEach(x=>item(uptimeNode,names[x.service]||x.service,(x.uptime_percent??'—')+'% · '+x.operational_checks+'/'+x.checks_24h+' successful checks',x.uptime_percent===100?'operational':x.uptime_percent>=99?'degraded':'down'));
   clear(checksNode);(data.checks||[]).slice(0,30).forEach(x=>item(checksNode,names[x.service_key]||x.service_key,date(x.checked_at)+' · '+(x.response_ms??'—')+' ms · '+(x.http_status?'HTTP '+x.http_status:'')+' '+(x.details||''),x.status));
   if(logsNode){clear(logsNode);const logs=data.logs||[];if(!logs.length)item(logsNode,'No structured application events yet','Connect backend services to the authenticated ingest_log action. Platform runtime logs are separate and are not automatically copied into this table.','unavailable');logs.slice(0,50).forEach(x=>item(logsNode,x.severity.toUpperCase()+' · '+x.service_key+' · '+x.event_name,date(x.occurred_at)+' · '+x.message+(x.duration_ms==null?'':' · '+x.duration_ms+' ms')+(x.trace_id?' · Trace '+x.trace_id:''),x.severity==='critical'||x.severity==='error'?'down':x.severity==='warning'?'warning':'operational'));}
   if(incidentsNode){clear(incidentsNode);const incidents=data.incidents||[];if(!incidents.length)item(incidentsNode,'No incidents recorded','The incident evaluator checks service status every minute.','operational');incidents.forEach(x=>item(incidentsNode,x.status.toUpperCase()+' · '+x.title,date(x.started_at)+(x.resolved_at?' · Resolved '+date(x.resolved_at):'')+' · '+(x.summary||''),x.status==='resolved'?'resolved':x.severity));}
   if(performanceNode)drawPerformance(data.performance||[]);
  }catch(error){
   authNode.className='status bad';authNode.textContent=error?.message||'Could not load server-side monitoring.';
   [uptimeNode,checksNode,logsNode,incidentsNode,performanceNode].filter(Boolean).forEach(clear);
   item(checksNode,'Server data unavailable','Check your sign-in and the ConfigKit monitor Edge Function.','unavailable');
  }
 }
 $('serverRefresh')?.addEventListener('click',refresh);refresh();window.setInterval(refresh,60000);
})();