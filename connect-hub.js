/* ConfigKit Connect — account identity linking and plugin launchpad. */
(() => {
 'use strict';
 const root=document.getElementById('connect-hub');if(!root)return;
 const $=id=>document.getElementById(id);let client=null,user=null,identities=[];
 const status=$('connect-status');
 const say=(message,bad=false)=>{status.textContent=message;status.classList.toggle('error',bad);};
 const providerName=id=>({linkedin_oidc:'LinkedIn',linkedin:'LinkedIn',steam:'Steam',azure:'Microsoft',github:'GitHub',discord:'Discord',slack:'Slack',gitlab:'GitLab',bitbucket:'Bitbucket',figma:'Figma'}[id]||id);
 function render(){
  const list=$('connect-identities');list.replaceChildren();
  if(!identities.length){const p=document.createElement('p');p.className='muted';p.textContent='No linked OAuth identities were returned for this account.';list.append(p);return;}
  identities.forEach(identity=>{
   const row=document.createElement('div');row.className='connect-identity-row';
   const info=document.createElement('div');const name=document.createElement('strong');name.textContent=providerName(identity.provider);const detail=document.createElement('small');detail.textContent=identity.identity_data?.email||identity.identity_data?.preferred_username||identity.identity_data?.name||'Linked identity';info.append(name,detail);
   const button=document.createElement('button');button.type='button';button.textContent='Disconnect';button.addEventListener('click',async()=>{
    if(!confirm('Disconnect '+providerName(identity.provider)+' from this ConfigKit account? Make sure you still have another sign-in method.'))return;
    button.disabled=true;
    try{const {error}=await client.auth.unlinkIdentity(identity);if(error)throw error;await refresh();say(providerName(identity.provider)+' disconnected.');}
    catch(error){say('Could not disconnect identity: '+error.message,true);button.disabled=false;}
   });row.append(info,button);list.append(row);
  });
 }
 async function refresh(){
  if(!client||!user){say('Waiting for your verified developer account…');return;}
  try{const {data,error}=await client.auth.getUserIdentities();if(error)throw error;identities=data?.identities||[];render();say('OAuth identities refreshed.');}
  catch(error){say('Could not load linked identities: '+error.message,true);}
 }
 async function connectLinkedIn(){
  if(!client||!user){say('Sign in to ConfigKit first.',true);return;}
  const button=$('connect-linkedin');button.disabled=true;
  try{
   if(identities.some(item=>['linkedin','linkedin_oidc'].includes(item.provider))){say('LinkedIn is already linked to this account.');return;}
   const redirectTo=new URL('developer-dashboard.html#connect-hub',location.origin).href;
   const {error}=await client.auth.linkIdentity({provider:'linkedin_oidc',options:{redirectTo,scopes:'openid profile email'}});
   if(error)throw error;
   say('Opening LinkedIn to approve account linking…');
  }catch(error){say('LinkedIn connection could not start: '+error.message+'. Confirm that LinkedIn OIDC is enabled in Supabase Auth and its redirect URL is allowed.',true);}
  finally{button.disabled=false;}
 }
 $('connect-linkedin').addEventListener('click',connectLinkedIn);
 $('connect-refresh').addEventListener('click',refresh);
 window.addEventListener('configkit:developer-ready',event=>{client=event.detail?.client;user=event.detail?.user;refresh();});
 if(window.CONFIGKIT_DEVELOPER){client=window.CONFIGKIT_DEVELOPER.client;user=window.CONFIGKIT_DEVELOPER.user;refresh();}
})();
