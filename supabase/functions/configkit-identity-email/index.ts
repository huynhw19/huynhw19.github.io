import { createClient } from "npm:@supabase/supabase-js@2";
const ORIGIN = "https://huynhw19.github.io";
const cors = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {status, headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const OWNER = "dc7d85d3-e40c-4002-87ea-8df7f904a3ed";
const CLIENT_ID = Deno.env.get("OUTLOOK_CLIENT_ID") || "";
const CLIENT_SECRET = Deno.env.get("OUTLOOK_CLIENT_SECRET") || "";
const ENC_SECRET = Deno.env.get("OUTLOOK_TOKEN_ENCRYPTION_KEY") || "";
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (b:Uint8Array)=>btoa(String.fromCharCode(...b)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const unb64 = (s:string)=>Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
async function key(){const d=await crypto.subtle.digest("SHA-256",enc.encode(ENC_SECRET));return crypto.subtle.importKey("raw",d,"AES-GCM",false,["decrypt"]);}
async function decrypt(v:string){const [iv,data]=v.split(".");return dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv)},await key(),unb64(data)));}
async function getSender(){
 const h={apikey:SERVICE,Authorization:"Bearer "+SERVICE};
 const res=await fetch(SUPABASE_URL+"/rest/v1/mail_outlook_connections?user_id=eq."+OWNER+"&select=email,refresh_token_ciphertext&limit=1",{headers:h});
 if(!res.ok)throw new Error("Email sender lookup failed.");
 const row=(await res.json())?.[0];if(!row?.refresh_token_ciphertext)throw new Error("ConfigKit email sender is not connected.");
 const form=new URLSearchParams({client_id:CLIENT_ID,client_secret:CLIENT_SECRET,grant_type:"refresh_token",refresh_token:await decrypt(row.refresh_token_ciphertext),redirect_uri:SUPABASE_URL+"/functions/v1/configkit-outlook",scope:"openid profile email offline_access User.Read https://graph.microsoft.com/Mail.ReadWrite https://graph.microsoft.com/Mail.Send"});
 const tokenRes=await fetch("https://login.microsoftonline.com/consumers/oauth2/v2.0/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
 const token=await tokenRes.json();if(!tokenRes.ok||!token.access_token)throw new Error("ConfigKit email sender needs reconnection.");
 if(token.refresh_token){const digest=await crypto.subtle.digest("SHA-256",enc.encode(ENC_SECRET));const k=await crypto.subtle.importKey("raw",digest,"AES-GCM",false,["encrypt"]);const iv=crypto.getRandomValues(new Uint8Array(12));const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,enc.encode(token.refresh_token));await fetch(SUPABASE_URL+"/rest/v1/mail_outlook_connections?user_id=eq."+OWNER,{method:"PATCH",headers:{...h,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify({refresh_token_ciphertext:b64(iv)+"."+b64(new Uint8Array(cipher)),updated_at:new Date().toISOString()})});}
 return token.access_token as string;
}
async function sendCode(to:string,code:string){
 const access=await getSender();const html='<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:28px;color:#17231f"><h1>ConfigKit identity verification</h1><p>Enter this code in the ConfigKit page you just opened:</p><div style="font-size:34px;font-weight:800;letter-spacing:9px;padding:20px;background:#f1f5f2;border-radius:12px;text-align:center">'+code+'</div><p>This code expires in 10 minutes and works once. If you did not request it, you can ignore this email.</p></div>';
 const r=await fetch("https://graph.microsoft.com/v1.0/me/sendMail",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({message:{subject:"Your ConfigKit verification code",body:{contentType:"HTML",content:html},toRecipients:[{emailAddress:{address:to}}]},saveToSentItems:true})});
 if(r.status!==202&&r.status!==204)throw new Error("Email provider did not accept the verification email.");
}
async function hash(v:string){const d=await crypto.subtle.digest("SHA-256",enc.encode(v));return Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,"0")).join("");}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS"){if(req.headers.get("origin")!==ORIGIN)return json({error:"Origin not allowed."},403);return new Response("ok",{headers:cors});}
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 if(req.headers.get("origin")!==ORIGIN)return json({error:"Origin not allowed."},403);
 try{
  const token=req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];if(!token||!SUPABASE_URL||!SERVICE||!ANON)return json({error:"Sign in again before verifying your identity."},401);
  const auth=createClient(SUPABASE_URL,ANON,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await auth.auth.getUser(token);const user=data.user;
  if(error||!user?.id||!user.email||!user.email_confirmed_at)return json({error:"A confirmed, signed-in email account is required."},401);
  let claims:any;try{claims=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-token.split(".")[1].length%4)%4)));}catch{return json({error:"Session could not be validated."},401);}
  const sid=claims.session_id;if(typeof sid!=="string"||!/^[0-9a-f-]{36}$/i.test(sid))return json({error:"Session could not be validated."},401);
  const admin=createClient(SUPABASE_URL,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));const action=String(body.action||"");
  if(action==="send"){
   if(!CLIENT_ID||!CLIENT_SECRET||!ENC_SECRET)return json({error:"ConfigKit email sender is not fully configured."},503);
   const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
   const issued=await admin.rpc("issue_configkit_identity_email_code",{p_user_id:user.id,p_session_id:sid,p_code_hash:await hash(code)});
   if(issued.error)throw issued.error;if(issued.data!==true)return json({error:"Too many codes requested. Wait 15 minutes before trying again."},429);
   await sendCode(user.email,code);
   return json({sent:true,expiresInSeconds:600,message:"A six-digit code was sent to your confirmed account email."});
  }
  if(action==="verify"){
   const code=typeof body.code==="string"?body.code.trim():"";if(!/^\d{6}$/.test(code))return json({error:"Enter the six-digit email code."},400);
   const result=await admin.rpc("verify_configkit_identity_email_code",{p_user_id:user.id,p_session_id:sid,p_code_hash:await hash(code)});
   if(result.error)throw result.error;
   if(result.data==="rate_limited")return json({error:"Too many attempts. Request a new code later."},429);
   if(result.data!=="success")return json({error:"That code is invalid, expired, or already used."},400);
   const trusted=await admin.rpc("create_email_verified_session",{p_user_id:user.id,p_session_id:sid});
   if(trusted.error)throw trusted.error;
   return json({verified:true,expiresInSeconds:28800});
  }
  return json({error:"Unsupported action."},400);
 }catch(e){console.error("configkit-identity-email:",e instanceof Error?e.message:"Unexpected error");return json({error:"Email verification is temporarily unavailable. Please try again."},500);}
});