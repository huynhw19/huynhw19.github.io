import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ORIGIN="https://huynhw19.github.io";
const admin=createClient(SUPABASE_URL,SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const headers={"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,"Content-Type":"application/json","Cache-Control":"no-store"}});
const randomHex=(n:number)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,"0")).join("");
async function sha256(value:string){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");}
async function signedInUser(req:Request){const match=(req.headers.get("Authorization")||"").match(/^Bearer\s+(.+)$/i);if(!match)return null;const {data,error}=await admin.auth.getUser(match[1]);return error?null:data.user;}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 if(req.headers.get("Origin")!==ORIGIN)return json({error:"Origin not allowed."},403);
 let body:{action?:string;request_id?:string;poll_secret?:string};
 try{body=await req.json();}catch{return json({error:"Invalid request."},400);}
 if(body.action==="create"){
  await admin.from("configkit_device_login_requests").delete().lt("expires_at",new Date().toISOString());
  const id=crypto.randomUUID(),pollSecret=randomHex(32),expiresAt=new Date(Date.now()+120000).toISOString();
  const {error}=await admin.from("configkit_device_login_requests").insert({id,poll_secret_hash:await sha256(pollSecret),expires_at:expiresAt});
  if(error)return json({error:"Could not create a device login request."},500);
  return json({request_id:id,poll_secret:pollSecret,expires_at:expiresAt});
 }
 if(body.action==="approve"){
  const user=await signedInUser(req);
  if(!user)return json({error:"Sign in on this device before approving another device."},401);
  if(!user.email||!user.email_confirmed_at)return json({error:"Your ConfigKit email must be confirmed before device approval."},403);
  if(!body.request_id||!/^[0-9a-f-]{36}$/i.test(body.request_id))return json({error:"Invalid or expired request."},400);
  const {data:request,error:lookupError}=await admin.from("configkit_device_login_requests").select("id,status,expires_at").eq("id",body.request_id).maybeSingle();
  if(lookupError||!request||request.status!=="pending"||Date.parse(request.expires_at)<=Date.now())return json({error:"This QR request has expired or was already approved."},410);
  const {data:link,error:linkError}=await admin.auth.admin.generateLink({type:"magiclink",email:user.email,options:{redirectTo:ORIGIN+"/login.html"}});
  const tokenHash=link?.properties?.hashed_token;
  if(linkError||!tokenHash)return json({error:"Could not prepare the secure sign-in. Please try again."},500);
  const {data:updated,error:updateError}=await admin.from("configkit_device_login_requests").update({status:"approved",user_id:user.id,token_hash:tokenHash}).eq("id",body.request_id).eq("status","pending").gt("expires_at",new Date().toISOString()).select("id").maybeSingle();
  if(updateError||!updated)return json({error:"This QR request expired or was approved elsewhere. Start again."},409);
  return json({success:true});
 }
 if(body.action==="consume"){
  if(!body.request_id||!/^[0-9a-f-]{36}$/i.test(body.request_id)||!body.poll_secret||!/^[0-9a-f]{64}$/i.test(body.poll_secret))return json({error:"Invalid or expired request."},400);
  const {data:request,error}=await admin.from("configkit_device_login_requests").delete().eq("id",body.request_id).eq("poll_secret_hash",await sha256(body.poll_secret)).eq("status","approved").gt("expires_at",new Date().toISOString()).not("token_hash","is",null).select("token_hash").maybeSingle();
  if(error)return json({error:"Could not check device approval."},500);
  if(!request?.token_hash)return json({approved:false});
  return json({approved:true,token_hash:request.token_hash});
 }
 return json({error:"Unknown action."},400);
});
