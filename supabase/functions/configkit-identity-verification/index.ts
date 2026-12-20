import { createClient } from "npm:@supabase/supabase-js@2";
const origin="https://huynhw19.github.io";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json","Cache-Control":"no-store"}});
function key(name:string,mapping:string){const direct=Deno.env.get(name);if(direct)return direct;try{const m=JSON.parse(Deno.env.get(mapping)||"{}");const v=m.default;return typeof v==="string"?(v.startsWith("sb_")?v:Deno.env.get(v)||null):null;}catch{return null;}}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 if(req.headers.get("origin")!==origin)return json({error:"Origin not allowed."},403);
 try{
  const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");if(!token)return json({error:"Sign in first."},401);
  const url=Deno.env.get("SUPABASE_URL")!,anon=key("SUPABASE_ANON_KEY","SUPABASE_PUBLISHABLE_KEYS"),service=key("SUPABASE_SERVICE_ROLE_KEY","SUPABASE_SECRET_KEYS")||Deno.env.get("SUPABASE_SECRET_KEY");
  if(!url||!anon||!service)throw new Error("Auth service configuration is incomplete.");
  const userClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:"Bearer "+token}}});
  const {data:ud,error:ue}=await userClient.auth.getUser(token);if(ue||!ud.user)return json({error:"Your session is invalid or expired. Sign in again."},401);
  let claims:any;try{const part=token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");claims=JSON.parse(atob(part+"=".repeat((4-part.length%4)%4)));}catch{return json({error:"Invalid session."},401);}
  const sid=claims.session_id;if(typeof sid!=="string"||!/^[0-9a-f-]{36}$/i.test(sid))return json({error:"Could not identify this session."},401);
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json().catch(()=>({}));const action=String(body.action||"");
  if(action==="status"){
   const {data,error}=await admin.from("email_2fa_verified_sessions").select("expires_at").eq("user_id",ud.user.id).eq("session_id",sid).gt("expires_at",new Date().toISOString()).maybeSingle();
   if(error)throw error;return json({verified:!!data});
  }
  if(action!=="verify-email")return json({error:"Unsupported action."},400);
  const code=String(body.code||"").trim();if(!/^\d{6}$/.test(code))return json({error:"Enter the six-digit code from your reauthentication email."},400);
  const metadata={...(ud.user.user_metadata||{}),configkit_reauthentication_completed_at:new Date().toISOString()};
  const {error:verifyError}=await userClient.auth.updateUser({data:metadata,nonce:code});
  if(verifyError)return json({error:"The code is invalid, expired, or could not be verified. Request a new code and try again."},400);
  const now=new Date(),expires=new Date(now.getTime()+15*60*1000);
  const {error:writeError}=await admin.from("email_2fa_verified_sessions").upsert({session_id:sid,user_id:ud.user.id,verified_at:now.toISOString(),expires_at:expires.toISOString()},{onConflict:"session_id"});
  if(writeError)throw writeError;
  return json({verified:true,expiresInSeconds:900});
 }catch(error){console.error("configkit-identity-verification:",error instanceof Error?error.message:"unknown");return json({error:"Identity verification is temporarily unavailable. Protected content remains locked."},500);}
});