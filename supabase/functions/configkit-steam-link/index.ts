import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALLOWED_ORIGIN = "https://huynhw19.github.io";
const CALLBACK_PATH = "/functions/v1/configkit-steam-link";
const STEAM_ENDPOINT = "https://steamcommunity.com/openid/login";
const STEAM_REALM = new URL(SUPABASE_URL).origin;
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Vary": "Origin"
};
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function redirect(status: string) {
  const target = new URL("/account-settings.html", ALLOWED_ORIGIN);
  target.searchParams.set("steam", status);
  return Response.redirect(target.toString(), 303);
}
function loginRedirect(status: string) {
  const target = new URL("/login.html", ALLOWED_ORIGIN);
  target.searchParams.set("steam", status);
  return Response.redirect(target.toString(), 303);
}
async function authenticatedUser(req: Request) {
  const match = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const { data, error } = await admin.auth.getUser(match[1]);
  if (error || !data.user) return null;
  return data.user;
}
async function steamAuthUrl(state: string) {
  const callback = new URL(CALLBACK_PATH, SUPABASE_URL).toString();
  const returnTo = callback + "?state=" + encodeURIComponent(state);
  const params = new URLSearchParams({
    "openid.ns": "http://specs.openid.net/auth/2.0",
    "openid.mode": "checkid_setup",
    "openid.return_to": returnTo,
    "openid.realm": STEAM_REALM,
    "openid.identity": "http://specs.openid.net/auth/2.0/identifier_select",
    "openid.claimed_id": "http://specs.openid.net/auth/2.0/identifier_select"
  });
  return STEAM_ENDPOINT + "?" + params.toString();
}
async function startLogin() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const state = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error } = await admin.from("configkit_steam_login_states").insert({ state, expires_at: expiresAt });
  if (error) return json({ error: "Could not start Steam sign-in. Please try again." }, 500);
  return json({ auth_url: await steamAuthUrl(state) });
}
async function startLink(req: Request) {
  const user = await authenticatedUser(req);
  if (!user) return json({ error: "Sign in to ConfigKit before linking Steam." }, 401);
  const { data: existing, error: existingError } = await admin.from("configkit_steam_accounts").select("steam_id").eq("user_id", user.id).maybeSingle();
  if (existingError) return json({ error: "Could not check your linked Steam account." }, 500);
  if (existing) return json({ error: "A Steam account is already linked. Disconnect it before linking another." }, 409);
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const state = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error: insertError } = await admin.from("configkit_steam_link_states").insert({ state, user_id: user.id, expires_at: expiresAt });
  if (insertError) return json({ error: "Could not start Steam linking. Please try again." }, 500);
  return json({ auth_url: await steamAuthUrl(state) });
}
async function callback(req: Request) {
  const url = new URL(req.url);
  const state = url.searchParams.get("state") || "";
  const stateMatch = await admin.from("configkit_steam_link_states").select("state,user_id,expires_at").eq("state", state).maybeSingle();
  let loginState = false;
  let linkedUserId: string | null = stateMatch.data?.user_id || null;
  let loginStateError: { code?: string } | null = null;
  if (!stateMatch.data && !stateMatch.error && state) {
    const loginMatch = await admin.from("configkit_steam_login_states").select("state,expires_at").eq("state", state).maybeSingle();
    loginStateError = loginMatch.error;
    if (loginMatch.data) loginState = true;
    if (loginMatch.error) console.error("[configkit-steam-link] login state lookup failed", { code: loginMatch.error.code || null });
  }
  const expiresAt = loginState
    ? (await admin.from("configkit_steam_login_states").select("expires_at").eq("state", state).maybeSingle()).data?.expires_at
    : stateMatch.data?.expires_at;
  if (!state || state.length !== 64 || stateMatch.error || loginStateError || (!stateMatch.data && !loginState) || !expiresAt || new Date(expiresAt).getTime() < Date.now()) {
    console.error("[configkit-steam-link] callback rejected: state lookup failed", { hasState: !!state, stateLength: state.length, dbCode: stateMatch.error?.code || loginStateError?.code || null, found: !!stateMatch.data || loginState });
    if (state) {
      await admin.from("configkit_steam_link_states").delete().eq("state", state);
      await admin.from("configkit_steam_login_states").delete().eq("state", state);
    }
    return loginState ? loginRedirect("state-error") : redirect("state-error");
  }
  const p = url.searchParams;
  const get = (key: string) => p.get("openid." + key) || "";
  // Steam may normalize URL encoding in the return_to parameter. Validate
  // its components rather than comparing the serialized URL byte-for-byte.
  let returnToMatches = false;
  const returnToChecks = { parseOk: false, originOk: false, pathOk: false, stateOk: false, queryShapeOk: false };
  try {
    const returnedTo = new URL(get("return_to"));
    returnToChecks.parseOk = true;
    returnToChecks.originOk = returnedTo.origin === new URL(SUPABASE_URL).origin;
    returnToChecks.pathOk = ("/" + returnedTo.pathname.split("/").filter(Boolean).join("/")) === CALLBACK_PATH;
    returnToChecks.stateOk = returnedTo.searchParams.get("state") === state;
    returnToChecks.queryShapeOk = [...returnedTo.searchParams.keys()].length === 1;
    returnToMatches = Object.values(returnToChecks).every(Boolean);
  } catch {
    returnToMatches = false;
  }
  const claimedId = get("claimed_id");
  const identity = get("identity");
  const steamMatch = claimedId.match(/^https:\/\/steamcommunity\.com\/openid\/id\/([0-9]{17})$/);
  const signed = get("signed").split(",");
  if (get("mode") !== "id_res" ||
      get("ns") !== "http://specs.openid.net/auth/2.0" ||
      get("op_endpoint") !== STEAM_ENDPOINT ||
      !returnToMatches ||
      !steamMatch || identity !== claimedId || !get("sig") ||
      !signed.includes("op_endpoint") || !signed.includes("claimed_id") || !signed.includes("identity") || !signed.includes("return_to") || !signed.includes("response_nonce")) {
    console.error("[configkit-steam-link] callback rejected: OpenID assertion fields invalid", {
      modeOk: get("mode") === "id_res",
      namespaceOk: get("ns") === "http://specs.openid.net/auth/2.0",
      endpointOk: get("op_endpoint") === STEAM_ENDPOINT,
      returnToOk: returnToMatches,
      returnToChecks,
      steamIdFormatOk: !!steamMatch,
      identityMatches: identity === claimedId,
      signaturePresent: !!get("sig"),
      signedFieldsPresent: ["op_endpoint", "claimed_id", "identity", "return_to", "response_nonce"].every(field => signed.includes(field))
    });
    await admin.from("configkit_steam_link_states").delete().eq("state", state);
    return redirect("assertion-invalid");
  }
  const nonce = get("response_nonce");
  const nonceDate = Date.parse(nonce.slice(0, 20));
  if (!nonce || !Number.isFinite(nonceDate) || Math.abs(Date.now() - nonceDate) > 5 * 60 * 1000) {
    console.error("[configkit-steam-link] callback rejected: response nonce expired or malformed", { noncePresent: !!nonce, nonceDateValid: Number.isFinite(nonceDate) });
    await admin.from("configkit_steam_link_states").delete().eq("state", state);
    return redirect("nonce-expired");
  }
  const verify = new URLSearchParams();
  p.forEach((value, key) => { if (key.startsWith("openid.")) verify.append(key, value); });
  verify.set("openid.mode", "check_authentication");
  let verificationText = "";
  try {
    const response = await fetch(STEAM_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: verify.toString() });
    if (!response.ok) throw new Error("Steam verification unavailable (" + response.status + ")");
    verificationText = await response.text();
  } catch (error) { console.error("[configkit-steam-link] Steam verification request failed:", error); return redirect("verification-failed"); }
  const verificationFields = Object.fromEntries(verificationText.split(/\r?\n/).map(line => { const i = line.indexOf(":"); return i > 0 ? [line.slice(0, i).trim(), line.slice(i + 1).trim()] : ["", ""]; }).filter(([key]) => key));
  if (verificationFields.is_valid !== "true") {
    console.error("[configkit-steam-link] Steam rejected OpenID assertion", { httpResponseReceived: true, isValid: verificationFields.is_valid || "missing" });
    await admin.from("configkit_steam_link_states").delete().eq("state", state);
    return redirect("steam-rejected");
  }
  const steamId = steamMatch[1];
  const { error: nonceError } = await admin.from("configkit_steam_openid_nonces").insert({ nonce });
  if (nonceError) {
    console.error("[configkit-steam-link] nonce insert failed", { code: nonceError.code || null, message: nonceError.message || null });
    await admin.from("configkit_steam_link_states").delete().eq("state", state);
    if (!loginState) await admin.from("configkit_steam_login_states").delete().eq("state", state);
    return loginState ? loginRedirect("nonce-save-failed") : redirect("nonce-save-failed");
  }
  if (loginState) {
    // Atomically consume the login state so a Steam assertion cannot be replayed
    // or exchanged twice, even if duplicate callbacks arrive concurrently.
    const { data: consumed, error: consumeError } = await admin.from("configkit_steam_login_states")
      .delete().eq("state", state).select("state").maybeSingle();
    if (consumeError || !consumed) return loginRedirect("state-used");
    const { data: linked, error: linkedError } = await admin.from("configkit_steam_accounts")
      .select("user_id").eq("steam_id", steamId).maybeSingle();
    if (linkedError || !linked?.user_id) return loginRedirect("not-linked");
    const { data: userResult, error: userError } = await admin.auth.admin.getUserById(linked.user_id);
    const account = userResult?.user;
    if (userError || !account?.email || !account.email_confirmed_at) {
      console.error("[configkit-steam-link] linked account is not eligible for Steam login", { foundUser: !!account, hasEmail: !!account?.email, emailConfirmed: !!account?.email_confirmed_at });
      return loginRedirect("account-unavailable");
    }
    const { data: magicLink, error: magicLinkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: account.email,
      options: { redirectTo: ALLOWED_ORIGIN + "/login.html" }
    });
    const tokenHash = magicLink?.properties?.hashed_token;
    if (magicLinkError || !tokenHash) {
      console.error("[configkit-steam-link] secure session exchange could not be created", { code: magicLinkError?.status || null });
      return loginRedirect("session-create-failed");
    }
    const target = ALLOWED_ORIGIN + "/login.html#steam_token=" + encodeURIComponent(tokenHash) + "&steam_type=magiclink";
    return new Response(null, { status: 303, headers: { ...corsHeaders, "Location": target, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  const { error: linkError } = await admin.from("configkit_steam_accounts").insert({ steam_id: steamId, user_id: linkedUserId });
  await admin.from("configkit_steam_link_states").delete().eq("state", state);
  if (linkError) {
    console.error("[configkit-steam-link] Steam account insert failed", { code: linkError.code || null, message: linkError.message || null });
    if (linkError.code === "23505") return redirect("already-linked");
    return redirect("account-save-failed");
  }
  return redirect("linked");
}
async function status(req: Request) {
  const user = await authenticatedUser(req);
  if (!user) return json({ error: "Sign in to ConfigKit." }, 401);
  const { data, error } = await admin.from("configkit_steam_accounts").select("steam_id,created_at").eq("user_id", user.id).maybeSingle();
  if (error) return json({ error: "Could not load Steam connection." }, 500);
  return json({ linked: !!data, steam_id: data?.steam_id ?? null, linked_at: data?.created_at ?? null });
}
async function unlink(req: Request) {
  const user = await authenticatedUser(req);
  if (!user) return json({ error: "Sign in to ConfigKit." }, 401);
  const { error } = await admin.from("configkit_steam_accounts").delete().eq("user_id", user.id);
  if (error) return json({ error: "Could not disconnect Steam." }, 500);
  return json({ success: true });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method === "GET") {
    const url = new URL(req.url);
    if (url.searchParams.has("openid.mode")) return await callback(req);
    return json({ error: "Not found." }, 404);
  }
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (req.headers.get("Origin") !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed." }, 403);
  let body: { action?: string };
  try { body = await req.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (body.action === "start") return await startLink(req);
  if (body.action === "start-login") return await startLogin();
  if (body.action === "status") return await status(req);
  if (body.action === "unlink") return await unlink(req);
  return json({ error: "Unknown action." }, 400);
});