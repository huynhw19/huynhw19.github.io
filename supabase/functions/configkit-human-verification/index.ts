import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, x-configkit-site-key, x-configkit-secret-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });
const encoder = new TextEncoder();
const toHex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) {
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}
function randomToken(bytes = 32) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...data)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Send a valid JSON body." }, 400); }
  const action = String(body.action || "");
  if (["list", "create", "revoke"].includes(action)) {
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token || token === authorization) return json({ error: "Sign in to manage your API keys." }, 401);
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: "Bearer " + token } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData.user) return json({ error: "Your session is invalid or expired. Sign in again." }, 401);
    const userId = userData.user.id;
    if (action === "list") {
      const { data, error } = await admin.from("configkit_human_verification_keys")
        .select("id,name,site_key,allowed_domains,is_active,last_used_at,created_at,revoked_at")
        .eq("user_id", userId).order("created_at", { ascending: false });
      if (error) return json({ error: "Could not load API keys." }, 500);
      return json({ keys: data || [] });
    }
    if (action === "create") {
      const name = String(body.name || "").trim().slice(0, 80);
      if (!name) return json({ error: "Give this key a name." }, 400);
      const rawDomains = Array.isArray(body.allowed_domains) ? body.allowed_domains : [];
      if (rawDomains.length > 20) return json({ error: "Add no more than 20 allowed domains." }, 400);
      const domains: string[] = [];
      for (const raw of rawDomains) {
        const value = String(raw).trim().toLowerCase();
        if (!value) continue;
        try {
          const parsed = new URL(value.includes("://") ? value : "https://" + value);
          if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") throw new Error();
          if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) throw new Error();
          domains.push(parsed.hostname);
        } catch { return json({ error: "Enter valid hostnames only, such as example.com." }, 400); }
      }
      const siteKey = "ck_hv_site_" + randomToken(18);
      const secretKey = "ck_hv_secret_" + randomToken(32);
      const { data, error } = await admin.from("configkit_human_verification_keys").insert({
        user_id: userId, name, site_key: siteKey, secret_hash: await sha256(secretKey),
        allowed_domains: [...new Set(domains)],
      }).select("id,name,site_key,allowed_domains,is_active,created_at").single();
      if (error) return json({ error: "Could not create this API key." }, 500);
      return json({ key: data, secret_key: secretKey, warning: "Copy the secret now. It cannot be shown again." }, 201);
    }
    const id = String(body.id || "");
    if (!id) return json({ error: "Choose an API key to revoke." }, 400);
    const { data, error } = await admin.from("configkit_human_verification_keys")
      .update({ is_active: false, revoked_at: new Date().toISOString() })
      .eq("id", id).eq("user_id", userId).eq("is_active", true).select("id").maybeSingle();
    if (error) return json({ error: "Could not revoke this key." }, 500);
    if (!data) return json({ error: "Key not found or already revoked." }, 404);
    return json({ revoked: true });
  }
  if (action === "verify") {
    const siteKey = req.headers.get("x-configkit-site-key") || String(body.site_key || "");
    const secretKey = req.headers.get("x-configkit-secret-key") || "";
    const token = String(body.token || "");
    if (!siteKey || !secretKey || !token) return json({ success: false, error: "Missing site key, secret key, or challenge token." }, 400);
    const { data: key, error } = await admin.from("configkit_human_verification_keys")
      .select("id,secret_hash,allowed_domains,is_active").eq("site_key", siteKey).maybeSingle();
    if (error || !key || !key.is_active || !safeEqual(await sha256(secretKey), key.secret_hash))
      return json({ success: false, error: "Invalid or revoked API credentials." }, 401);
    const secret = Deno.env.get("CONFIGKIT_TURNSTILE_SECRET_KEY") || Deno.env.get("TURNSTILE_SECRET_KEY");
    if (!secret) return json({ success: false, error: "Human verification is not configured on this ConfigKit project yet." }, 503);
    const form = new URLSearchParams({ secret, response: token });
    const remoteIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (remoteIp) form.set("remoteip", remoteIp);
    let result: Record<string, unknown>;
    try {
      const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
      result = await response.json();
      if (!response.ok) return json({ success: false, error: "Verification provider unavailable." }, 502);
    } catch { return json({ success: false, error: "Verification provider unavailable." }, 502); }
    const hostname = String(result.hostname || "").toLowerCase();
    if (key.allowed_domains.length && !key.allowed_domains.includes(hostname))
      return json({ success: false, error: "This domain is not allowed for the API key." }, 403);
    if (result.success === true)
      await admin.from("configkit_human_verification_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
    return json({ success: result.success === true, hostname: hostname || null, challenge_ts: result.challenge_ts || null,
      error_codes: result.success === true ? [] : (result["error-codes"] || []) });
  }
  return json({ error: "Unknown action." }, 400);
});
