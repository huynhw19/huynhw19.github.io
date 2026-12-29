import { createClient } from "npm:@supabase/supabase-js@2.119.2";

// Owner-only control plane; keep the signed-in owner check and JWT verification enabled.
const OWNER_ID = "dc7d85d3-e40c-4002-87ea-8df7f904a3ed";
const PROJECT_REF = "gwhqnqzzlgslwgijkkpt";

// Short-lived in-memory cache for read-only Analytics Logs requests.
const analyticsCache = new Map<string, { expiresAt: number; data: any }>();
const analyticsInflight = new Map<string, Promise<any>>();
const ANALYTICS_CACHE_TTL_MS = 5 * 60 * 1000;
const SITE_ORIGIN = "https://huynhw19.github.io";
const cors = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store, max-age=0" }
  });
}

function safeMessage(value: unknown) {
  const message = value instanceof Error ? value.message : String(value ?? "Request failed");
  return message.replace(/sbp_[A-Za-z0-9_-]+/g, "[redacted token]").slice(0, 800);
}

async function managementRequestUncached(token: string, path: string, init: RequestInit = {}) {
  const response = await fetch("https://api.supabase.com/v1/projects/" + PROJECT_REF + "/" + path, {
    ...init,
    headers: {
      "Authorization": "Bearer " + token,
      ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init.headers || {})
    }
  });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw }; }
  if (!response.ok || data?.error) {
    const status = response.status || 502;
    const detail = data?.message || (typeof data?.error === "string" ? data.error : data?.error?.message) || ("Management API returned HTTP " + status);
    const lowerPath = path.toLowerCase();
    let hint = "";
    if (status === 429) {
      const reset = Number(response.headers.get("X-RateLimit-Reset") || response.headers.get("Retry-After") || 0);
      const wait = Number.isFinite(reset) && reset > 0 ? Math.ceil(reset) : 60;
      hint = " This is temporary Management API rate limiting, not a permissions failure. Wait about " + wait + " seconds before refreshing. ConfigKit spaces out analytics-log requests to reduce bursts.";
    } else if (status === 403 && lowerPath.startsWith("analytics/endpoints/logs")) {
      hint = " The server denied Analytics Logs access (HTTP 403). Check that the token has Analytics logs (read) permission.";
    } else if (status === 403 && (lowerPath === "functions" || lowerPath.startsWith("functions/"))) {
      hint = " This token needs Edge Functions permission. Reading requires Read; publishing/updating requires Read-write.";
    } else if (status === 403 && lowerPath === "secrets") {
      hint = " This token needs Edge Function Secrets permission with Read access to list secret names.";
    } else if (status === 401) {
      hint = " The stored Management API token may have expired or been revoked. Replace it in ConfigKit's secure token connection; do not paste it into chat.";
    }
    const error = new Error("Supabase Management API " + path + " failed (HTTP " + status + "): " + String(detail).slice(0, 500) + hint);
    Object.assign(error, { status, code: "MANAGEMENT_API_HTTP_" + status, path, retryAfter: status === 429 ? (response.headers.get("X-RateLimit-Reset") || response.headers.get("Retry-After") || "60") : null });
    throw error;
  }
  return data;
}

async function managementRequest(token: string, path: string, init: RequestInit = {}) {
  const isAnalyticsRead = /^analytics\/endpoints\/logs(?:\?|$)/i.test(path) && (!init.method || init.method === "GET");
  if (!isAnalyticsRead) return managementRequestUncached(token, path, init);
  const query = path.includes("?") ? new URLSearchParams(path.slice(path.indexOf("?") + 1)) : new URLSearchParams();
  const cacheKey = query.get("sql") || path;
  const cached = analyticsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  const existing = analyticsInflight.get(cacheKey);
  if (existing) return await existing;
  const request = managementRequestUncached(token, path, init).then((data) => {
    analyticsCache.set(cacheKey, { data, expiresAt: Date.now() + ANALYTICS_CACHE_TTL_MS });
    return data;
  }).catch((error) => {
    if (Number((error as any)?.status) === 429 && cached) return cached.data;
    throw error;
  }).finally(() => analyticsInflight.delete(cacheKey));
  analyticsInflight.set(cacheKey, request);
  return await request;
}

async function managementRootRequest(token: string, path: string) {
  const response = await fetch("https://api.supabase.com/v1/" + path, {
    headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" }
  });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw }; }
  if (!response.ok) {
    const status = response.status || 502;
    const error = new Error("Supabase Management API " + path + " failed (HTTP " + status + "): " + String(data?.message || data?.error || "Request failed").slice(0, 500));
    Object.assign(error, { status, code: "MANAGEMENT_API_HTTP_" + status, path });
    throw error;
  }
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const origin = req.headers.get("origin");
  if (origin && origin !== SITE_ORIGIN) return reply(403, { error: "Origin not allowed" });

  const url = Deno.env.get("SUPABASE_URL") || "";
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || "";
  if (!url || !anon || !service) return reply(500, { error: "Owner console server configuration is incomplete." });

  const authHeader = req.headers.get("Authorization") || "";
  const jwt = authHeader.replace(/^Bearer\s+/i, "");
  if (!jwt || jwt === authHeader) return reply(401, { error: "Sign in as the ConfigKit owner first." });

  try {
    const authClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !authData.user?.id) return reply(403, { error: "Sign in with a valid ConfigKit account." });
    const userId = authData.user.id;
    const isOwner = userId === OWNER_ID;

    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false, experimental: { passkey: true } } });
    const ownerClient = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: "Bearer " + jwt } }
    });
    let input: any;
    try { input = await req.json(); } catch { return reply(400, { error: "Invalid JSON request." }); }
    const action = String(input?.action || "");
    const memberOAuthActions = new Set(["oauth_server_status","oauth_studio_list","oauth_app_create","oauth_app_update","oauth_app_delete"]);
    if (!isOwner && !memberOAuthActions.has(action)) return reply(403, { error: "This Supabase administration action is reserved for the ConfigKit owner." });
    const oauthAdminRequest = async (path = "", init: RequestInit = {}) => {
      const headers = new Headers(init.headers || {});
      headers.set("Authorization", "Bearer " + service);
      headers.set("apikey", service);
      if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      const response = await fetch(url + "/auth/v1/admin/oauth/clients" + path, { ...init, headers });
      const raw = await response.text();
      let data: any = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw }; }
      if (!response.ok) {
        const detail = data?.message || data?.error_description || data?.error || ("HTTP " + response.status);
        const error = new Error("Supabase OAuth Admin API failed (HTTP " + response.status + "): " + String(detail).slice(0, 500));
        Object.assign(error, { status: response.status, code: "OAUTH_ADMIN_HTTP_" + response.status });
        throw error;
      }
      return data;
    };
    const oauthDiscovery = async () => {
      const response = await fetch(url + "/.well-known/oauth-authorization-server/auth/v1", { headers: { "Cache-Control": "no-cache" } });
      const raw = await response.text();
      let data: any = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw }; }
      return { ok: response.ok, status: response.status, discovery: response.ok ? data : null, message: response.ok ? null : String(data?.message || data?.error_description || "OAuth server discovery is not available.") };
    };
    const allowedOidcScopes = new Set(["openid", "email", "profile", "phone"]);
    const allowedConfigKitPermissions = new Set([
      "account:email:read","profile:read","mail:read","mail:send","drive:metadata:read",
      "xml:read","xml:write","apps:read","apps:manage","tools:read","tools:manage",
      "forms:read","achievements:read","community:likes:write","community:messages:request"
    ]);
    const httpsUrlOrNull = (value: unknown, label: string) => {
      const textValue = String(value || "").trim();
      if (!textValue) return null;
      let parsed: URL;
      try { parsed = new URL(textValue); } catch { throw new Error(label + " must be a valid HTTPS URL."); }
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.hash || textValue.length > 2048) {
        throw new Error(label + " must be HTTPS and cannot contain credentials or a fragment.");
      }
      return textValue;
    };
    const validateOAuthAppMetadata = (source: any) => {
      const name = String(source?.name || "").trim();
      const description = String(source?.description || "").trim();
      const consentMessage = String(source?.consent_message || "").trim();
      const redirectUris = Array.isArray(source?.redirect_uris) ? [...new Set(source.redirect_uris.map((v: unknown) => String(v || "").trim()).filter(Boolean))] : [];
      const scopes = Array.isArray(source?.scopes) ? [...new Set(source.scopes.map((v: unknown) => String(v || "").trim()))] : [];
      const permissions = Array.isArray(source?.requested_permissions) ? [...new Set(source.requested_permissions.map((v: unknown) => String(v || "").trim()))] : [];
      const environment = String(source?.environment || "production");
      const clientType = String(source?.client_type || "public");
      if (name.length < 2 || name.length > 80) throw new Error("App name must be between 2 and 80 characters.");
      if (description.length > 2000) throw new Error("Description must be 2,000 characters or fewer.");
      if (consentMessage.length < 20 || consentMessage.length > 1200) throw new Error("Consent message must be between 20 and 1,200 characters.");
      if (!redirectUris.length || redirectUris.length > 10) throw new Error("Add between 1 and 10 exact redirect URIs.");
      for (const uri of redirectUris) {
        let parsed: URL;
        try { parsed = new URL(uri); } catch { throw new Error("Every redirect URI must be a complete HTTPS URL."); }
        if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.hash || uri.includes("*") || uri.length > 2048) {
          throw new Error("Redirect URIs must be exact HTTPS URLs without wildcards, credentials or fragments.");
        }
      }
      if (!scopes.length || scopes.length > 4 || scopes.some((v: string) => !allowedOidcScopes.has(v))) throw new Error("Choose one to four supported OIDC scopes: openid, email, profile and phone.");
      if (permissions.length > 15 || permissions.some((v: string) => !allowedConfigKitPermissions.has(v))) throw new Error("One or more ConfigKit permissions are unsupported.");
      if (!["public","confidential"].includes(clientType)) throw new Error("Choose a public or confidential client.");
      if (!["development","staging","production"].includes(environment)) throw new Error("Choose a valid environment.");
      return {
        name, description, consent_message: consentMessage, redirect_uris: redirectUris, scopes,
        requested_permissions: permissions, environment, client_type: clientType,
        homepage_url: httpsUrlOrNull(source?.homepage_url, "Homepage"),
        logo_url: httpsUrlOrNull(source?.logo_url, "Logo URL"),
        privacy_url: httpsUrlOrNull(source?.privacy_url, "Privacy URL"),
        terms_url: httpsUrlOrNull(source?.terms_url, "Terms URL")
      };
    };

    if (action === "oauth_server_status") {
      const state = await oauthDiscovery();
      return reply(200, {
        success: true, enabled: state.ok, http_status: state.status,
        authorization_url: state.discovery?.authorization_endpoint || null,
        token_url: state.discovery?.token_endpoint || null,
        userinfo_url: state.discovery?.userinfo_endpoint || null,
        jwks_uri: state.discovery?.jwks_uri || null,
        issuer: state.discovery?.issuer || null,
        expected_consent_path: "/oauth-consent.html",
        dynamic_registration: false,
        detail: state.ok ? "Supabase OAuth discovery is responding." : state.message
      });
    }

    if (action === "oauth_studio_list") {
      const state = await oauthDiscovery();
      const { data: apps, error: appError } = await admin.from("configkit_oauth_apps")
        .select("id,name,description,homepage_url,client_id,provider_client_id,client_type,status,redirect_uris,scopes,requested_permissions,consent_message,logo_url,privacy_url,terms_url,environment,studio_managed,provider_secret_vault_id,created_at,updated_at")
        .eq("owner_id", userId).order("created_at", { ascending: false }).limit(200);
      if (appError) throw appError;
      let clients: any[] = [];
      let clientError: string | null = null;
      if (state.ok && isOwner) {
        try {
          const listed = await oauthAdminRequest("", { method: "GET" });
          clients = Array.isArray(listed) ? listed : (Array.isArray(listed?.clients) ? listed.clients : Array.isArray(listed?.data) ? listed.data : []);
        } catch (error) { clientError = safeMessage(error); }
      }
      const safeApps = (apps || []).map((app: any) => ({
        ...app, secret_available: !!app.provider_secret_vault_id, provider_secret_vault_id: undefined
      }));
      return reply(200, { success: true, server_enabled: state.ok, server_status: state.status, apps: safeApps, clients, client_error: clientError });
    }

    if (action === "oauth_app_create") {
      const state = await oauthDiscovery();
      if (!state.ok) return reply(409, { success: false, error: "Supabase OAuth Server beta is not enabled yet. Enable it from OAuth App Studio before registering clients." });
      const app = validateOAuthAppMetadata(input);
      if (!isOwner && app.client_type === "confidential") return reply(403, { error: "Confidential client secrets remain owner-managed. ConfigKit account members can create secure public PKCE clients." });
      const created = await oauthAdminRequest("", {
        method: "POST",
        body: JSON.stringify({
          name: app.name,
          redirect_uris: app.redirect_uris,
          client_type: app.client_type,
          token_endpoint_auth_method: app.client_type === "public" ? "none" : "client_secret_basic"
        })
      });
      const providerClientId = String(created?.client_id || created?.id || "");
      const clientSecret = String(created?.client_secret || "");
      if (!providerClientId) throw new Error("Supabase created no client ID. Refresh the app list before retrying.");
      let appRow: any = null;
      let secretId: string | null = null;
      try {
        const { data: inserted, error: insertError } = await admin.from("configkit_oauth_apps").insert({
          owner_id: userId, name: app.name, description: app.description,
          homepage_url: app.homepage_url, redirect_uris: app.redirect_uris,
          scopes: app.scopes, requested_permissions: app.requested_permissions,
          status: "approved", provider_client_id: providerClientId, client_type: app.client_type,
          provider_secret_vault_id: null, consent_message: app.consent_message,
          logo_url: app.logo_url, privacy_url: app.privacy_url, terms_url: app.terms_url,
          environment: app.environment, studio_managed: true
        }).select("id,name,provider_client_id,client_type").single();
        if (insertError) throw insertError;
        appRow = inserted;
        if (app.client_type === "confidential") {
          if (clientSecret.length < 16) throw new Error("Supabase did not return a confidential client secret. Delete this client and create it again as a public client if appropriate.");
          const stored = await admin.rpc("store_oauth_client_secret", { p_secret: clientSecret, p_name: "ConfigKit OAuth client " + app.name });
          if (stored.error || !stored.data) throw stored.error || new Error("The client secret could not be stored in Supabase Vault.");
          secretId = String(stored.data);
          const { error: linkError } = await admin.from("configkit_oauth_apps").update({ provider_secret_vault_id: secretId, updated_at: new Date().toISOString() }).eq("id", appRow.id).eq("owner_id", userId);
          if (linkError) throw linkError;
        }
      } catch (error) {
        if (appRow?.id && secretId) {
          await admin.from("configkit_oauth_apps").update({ provider_secret_vault_id: secretId }).eq("id", appRow.id).eq("owner_id", userId);
          await admin.rpc("delete_oauth_client_secret", { p_app_id: appRow.id, p_secret_id: secretId });
        }
        if (appRow?.id) await admin.from("configkit_oauth_apps").delete().eq("id", appRow.id).eq("owner_id", userId);
        try { await oauthAdminRequest("/" + encodeURIComponent(providerClientId), { method: "DELETE" }); } catch { /* Preserve the original error; report the orphaned client to the owner. */ }
        throw new Error("OAuth app setup did not finish cleanly. " + safeMessage(error) + " The new provider client was rolled back where possible; refresh the list to verify.");
      }
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: userId, action: "create_oauth_app", entity_type: "oauth_app",
        entity_id: appRow.id, note: "Owner created an OAuth Server beta client through ConfigKit OAuth App Studio",
        after_data: { provider_client_id: providerClientId, client_type: app.client_type, environment: app.environment }
      });
      return reply(200, {
        success: true, app: { id: appRow.id, name: app.name, provider_client_id: providerClientId, client_type: app.client_type },
        client_secret: app.client_type === "confidential" ? clientSecret : null,
        secret_shown_once: app.client_type === "confidential",
        audit_logged: !auditError
      });
    }

    if (action === "oauth_app_update") {
      const id = String(input?.id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply(400, { error: "Invalid app record ID." });
      const { data: existing, error: findError } = await admin.from("configkit_oauth_apps").select("id,name,provider_client_id,studio_managed").eq("id", id).eq("owner_id", userId).maybeSingle();
      if (findError || !existing) return reply(404, { error: "OAuth app record not found." });
      if (existing.studio_managed !== true) return reply(403, { error: "This app was registered outside OAuth App Studio. Its metadata is read-only here." });
      const description = String(input?.description || "").trim();
      const consentMessage = String(input?.consent_message || "").trim();
      const scopes = Array.isArray(input?.scopes) ? [...new Set(input.scopes.map((v: unknown) => String(v || "").trim()))] : [];
      const permissions = Array.isArray(input?.requested_permissions) ? [...new Set(input.requested_permissions.map((v: unknown) => String(v || "").trim()))] : [];
      const environment = String(input?.environment || "production");
      if (description.length > 2000 || consentMessage.length < 20 || consentMessage.length > 1200) return reply(400, { error: "Description or consent message is outside the permitted length." });
      if (!scopes.length || scopes.length > 4 || scopes.some((v: string) => !allowedOidcScopes.has(v))) return reply(400, { error: "Choose supported OIDC scopes." });
      if (permissions.length > 15 || permissions.some((v: string) => !allowedConfigKitPermissions.has(v))) return reply(400, { error: "One or more ConfigKit permissions are unsupported." });
      if (!["development","staging","production"].includes(environment)) return reply(400, { error: "Choose a valid environment." });
      const patch = {
        description, consent_message: consentMessage,
        homepage_url: httpsUrlOrNull(input?.homepage_url, "Homepage"),
        logo_url: httpsUrlOrNull(input?.logo_url, "Logo URL"),
        privacy_url: httpsUrlOrNull(input?.privacy_url, "Privacy URL"),
        terms_url: httpsUrlOrNull(input?.terms_url, "Terms URL"),
        scopes, requested_permissions: permissions, environment, updated_at: new Date().toISOString()
      };
      const { data: updated, error: updateError } = await admin.from("configkit_oauth_apps").update(patch).eq("id", id).eq("owner_id", userId).eq("studio_managed", true).select("id,name,provider_client_id,updated_at").single();
      if (updateError) throw updateError;
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: userId, action: "update_oauth_app", entity_type: "oauth_app",
        entity_id: id, note: "Owner updated OAuth consent metadata in ConfigKit OAuth App Studio",
        after_data: { fields: Object.keys(patch) }
      });
      return reply(200, { success: true, app: updated, audit_logged: !auditError });
    }

    if (action === "oauth_app_delete") {
      const id = String(input?.id || "");
      const confirmation = String(input?.confirm_client_id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply(400, { error: "Invalid app record ID." });
      const { data: existing, error: findError } = await admin.from("configkit_oauth_apps").select("id,name,provider_client_id,provider_secret_vault_id,studio_managed").eq("id", id).eq("owner_id", userId).maybeSingle();
      if (findError || !existing) return reply(404, { error: "OAuth app record not found." });
      if (existing.studio_managed !== true) return reply(403, { error: "Apps registered outside OAuth App Studio are protected from deletion here." });
      const providerClientId = String(existing.provider_client_id || "");
      if (!providerClientId || confirmation !== providerClientId) return reply(400, { error: "Type the exact OAuth client ID to confirm deletion." });
      await oauthAdminRequest("/" + encodeURIComponent(providerClientId), { method: "DELETE" });
      if (existing.provider_secret_vault_id) {
        const { error: secretDeleteError } = await admin.rpc("delete_oauth_client_secret", { p_app_id: id, p_secret_id: existing.provider_secret_vault_id });
        if (secretDeleteError) throw secretDeleteError;
      }
      const { error: deleteError } = await admin.from("configkit_oauth_apps").delete().eq("id", id).eq("owner_id", userId).eq("studio_managed", true);
      if (deleteError) throw deleteError;
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: userId, action: "delete_oauth_app", entity_type: "oauth_app",
        entity_id: id, note: "Owner deleted an OAuth Server beta client from ConfigKit OAuth App Studio",
        before_data: { provider_client_id: providerClientId, client_type: existing.client_type || null }
      });
      return reply(200, { success: true, deleted: true, name: existing.name, provider_client_id: providerClientId, audit_logged: !auditError });
    }


    // Read-only safety posture check: verifies the current owner session and whether a
    // Management API token is stored, without returning the token or calling the Management API.
    if (action === "security_posture") {
      const { data: storedToken, error: tokenError } = await admin.rpc("configkit_owner_console_get_management_token");
      if (tokenError) throw tokenError;
      return reply(200, {
        success: true,
        checks: [
          { id: "owner_identity", status: "pass", detail: "Supabase Auth verified the signed-in owner." },
          { id: "jwt_validation", status: "pass", detail: "The request passed the Edge Function JWT validation and owner identity check." },
          { id: "origin", status: origin === SITE_ORIGIN ? "pass" : "warning", detail: origin === SITE_ORIGIN ? "Request origin matches the ConfigKit site." : "Origin was not supplied or did not match the ConfigKit site." },
          { id: "server_secrets", status: service ? "pass" : "fail", detail: service ? "Required server-side Supabase credential is configured; its value was not exposed." : "Required server-side credential is missing." },
          { id: "management_token", status: storedToken ? "pass" : "warning", detail: storedToken ? "A Management API token is stored in Vault. Its validity and scopes were not tested." : "No Management API token was found in Vault." }
        ],
        management_api_called: false,
        mutations_performed: false,
        secrets_returned: false
      });
    }

    if (action === "vault_list") {
      const { data, error } = await ownerClient.rpc("configkit_owner_secret_vault_list");
      if (error) throw error;
      return reply(200, { success: true, secrets: data || [] });
    }

    if (action === "vault_get") {
      const name = String(input?.name || "").trim().toUpperCase();
      const { data, error } = await ownerClient.rpc("configkit_owner_secret_vault_get", { p_name: name });
      if (error) throw error;
      return reply(200, { success: true, secret: data });
    }

    if (action === "vault_save") {
      const name = String(input?.name || "").trim().toUpperCase();
      const value = String(input?.value || "");
      const description = String(input?.description || "").trim().slice(0, 240);
      const { error } = await ownerClient.rpc("configkit_owner_secret_vault_save", {
        p_name: name, p_value: value, p_description: description
      });
      if (error) throw error;
      return reply(200, { success: true, name });
    }

    if (action === "vault_delete") {
      const name = String(input?.name || "").trim().toUpperCase();
      const { data, error } = await ownerClient.rpc("configkit_owner_secret_vault_delete", { p_name: name });
      if (error) throw error;
      return reply(200, { success: true, deleted: !!data, name });
    }

    if (action === "status") {
      const { data, error } = await admin.rpc("configkit_owner_console_get_management_token");
      if (error) throw error;
      return reply(200, { success: true, connected: !!data });
    }

    if (action === "save_management_token") {
      const token = String(input?.token || "").trim();
      if (!token.startsWith("sbp_") || token.length < 30) return reply(400, { error: "That does not look like a Supabase personal access token." });
      const { error } = await admin.rpc("configkit_owner_console_store_management_token", { p_token: token });
      if (error) throw error;
      return reply(200, { success: true, connected: true });
    }

    if (action === "remove_management_token") {
      const { error } = await admin.rpc("configkit_owner_console_delete_management_token");
      if (error) throw error;
      return reply(200, { success: true, connected: false });
    }

    if (action === "send_magic_link" || action === "send_password_reset") {
      const userId = String(input?.user_id || "").trim();
      const requestedEmail = String(input?.email || "").trim().toLowerCase();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return reply(400, { error: "Invalid user ID." });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestedEmail)) return reply(400, { error: "A valid account email is required." });
      const { data: targetData, error: targetError } = await admin.auth.admin.getUserById(userId);
      const target = targetData?.user;
      if (targetError || !target) return reply(404, { error: "The selected account could not be found." });
      const actualEmail = String(target.email || "").trim().toLowerCase();
      if (!actualEmail || actualEmail !== requestedEmail) return reply(409, { error: "The selected email no longer matches this account. Refresh the user list and try again." });
      if (!target.email_confirmed_at) return reply(403, { error: "This account's email address is not confirmed. No email was sent." });
      const deliveryClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
      if (action === "send_magic_link") {
        const { error } = await deliveryClient.auth.signInWithOtp({
          email: actualEmail,
          options: { shouldCreateUser: false, emailRedirectTo: SITE_ORIGIN + "/dashboard.html" }
        });
        if (error) throw new Error("Supabase could not send the magic sign-in email: " + safeMessage(error));
        return reply(200, { success: true, action: "magic_link_sent", user_id: userId });
      }
      const { error } = await deliveryClient.auth.resetPasswordForEmail(actualEmail, {
        redirectTo: SITE_ORIGIN + "/reset-password.html"
      });
      if (error) throw new Error("Supabase could not send the password-reset email: " + safeMessage(error));
      return reply(200, { success: true, action: "password_reset_sent", user_id: userId });
    }

    if (action === "users") {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (error) throw error;
      const users = (data.users || []).map((u: any) => ({
        id: u.id,
        email: u.email || "",
        phone: u.phone || "",
        providers: [...new Set([...(u.identities || []).map((i: any) => i.provider).filter(Boolean), u.app_metadata?.provider].filter(Boolean))],
        identities: (u.identities || []).map((i: any) => ({
          identity_id: i.identity_id || null,
          provider: i.provider || null,
          identity_data: {
            email: i.identity_data?.email || null,
            sub: i.identity_data?.sub || null,
            full_name: i.identity_data?.full_name || null,
            name: i.identity_data?.name || null,
            user_name: i.identity_data?.user_name || null,
            preferred_username: i.identity_data?.preferred_username || null,
            avatar_url: i.identity_data?.avatar_url || null
          },
          created_at: i.created_at || null,
          last_sign_in_at: i.last_sign_in_at || null
        })),
        created_at: u.created_at || null,
        last_sign_in_at: u.last_sign_in_at || null,
        email_confirmed_at: u.email_confirmed_at || null,
        banned_until: u.banned_until || null,
        user_metadata: u.user_metadata || {},
        app_metadata: u.app_metadata || {}
      }));
      return reply(200, { success: true, users, total: users.length, truncated: users.length === 1000 });
    }

    if (action === "user_security_methods" || action === "user_security_delete_passkey" || action === "user_security_delete_factor") {
      const userId = String(input?.user_id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return reply(400, { error: "Invalid user ID." });
      if (userId === OWNER_ID) return reply(403, { error: "The protected owner account's security methods must be managed from its own Account Settings page." });
      const { data: target, error: targetError } = await admin.auth.admin.getUserById(userId);
      if (targetError || !target.user) return reply(404, { error: "User not found." });
      if (action === "user_security_methods") {
        const [passkeyResult, factorResult] = await Promise.all([
          admin.auth.admin.passkey.listPasskeys({ userId }),
          admin.auth.admin.mfa.listFactors({ userId })
        ]);
        if (passkeyResult.error) throw new Error("Supabase Auth passkey list failed: " + safeMessage(passkeyResult.error));
        if (factorResult.error) throw new Error("Supabase Auth MFA list failed: " + safeMessage(factorResult.error));
        const passkeyData: any = passkeyResult.data || [];
        const factorData: any = factorResult.data || {};
        const passkeys = (Array.isArray(passkeyData) ? passkeyData : passkeyData?.passkeys || []).map((p: any) => ({
          id: p.id || p.passkey_id || "",
          friendly_name: p.friendly_name || p.name || "Passkey",
          created_at: p.created_at || null,
          last_used_at: p.last_used_at || p.last_used || null
        })).filter((p: any) => p.id);
        const factors = (Array.isArray(factorData) ? factorData : factorData?.factors || []).map((f: any) => ({
          id: f.id || "",
          factor_type: f.factor_type || f.type || "unknown",
          friendly_name: f.friendly_name || "",
          status: f.status || "unknown",
          created_at: f.created_at || null
        })).filter((f: any) => f.id);
        return reply(200, { success: true, user_id: userId, passkeys, factors });
      }
      const passkeyId = String(input?.passkey_id || "");
      const factorId = String(input?.factor_id || "");
      const itemId = action === "user_security_delete_passkey" ? passkeyId : factorId;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(itemId)) return reply(400, { error: "Invalid security method ID." });
      const kind = action === "user_security_delete_passkey" ? "passkeys" : "factors";
      if (kind === "passkeys") {
        const { error } = await admin.auth.admin.passkey.deletePasskey({ userId, passkeyId: itemId });
        if (error) throw new Error("Supabase Auth could not remove the passkey: " + safeMessage(error));
      } else {
        const { error } = await admin.auth.admin.mfa.deleteFactor({ userId, id: itemId });
        if (error) throw new Error("Supabase Auth could not remove the MFA factor: " + safeMessage(error));
      }
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: OWNER_ID,
        action: kind === "passkeys" ? "owner_revoke_user_passkey" : "owner_remove_user_mfa_factor",
        entity_type: "user",
        entity_id: userId,
        note: "Owner removed a user's " + (kind === "passkeys" ? "passkey" : "MFA factor") + " from Supabase Control",
        after_data: { method_id: itemId }
      });
      if (auditError) throw auditError;
      return reply(200, { success: true, user_id: userId, removed_id: itemId });
    }

    if (action === "update_user") {
      const userId = String(input?.user_id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return reply(400, { error: "Invalid user ID." });
      if (userId === OWNER_ID) return reply(403, { error: "Manage the protected owner account through its dedicated account settings." });
      const { data: before, error: beforeError } = await admin.auth.admin.getUserById(userId);
      if (beforeError || !before.user) return reply(404, { error: "User not found." });
      const patch: Record<string, unknown> = {};
      if (Object.prototype.hasOwnProperty.call(input, "email")) {
        const email = String(input.email || "").trim();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: "Enter a valid email address." });
        if (email) patch.email = email;
      }
      if (Object.prototype.hasOwnProperty.call(input, "phone")) {
        const phone = String(input.phone || "").trim();
        if (phone && !/^\+?[0-9 ()-]{7,24}$/.test(phone)) return reply(400, { error: "Enter a valid phone number or leave it blank." });
        if (phone) patch.phone = phone;
      }
      if (Object.prototype.hasOwnProperty.call(input, "user_metadata")) {
        const metadata = input.user_metadata;
        if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return reply(400, { error: "User metadata must be a JSON object." });
        if (JSON.stringify(metadata).length > 12000) return reply(400, { error: "User metadata is too large (12 KB maximum)." });
        patch.user_metadata = metadata;
      }
      if (!Object.keys(patch).length) return reply(400, { error: "No account changes were provided." });
      const { data: updated, error: updateError } = await admin.auth.admin.updateUserById(userId, patch);
      if (updateError) throw updateError;
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: OWNER_ID,
        action: "owner_update_auth_user",
        entity_type: "user",
        entity_id: userId,
        note: "Owner updated basic Auth account details from Supabase Control",
        before_data: { changed_fields: Object.keys(patch) },
        after_data: { changed_fields: Object.keys(patch), email_confirmation_required: !!patch.email }
      });
      if (auditError) throw auditError;
      return reply(200, { success: true, user_id: userId, user: { id: updated.user?.id, email: updated.user?.email, phone: updated.user?.phone } });
    }

    if (action === "delete_user") {
      const userId = String(input?.user_id || "");
      const confirmation = String(input?.confirm_user_id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return reply(400, { error: "Invalid user ID." });
      if (userId === OWNER_ID) return reply(403, { error: "The ConfigKit owner account cannot be deleted." });
      if (confirmation !== userId) return reply(400, { error: "The confirmation UID did not match. No account was deleted." });
      const { data: before, error: beforeError } = await admin.auth.admin.getUserById(userId);
      if (beforeError || !before.user) return reply(404, { error: "User not found." });
      const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
      if (deleteError) throw deleteError;
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: OWNER_ID,
        action: "owner_delete_auth_user",
        entity_type: "user",
        entity_id: userId,
        note: "Owner permanently deleted an Auth account from Supabase Control",
        before_data: { account_existed: true }
      });
      if (auditError) throw auditError;
      return reply(200, { success: true, user_id: userId, deleted: true });
    }

    if (action === "ban_user" || action === "unban_user") {
      const userId = String(input?.user_id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) return reply(400, { error: "Invalid user ID." });
      if (userId === OWNER_ID) return reply(403, { error: "The ConfigKit owner account cannot be banned here." });
      const { data: before, error: beforeError } = await admin.auth.admin.getUserById(userId);
      if (beforeError || !before.user) return reply(404, { error: "User not found." });
      const duration = action === "ban_user" ? "876000h" : "none";
      const { data: updated, error: updateError } = await admin.auth.admin.updateUserById(userId, { ban_duration: duration });
      if (updateError) throw updateError;
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: OWNER_ID,
        action: action === "ban_user" ? "owner_ban_user" : "owner_unban_user",
        entity_type: "user",
        entity_id: userId,
        note: "Owner action from Supabase Auth & Edge Functions console",
        before_data: { banned_until: before.user.banned_until || null },
        after_data: { banned_until: updated.user?.banned_until || null }
      });
      if (auditError) throw auditError;
      return reply(200, { success: true, user_id: userId, banned_until: updated.user?.banned_until || null });
    }

    if (action === "auth_client_configs") {
      const { data, error } = await admin.from("configkit_auth_client_configs")
        .select("id,name,description,project_url,publishable_key,client_variable,auth_options,created_at,updated_at")
        .eq("owner_id", userId).order("updated_at", { ascending: false }).limit(100);
      if (error) throw error;
      return reply(200, { success: true, configs: data || [] });
    }

    if (action === "auth_client_config_create" || action === "auth_client_config_update") {
      const id = String(input?.id || "").trim();
      const name = String(input?.name || "").trim();
      const description = String(input?.description || "").trim().slice(0, 240);
      const projectUrl = String(input?.project_url || "").trim();
      const publishableKey = String(input?.publishable_key || "").trim();
      const clientVariable = String(input?.client_variable || "supabase").trim();
      const options = input?.auth_options;
      if (!name || name.length > 80) return reply(400, { error: "Configuration name must be 1–80 characters." });
      if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(projectUrl)) return reply(400, { error: "Enter a valid Supabase project URL." });
      if (!publishableKey || publishableKey.length > 500 || /^service[_-]?role/i.test(publishableKey) || /^sb_secret_/i.test(publishableKey)) return reply(400, { error: "Only a publishable or legacy anon key is allowed. Secret keys are blocked." });
      if (!/^[A-Za-z_$][A-Za-z0-9_$]{0,39}$/.test(clientVariable)) return reply(400, { error: "Client variable must be a valid JavaScript identifier." });
      if (!options || typeof options !== "object" || Array.isArray(options)) return reply(400, { error: "Auth options must be a JSON object." });
      const safeOptions = {
        persistSession: options.persistSession !== false,
        autoRefreshToken: options.autoRefreshToken !== false,
        detectSessionInUrl: options.detectSessionInUrl !== false,
        storage: options.storage === "sessionStorage" ? "sessionStorage" : "localStorage",
        flowType: options.flowType === "implicit" ? "implicit" : "pkce"
      };
      const record = {
        owner_id: OWNER_ID, name, description, project_url: projectUrl,
        publishable_key: publishableKey, client_variable: clientVariable, auth_options: safeOptions,
        updated_at: new Date().toISOString()
      };
      let saved: any;
      if (action === "auth_client_config_create") {
        const { data, error } = await admin.from("configkit_auth_client_configs")
          .insert(record).select("id,name,description,project_url,publishable_key,client_variable,auth_options,created_at,updated_at").single();
        if (error) throw error;
        saved = data;
      } else {
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply(400, { error: "Invalid configuration ID." });
        const { data, error } = await admin.from("configkit_auth_client_configs")
          .update({ name, description, project_url: projectUrl, publishable_key: publishableKey, client_variable: clientVariable, auth_options: safeOptions, updated_at: new Date().toISOString() })
          .eq("id", id).eq("owner_id", userId)
          .select("id,name,description,project_url,publishable_key,client_variable,auth_options,created_at,updated_at").maybeSingle();
        if (error) throw error;
        if (!data) return reply(404, { error: "Configuration not found. Refresh the list and try again." });
        saved = data;
      }
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: OWNER_ID,
        action: action === "auth_client_config_create" ? "owner_create_auth_client_config" : "owner_update_auth_client_config",
        entity_type: "auth_client_config",
        entity_id: saved.id,
        note: "Owner saved a Supabase Auth client configuration in ConfigKit Supabase Control",
        after_data: { name: saved.name, project_url: saved.project_url, client_variable: saved.client_variable, auth_options: saved.auth_options }
      });
      if (auditError) throw auditError;
      return reply(200, { success: true, config: saved });
    }

    if (action === "auth_client_config_delete") {
      const id = String(input?.id || "").trim();
      const confirmName = String(input?.confirm_name || "").trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply(400, { error: "Invalid configuration ID." });
      const { data: existing, error: readError } = await admin.from("configkit_auth_client_configs")
        .select("id,name,project_url").eq("id", id).eq("owner_id", userId).maybeSingle();
      if (readError) throw readError;
      if (!existing) return reply(404, { error: "Configuration not found." });
      if (confirmName !== existing.name) return reply(400, { error: "Type the exact configuration name to confirm deletion. Nothing was deleted." });
      const { error } = await admin.from("configkit_auth_client_configs").delete().eq("id", id).eq("owner_id", userId);
      if (error) throw error;
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: OWNER_ID, action: "owner_delete_auth_client_config",
        entity_type: "auth_client_config", entity_id: id,
        note: "Owner deleted a Supabase Auth client configuration from ConfigKit Supabase Control",
        before_data: { name: existing.name, project_url: existing.project_url }
      });
      if (auditError) throw auditError;
      return reply(200, { success: true, deleted: true, id });
    }

    if (action === "oauth_apps") {
      const { data, error } = await admin.from("configkit_oauth_apps")
        .select("id,name,description,client_id,provider_client_id,client_type,status,redirect_uris,scopes,provider_secret_vault_id,created_at,updated_at")
        .eq("owner_id", userId).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return reply(200, { success: true, apps: (data || []).map((app: any) => ({ ...app, secret_available: !!app.provider_secret_vault_id, provider_secret_vault_id: undefined })) });
    }

    if (action === "reveal_oauth_secret") {
      const secretId = String(input?.secret_id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(secretId)) return reply(400, { error: "Invalid secret reference." });
      const { data: app, error: appError } = await admin.from("configkit_oauth_apps").select("id").eq("owner_id", userId).eq("provider_secret_vault_id", secretId).maybeSingle();
      if (appError || !app) return reply(404, { error: "OAuth secret not found for an owner-managed app." });
      const { data, error } = await admin.rpc("configkit_owner_console_get_oauth_secret", { p_secret_id: secretId });
      if (error) throw error;
      if (!data) return reply(404, { error: "No stored secret was found." });
      return reply(200, { success: true, secret: data });
    }

    if (action === "reveal_oauth_provider_secret") {
      const provider = String(input?.provider || "").trim().toLowerCase();
      const allowed = new Set(["apple","azure","bitbucket","discord","facebook","figma","github","gitlab","google","kakao","keycloak","linkedin_oidc","notion","slack","slack_oidc","spotify","twitch","twitter","x","workos","zoom"]);
      if (!allowed.has(provider)) return reply(400, { error: "Unsupported OAuth provider." });
      const { data: pat, error: patError } = await admin.rpc("configkit_owner_console_get_management_token");
      if (patError) throw patError;
      if (!pat) return reply(409, { error: "Connect a scoped Supabase Management API token first." });
      const config = await managementRequest(pat, "config/auth");
      const secret = String(config["external_" + provider + "_secret"] || "");
      if (!secret) return reply(404, { error: "No client secret is configured for this provider." });
      return reply(200, { success: true, secret });
    }

    const { data: pat, error: patError } = await admin.rpc("configkit_owner_console_get_management_token");
    if (patError) throw patError;
    if (!pat) return reply(409, { error: "Connect a scoped Supabase Management API token first." });

    if (action === "oauth_server_enable") {
      if (String(input?.confirm_phrase || "") !== "ENABLE OAUTH SERVER") return reply(400, { error: "Type ENABLE OAUTH SERVER to confirm. No Auth setting was changed." });
      const path = "/oauth-consent.html";
      await managementRequest(pat, "config/auth", {
        method: "PATCH",
        body: JSON.stringify({
          oauth_server_enabled: true,
          oauth_server_authorization_path: path,
          oauth_server_allow_dynamic_registration: false
        })
      });
      const config = await managementRequest(pat, "config/auth");
      const enabled = config.oauth_server_enabled === true;
      const savedPath = String(config.oauth_server_authorization_path || "");
      const state = await oauthDiscovery();
      if (!enabled || savedPath !== path || !state.ok) {
        return reply(502, {
          success: false,
          error: "Supabase accepted the configuration request, but the OAuth Server beta could not be fully verified. Check Authentication > OAuth Server before registering clients.",
          enabled, authorization_path: savedPath || null, discovery_status: state.status
        });
      }
      return reply(200, {
        success: true, enabled: true, authorization_path: savedPath,
        dynamic_registration: config.oauth_server_allow_dynamic_registration === true,
        authorization_url: state.discovery?.authorization_endpoint || null,
        token_url: state.discovery?.token_endpoint || null,
        issuer: state.discovery?.issuer || null
      });
    }

    if (action === "management_diagnostics") {
      const checks = await Promise.all([
        (async () => {
          try {
            const result = await managementRequest(pat, "functions");
            const items = Array.isArray(result) ? result : result?.functions || [];
            return { id: "edge_functions_read", label: "Edge Functions — Read", status: "available", detail: "Supabase returned " + items.length + " function(s)." };
          } catch (error) {
            const status = Number((error as any)?.status);
            return { id: "edge_functions_read", label: "Edge Functions — Read", status: status === 403 ? "permission_missing" : "error", detail: safeMessage(error) };
          }
        })(),
        (async () => {
          try {
            const result = await managementRequest(pat, "secrets");
            const items = Array.isArray(result) ? result : [];
            return { id: "edge_function_secrets_read", label: "Edge Function Secrets — Read", status: "available", detail: "Supabase returned " + items.length + " secret name(s). Values are not exposed." };
          } catch (error) {
            const status = Number((error as any)?.status);
            return { id: "edge_function_secrets_read", label: "Edge Function Secrets — Read", status: status === 403 ? "permission_missing" : "error", detail: safeMessage(error) };
          }
        })()
      ]);
      checks.push({
        id: "edge_functions_write",
        label: "Edge Functions — Read-write",
        status: "not_tested",
        detail: "Not tested: the diagnostic is intentionally read-only. Successful list/read requests do not prove or disprove write access. The actual publish/update response is the authoritative permission check."
      });
      return reply(200, {
        success: true,
        checks,
        publish_permission: "Read checks passed where shown. Write access has not been tested; this diagnostic does not publish, update or delete anything. Do not change a full-access token based on this message alone. A real publish/update will confirm write access and surface Supabase's exact response."
      });
    }

    const authHookTypes = ["before_user_created","after_user_created","custom_access_token","send_email","send_sms","mfa_verification_attempt","password_verification_attempt"];
    const authHookField = (type: string, field: string) => "hook_" + type + "_" + field;
    if (action === "auth_hooks" || action === "save_auth_hook" || action === "delete_auth_hook") {
      const config = await managementRequest(pat, "config/auth");
      if (action === "auth_hooks") {
        const hooks = authHookTypes.map((type) => ({
          type,
          enabled: config[authHookField(type, "enabled")] === true,
          uri: String(config[authHookField(type, "uri")] || ""),
          secret_configured: !!String(config[authHookField(type, "secrets")] || "").trim()
        }));
        return reply(200, { success: true, hooks });
      }
      const type = String(input?.hook_type || "");
      if (!authHookTypes.includes(type)) return reply(400, { error: "Unsupported Auth Hook type." });
      const prefix = "hook_" + type + "_";
      if (action === "delete_auth_hook") {
        await managementRequest(pat, "config/auth", { method: "PATCH", body: JSON.stringify({
          [prefix + "enabled"]: false, [prefix + "uri"]: "", [prefix + "secrets"]: ""
        }) });
        return reply(200, { success: true, type, enabled: false });
      }
      const enabled = input?.enabled === true;
      const uri = String(input?.uri || "").trim();
      if (enabled) {
        let parsed: URL;
        try { parsed = new URL(uri); } catch { return reply(400, { error: "Enter a valid HTTPS or pg-functions hook URI." }); }
        if (parsed.protocol !== "https:" && !uri.startsWith("pg-functions://")) return reply(400, { error: "Auth Hook endpoints must use HTTPS or the pg-functions:// scheme." });
        if (uri.length > 2048) return reply(400, { error: "Auth Hook URI is too long." });
        if (parsed.protocol === "https:" && (parsed.username || parsed.password || parsed.hash)) return reply(400, { error: "Hook URI cannot contain credentials or a URL fragment." });
        const secret = String(config[authHookField(type, "secrets")] || "").trim();
        if (parsed.protocol === "https:" && !secret) return reply(409, { error: "This HTTP Auth Hook has no signing secret configured. Configure a Standard Webhooks signing secret in Supabase before enabling it." });
      }
      await managementRequest(pat, "config/auth", { method: "PATCH", body: JSON.stringify({
        [prefix + "enabled"]: enabled, [prefix + "uri"]: uri
      }) });
      return reply(200, { success: true, type, enabled });
    }

    const authSettingsBaseline: Record<string, unknown> = {
      site_url: SITE_ORIGIN, jwt_exp: 3600, disable_signup: false,
      mailer_autoconfirm: false, mailer_allow_unverified_email_sign_ins: false
    };
    const authSettingKeys = Object.keys(authSettingsBaseline);
    if (action === "project_auth_settings") {
      const config = await managementRequest(pat, "config/auth");
      const settings: Record<string, unknown> = {};
      for (const key of authSettingKeys) settings[key] = config[key] ?? authSettingsBaseline[key];
      return reply(200, { success: true, settings, password_hibp_enabled: config.password_hibp_enabled === true });
    }
    if (action === "update_project_auth_settings") {
      const settings = input?.settings;
      if (!settings || typeof settings !== "object" || Array.isArray(settings)) return reply(400, { error: "Auth settings must be an object." });
      const patch: Record<string, unknown> = {};
      if (typeof settings.site_url !== "string") return reply(400, { error: "Site URL must be text." });
      try {
        const site = new URL(settings.site_url);
        if (site.protocol !== "https:" || (settings.site_url !== site.origin && settings.site_url !== site.origin + "/") || site.username || site.password) throw new Error();
        patch.site_url = site.origin;
      } catch { return reply(400, { error: "Site URL must be a valid HTTPS origin without a path, query, or credentials." }); }
      if (!Number.isInteger(settings.jwt_exp) || settings.jwt_exp < 300 || settings.jwt_exp > 604800) return reply(400, { error: "JWT expiry must be between 300 and 604800 seconds." });
      patch.jwt_exp = settings.jwt_exp;
      for (const key of ["disable_signup","mailer_autoconfirm","mailer_allow_unverified_email_sign_ins"]) {
        if (typeof settings[key] !== "boolean") return reply(400, { error: "Invalid boolean Auth setting: " + key });
        patch[key] = settings[key];
      }
      if (Object.prototype.hasOwnProperty.call(settings, "password_hibp_enabled")) {
        if (typeof settings.password_hibp_enabled !== "boolean") return reply(400, { error: "Leaked-password protection must be a boolean." });
        patch.password_hibp_enabled = settings.password_hibp_enabled;
      }
      await managementRequest(pat, "config/auth", { method: "PATCH", body: JSON.stringify(patch) });
      const verified = await managementRequest(pat, "config/auth");
      const mismatches = Object.keys(patch).filter((key) => verified[key] !== patch[key]);
      if (mismatches.length) return reply(502, { success: false, error: "Supabase did not confirm all Auth settings.", mismatches });
      return reply(200, { success: true, settings: patch });
    }
    if (action === "reset_project_auth_setting") {
      const key = String(input?.key || "");
      if (!authSettingKeys.includes(key)) return reply(400, { error: "Unsupported Auth setting reset key." });
      const value = authSettingsBaseline[key];
      await managementRequest(pat, "config/auth", { method: "PATCH", body: JSON.stringify({ [key]: value }) });
      const verified = await managementRequest(pat, "config/auth");
      if (verified[key] !== value) return reply(502, { success: false, error: "Supabase did not confirm the reset value.", key });
      return reply(200, { success: true, key, value });
    }

    if (action === "project_health") {
      const readOnlyRows = async (query: string) => {
        const result = await managementRequest(pat, "database/query/read-only", {
          method: "POST", body: JSON.stringify({ query })
        });
        return Array.isArray(result) ? result : Array.isArray(result?.result) ? result.result : Array.isArray(result?.rows) ? result.rows : [];
      };
      const tasks = await Promise.allSettled([
        managementRootRequest(pat, "projects"),
        readOnlyRows("SELECT current_database() AS database_name, current_setting('server_version') AS server_version, (SELECT count(*)::int FROM pg_stat_activity WHERE datname = current_database()) AS active_connections, (SELECT setting::int FROM pg_settings WHERE name = 'max_connections') AS max_connections, (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r','p')) AS public_tables, (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r','p') AND NOT c.relrowsecurity) AS public_tables_without_rls, (SELECT count(*)::int FROM pg_catalog.pg_policies WHERE schemaname = 'public') AS public_rls_policies"),
        managementRequest(pat, "functions"),
        admin.storage.listBuckets(),
        managementRequest(pat, "config/auth")
      ]);
      const [projectsResult, dbResult, functionsResult, storageResult, authResult] = tasks;
      const projectList = projectsResult.status === "fulfilled" && Array.isArray(projectsResult.value) ? projectsResult.value : [];
      const project = projectList.find((item: any) => item.ref === PROJECT_REF);
      const dbRows = dbResult.status === "fulfilled" ? dbResult.value : [];
      const dbMetrics = dbRows[0] || null;
      const functionList = functionsResult.status === "fulfilled" ? (Array.isArray(functionsResult.value) ? functionsResult.value : functionsResult.value?.functions || []) : [];
      const buckets = storageResult.status === "fulfilled" ? (storageResult.value.data || []) : [];
      const authAvailable = authResult.status === "fulfilled";
      const checks: any[] = [];
      const addFailure = (key: string, label: string, result: PromiseSettledResult<any>) => {
        if (result.status === "rejected") checks.push({ key, label, status: "unknown", detail: safeMessage(result.reason) });
      };
      if (project) checks.push({ key: "project", label: "Project status", status: project.status === "ACTIVE_HEALTHY" ? "healthy" : "warning", detail: String(project.status || "Unknown").replaceAll("_", " ") });
      else addFailure("project", "Project status", projectsResult);
      if (dbMetrics) checks.push({ key: "database", label: "Database", status: Number(dbMetrics.public_tables_without_rls || 0) > 0 ? "warning" : "healthy", detail: dbMetrics.server_version + " · " + dbMetrics.public_tables + " public tables · " + dbMetrics.active_connections + "/" + dbMetrics.max_connections + " connections", metrics: dbMetrics });
      else addFailure("database", "Database", dbResult);
      if (functionsResult.status === "fulfilled") checks.push({ key: "functions", label: "Edge Functions", status: "healthy", detail: functionList.length + " deployed functions" });
      else addFailure("functions", "Edge Functions", functionsResult);
      if (storageResult.status === "fulfilled" && !storageResult.value.error) checks.push({ key: "storage", label: "Storage", status: "healthy", detail: buckets.length + " buckets available" });
      else checks.push({ key: "storage", label: "Storage", status: "unknown", detail: storageResult.status === "rejected" ? safeMessage(storageResult.reason) : safeMessage(storageResult.value.error) });
      if (authAvailable) checks.push({ key: "auth", label: "Authentication", status: "healthy", detail: "Auth configuration is reachable" });
      else addFailure("auth", "Authentication", authResult);
      checks.push({ key: "errors", label: "Recent errors", status: "not_checked", detail: "Analytics Logs load on demand in Error Inspector; project health checks do not consume log-query quota." });
      return reply(200, { success: true, checked_at: new Date().toISOString(), checks, project: project ? { name: project.name, ref: project.ref, region: project.region, status: project.status } : null, database: dbMetrics });
    }

    if (action.startsWith("storage_") && !["storage_buckets","storage_files","storage_policies","storage_policy_delete"].includes(action)) {
      const bucketId = String(input?.bucket_id || "").trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(bucketId)) return reply(400, { error: "Invalid Storage bucket ID." });
      const validPath = (value: unknown) => {
        const path = String(value || "").trim();
        return path && path.length <= 1024 && !path.startsWith("/") && !path.includes("\\") && !path.split("/").some((part) => !part || part === "." || part === "..") && ![...path].some((character) => character.charCodeAt(0) < 32);
      };
      if (action === "storage_create_bucket") {
        const name = String(input?.name || bucketId).trim().slice(0, 100);
        const publicBucket = input?.public === true;
        const rawLimit = input?.file_size_limit;
        const fileSizeLimit = rawLimit === "" || rawLimit == null ? undefined : Number(rawLimit);
        if (fileSizeLimit !== undefined && (!Number.isSafeInteger(fileSizeLimit) || fileSizeLimit < 1 || fileSizeLimit > 5368709120)) return reply(400, { error: "File size limit must be between 1 byte and 5 GB." });
        const allowedMimeTypes = Array.isArray(input?.allowed_mime_types) ? input.allowed_mime_types.map((v: unknown) => String(v).trim()).filter(Boolean) : undefined;
        if (allowedMimeTypes && (allowedMimeTypes.length > 100 || allowedMimeTypes.some((v: string) => { const parts = v.split("/"); return v.length > 120 || parts.length !== 2 || parts.some((part) => !/^[A-Za-z0-9.+*-]+$/.test(part)); }))) return reply(400, { error: "One or more MIME types are invalid." });
        const { data, error } = await admin.storage.createBucket(bucketId, { public: publicBucket, ...(fileSizeLimit ? { fileSizeLimit } : {}), ...(allowedMimeTypes?.length ? { allowedMimeTypes } : {}) });
        if (error) throw error;
        return reply(200, { success: true, bucket: { id: data.name || bucketId, name: data.name || name } });
      }
      if (action === "storage_update_bucket") {
        const rawLimit = input?.file_size_limit;
        const fileSizeLimit = rawLimit === "" || rawLimit == null ? null : Number(rawLimit);
        if (fileSizeLimit !== null && (!Number.isSafeInteger(fileSizeLimit) || fileSizeLimit < 1 || fileSizeLimit > 5368709120)) return reply(400, { error: "File size limit must be between 1 byte and 5 GB." });
        const allowedMimeTypes = Array.isArray(input?.allowed_mime_types) ? input.allowed_mime_types.map((v: unknown) => String(v).trim()).filter(Boolean) : null;
        if (allowedMimeTypes && (allowedMimeTypes.length > 100 || allowedMimeTypes.some((v: string) => { const parts = v.split("/"); return v.length > 120 || parts.length !== 2 || parts.some((part) => !/^[A-Za-z0-9.+*-]+$/.test(part)); }))) return reply(400, { error: "One or more MIME types are invalid." });
        const { data, error } = await admin.storage.updateBucket(bucketId, { public: input?.public === true, fileSizeLimit, allowedMimeTypes });
        if (error) throw error;
        return reply(200, { success: true, bucket: { id: bucketId } });
      }
      if (action === "storage_delete_bucket") {
        if (String(input?.confirm_bucket_id || "") !== bucketId) return reply(400, { error: "Bucket confirmation did not match. No bucket was deleted." });
        const { error } = await admin.storage.deleteBucket(bucketId);
        if (error) throw error;
        return reply(200, { success: true, deleted: true, bucket_id: bucketId });
      }
      if (action === "storage_upload") {
        const path = String(input?.path || "").trim();
        const encoded = String(input?.file_base64 || "");
        const contentType = String(input?.content_type || "application/octet-stream").slice(0, 150);
        if (!validPath(path)) return reply(400, { error: "Invalid Storage object path." });
        if (!encoded || encoded.length > 14000000) return reply(413, { error: "Upload must be a non-empty file no larger than 10 MB." });
        let binary: string;
        try { binary = atob(encoded); } catch { return reply(400, { error: "Upload data is not valid base64." }); }
        if (binary.length > 10 * 1024 * 1024) return reply(413, { error: "Upload must be no larger than 10 MB." });
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const { data, error } = await admin.storage.from(bucketId).upload(path, bytes, { contentType, upsert: false });
        if (error) throw error;
        return reply(200, { success: true, path: data.path, id: data.id || null });
      }
      if (action === "storage_download") {
        const path = String(input?.path || "").trim();
        if (!validPath(path)) return reply(400, { error: "Invalid Storage object path." });
        const { data, error } = await admin.storage.from(bucketId).download(path);
        if (error) throw error;
        const bytes = new Uint8Array(await data.arrayBuffer());
        if (bytes.byteLength > 10 * 1024 * 1024) return reply(413, { error: "Downloads through this console are limited to 10 MB." });
        let binary = "";
        for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
        return reply(200, { success: true, file_base64: btoa(binary), content_type: data.type || "application/octet-stream" });
      }
      if (action === "storage_move_file") {
        const path = String(input?.path || "").trim();
        const destination = String(input?.destination_path || "").trim();
        if (!validPath(path) || !validPath(destination) || path === destination) return reply(400, { error: "Source and destination must be valid, different object paths." });
        const { data, error } = await admin.storage.from(bucketId).move(path, destination);
        if (error) throw error;
        return reply(200, { success: true, path: destination });
      }
      if (action === "storage_delete_file") {
        const path = String(input?.path || "").trim();
        if (!validPath(path)) return reply(400, { error: "Invalid Storage object path." });
        if (String(input?.confirm_path || "") !== path) return reply(400, { error: "Object path confirmation did not match. No file was deleted." });
        const { data, error } = await admin.storage.from(bucketId).remove([path]);
        if (error) throw error;
        return reply(200, { success: true, deleted: true, path, removed: (data || []).length });
      }
    }

    if (action === "storage_buckets") {
      const { data, error } = await admin.storage.listBuckets();
      if (error) throw error;
      const buckets = (data || []).map((bucket: any) => ({
        id: bucket.id, name: bucket.name || bucket.id, public: !!bucket.public,
        file_size_limit: bucket.file_size_limit || null,
        allowed_mime_types: bucket.allowed_mime_types || null
      }));
      return reply(200, { success: true, buckets });
    }

    if (action === "storage_files") {
      const bucketId = String(input?.bucket_id || "").trim();
      const folder = String(input?.folder || "").trim().replace(/^\/+|\/+$/g, "");
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(bucketId)) return reply(400, { error: "Invalid Storage bucket ID." });
      const { data, error } = await admin.storage.from(bucketId).list(folder, {
        limit: 100, offset: 0, sortBy: { column: "name", order: "asc" }
      });
      if (error) throw error;
      return reply(200, { success: true, files: data || [] });
    }

    if (action === "storage_policies") {
      const sql = "SELECT policyname, schemaname, tablename, permissive, roles, cmd, qual, with_check FROM pg_catalog.pg_policies WHERE schemaname = 'storage' ORDER BY tablename, policyname";
      const data = await managementRequest(pat, "database/query/read-only", { method: "POST", body: JSON.stringify({ query: sql }) });
      const policies = Array.isArray(data) ? data : Array.isArray(data?.result) ? data.result : Array.isArray(data?.rows) ? data.rows : [];
      return reply(200, { success: true, policies });
    }

    if (action === "security_snapshot") {
      const readOnlyQuery = async (query: string) => {
        const result = await managementRequest(pat, "database/query/read-only", {
          method: "POST", body: JSON.stringify({ query })
        });
        return Array.isArray(result) ? result : Array.isArray(result?.result) ? result.result : Array.isArray(result?.rows) ? result.rows : [];
      };
      const [policies, tables, roles, grants] = await Promise.all([
        readOnlyQuery("SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check FROM pg_catalog.pg_policies ORDER BY schemaname, tablename, policyname"),
        readOnlyQuery("SELECT n.nspname AS schema_name, c.relname AS table_name, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' ORDER BY n.nspname, c.relname"),
        readOnlyQuery("SELECT rolname AS role_name, rolconnlimit AS connection_limit, rolcanlogin AS can_login, rolinherit AS inherit FROM pg_catalog.pg_roles WHERE rolname !~ '^pg_' ORDER BY rolname"),
        readOnlyQuery("SELECT grantee, table_schema, table_name, privilege_type FROM information_schema.role_table_grants WHERE grantee IN ('anon','authenticated','service_role') ORDER BY grantee, table_schema, table_name, privilege_type")
      ]);
      return reply(200, { success: true, policies, tables, roles, grants });
    }

    if (action === "database_backups") {
      const data = await managementRequest(pat, "database/backups");
      const backups = Array.isArray(data?.backups) ? data.backups : Array.isArray(data) ? data : [];
      return reply(200, { success: true, ...data, backups });
    }

    if (action === "project_overview") {
      const projects = await managementRootRequest(pat, "projects");
      const project = Array.isArray(projects) ? projects.find((item: any) => item.ref === PROJECT_REF) : null;
      if (!project) throw new Error("Project details were not returned. Check that the token has Projects (read) permission.");
      return reply(200, { success: true, project: {
        name: project.name, ref: project.ref, region: project.region, status: project.status,
        created_at: project.created_at, database: project.database || {}
      }});
    }

    if (action === "error_logs") {
      const end = new Date();
      const start = new Date(end.getTime() - (23 * 60 + 55) * 60 * 1000);
      const sql = "SELECT timestamp, id, source, event_message FROM logs WHERE lower(event_message) LIKE '%error%' OR lower(event_message) LIKE '%failed%' OR lower(event_message) LIKE '%exception%' ORDER BY timestamp DESC LIMIT 50";
      const params = new URLSearchParams({
        sql,
        iso_timestamp_start: start.toISOString(),
        iso_timestamp_end: end.toISOString()
      });
      const data = await managementRequest(pat, "analytics/endpoints/logs?" + params.toString());
      return reply(200, { success: true, logs: Array.isArray(data.result) ? data.result : [] });
    }

    if (action === "auth_error_logs") {
      const end = new Date();
      const start = new Date(end.getTime() - (23 * 60 + 55) * 60 * 1000);
      const sql = "SELECT timestamp, id, source, event_message, log_attributes['level'] AS level, log_attributes['status'] AS status, log_attributes['duration'] AS duration, log_attributes['request_id'] AS request_id FROM logs WHERE source = 'auth_logs' AND (lower(log_attributes['level']) IN ('error','fatal','warning','warn') OR toInt32OrZero(log_attributes['status']) >= 400 OR lower(event_message) LIKE '%error%' OR lower(event_message) LIKE '%failed%') ORDER BY timestamp DESC LIMIT 50";
      const params = new URLSearchParams({
        sql,
        iso_timestamp_start: start.toISOString(),
        iso_timestamp_end: end.toISOString()
      });
      const data = await managementRequest(pat, "analytics/endpoints/logs?" + params.toString());
      return reply(200, { success: true, logs: Array.isArray(data.result) ? data.result : [] });
    }

    if (action === "update_oauth_provider") {
      const provider = String(input?.provider || "").trim().toLowerCase();
      const nonOAuthAuthMethods = new Set(["email", "phone", "guest"]);
      const allowed = new Set(["apple","azure","bitbucket","discord","facebook","figma","github","gitlab","google","kakao","keycloak","linkedin_oidc","notion","slack","slack_oidc","spotify","twitch","twitter","x","workos","zoom"]);
      if (nonOAuthAuthMethods.has(provider) || !allowed.has(provider)) return reply(400, { error: "This is not a third-party OAuth provider. Email, phone and guest authentication do not use OAuth client credentials." });
      if (typeof input?.enabled !== "boolean") return reply(400, { error: "Choose whether this provider is enabled." });
      const clientId = String(input?.client_id || "").trim();
      if (!clientId) return reply(400, { error: "A client ID is required." });
      const patch: Record<string, unknown> = {
        ["external_" + provider + "_enabled"]: input.enabled,
        ["external_" + provider + "_client_id"]: clientId
      };
      const clientSecret = String(input?.client_secret || "");
      if (clientSecret.trim()) patch["external_" + provider + "_secret"] = clientSecret;
      const providerUrl = String(input?.provider_url || "").trim();
      const providerUrlRequired = ["azure","bitbucket","gitlab","keycloak","workos"].includes(provider);
      if (providerUrlRequired) {
        if (!providerUrl) return reply(400, { error: "A provider URL is required for " + provider + "." });
        try {
          const parsed = new URL(providerUrl);
          if (parsed.protocol !== "https:") throw new Error("HTTPS required");
        } catch {
          return reply(400, { error: "Enter a valid HTTPS provider URL for " + provider + "." });
        }
        patch["external_" + provider + "_url"] = providerUrl;
      }
      const result = await managementRequest(pat, "config/auth", { method: "PATCH", body: JSON.stringify(patch) });
      return reply(200, { success: true, provider, result });
    }

    if (action === "update_email_settings") {
      const senderName = String(input?.sender_name || "").trim();
      const senderEmail = String(input?.sender_email || "").trim();
      const smtpHost = String(input?.smtp_host || "").trim();
      const smtpUser = String(input?.smtp_user || "").trim();
      const smtpPass = String(input?.smtp_pass || "");
      const port = Number(input?.smtp_port || 587);
      const frequency = Number(input?.smtp_max_frequency || 60);
      const otpExpiry = Number(input?.otp_expiry || 3600);
      const otpLength = Number(input?.otp_length || 6);
      if (senderName.length > 120 || !senderName) return reply(400, { error: "Enter a sender name (up to 120 characters)." });
      if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(senderEmail)) return reply(400, { error: "Enter a valid sender email address." });
      if (!smtpHost || smtpHost.length > 255 || !smtpUser || smtpUser.length > 255) return reply(400, { error: "Enter the SMTP host and username." });
      if (!Number.isInteger(port) || port < 1 || port > 65535 || !Number.isInteger(frequency) || frequency < 1 || frequency > 3600 || !Number.isInteger(otpExpiry) || otpExpiry < 60 || otpExpiry > 86400 || !Number.isInteger(otpLength) || otpLength < 6 || otpLength > 10) return reply(400, { error: "One or more email settings are outside the allowed range." });
      const patch: Record<string, unknown> = {
        smtp_admin_email: senderEmail, smtp_sender_name: senderName, smtp_host: smtpHost,
        smtp_port: port, smtp_user: smtpUser, smtp_max_frequency: frequency,
        mailer_otp_exp: otpExpiry, mailer_otp_length: otpLength
      };
      if (smtpPass) {
        if (smtpPass.length > 500) return reply(400, { error: "SMTP password is too long." });
        patch.smtp_pass = smtpPass;
      }
      const result = await managementRequest(pat, "config/auth", { method: "PATCH", body: JSON.stringify(patch) });
      return reply(200, { success: true, updated: Object.keys(patch).filter(key => key !== "smtp_pass") });
    }

    if (action === "email_settings") {
      const config = await managementRequest(pat, "config/auth");
      return reply(200, { success: true, settings: {
        sender_name: config.smtp_sender_name || "",
        sender_email: config.smtp_admin_email || "",
        smtp_host: config.smtp_host || "",
        smtp_port: config.smtp_port || 587,
        smtp_user: config.smtp_user || "",
        smtp_max_frequency: config.smtp_max_frequency || "",
        otp_expiry: config.mailer_otp_exp || "",
        otp_length: config.mailer_otp_length || ""
      }});
    }

    if (action === "update_email_template") {
      const template = String(input?.template || "").trim().toLowerCase();
      const subject = String(input?.subject || "").trim();
      const content = String(input?.content || "");
      if (!/^[a-z0-9_]{2,80}$/.test(template)) return reply(400, { error: "Invalid email template name." });
      if (!subject || subject.length > 200 || !content.trim() || content.length > 100000) {
        return reply(400, { error: "Enter a subject (up to 200 characters) and HTML content (up to 100,000 characters)." });
      }
      const patch: Record<string, unknown> = {
        ["mailer_subjects_" + template]: subject,
        ["mailer_templates_" + template + "_content"]: content
      };
      const result = await managementRequest(pat, "config/auth", { method: "PATCH", body: JSON.stringify(patch) });
      return reply(200, { success: true, template, result });
    }

    if (action === "auth_config") {
      const config = await managementRequest(pat, "config/auth");
      const nonOAuthAuthMethods = new Set(["email", "phone", "guest"]);
      const providerNames = Object.keys(config).filter((key) => key.startsWith("external_") && key.endsWith("_enabled"))
        .map((key) => key.slice(9, -8))
        .filter((name) => !nonOAuthAuthMethods.has(name))
        .sort();
      const providers = providerNames.map((name) => ({
        name,
        enabled: !!config["external_" + name + "_enabled"],
        client_id: config["external_" + name + "_client_id"] || "",
        secret_available: !!config["external_" + name + "_secret"],
        url: config["external_" + name + "_url"] || ""
      }));
      const templates: Record<string, { subject?: string; content?: string }> = {};
      for (const [key, value] of Object.entries(config)) {
        if (key.startsWith("mailer_templates_") && key.endsWith("_content")) {
          const name = key.slice("mailer_templates_".length, -"_content".length);
          templates[name] = { ...(templates[name] || {}), content: String(value ?? "") };
        } else if (key.startsWith("mailer_subjects_")) {
          const name = key.slice("mailer_subjects_".length);
          templates[name] = { ...(templates[name] || {}), subject: String(value ?? "") };
        }
      }
      return reply(200, {
        success: true,
        providers,
        templates,
        urls: {
          site_url: config.site_url || "",
          uri_allow_list: config.uri_allow_list || "",
          callback_url: url + "/auth/v1/callback"
        }
      });
    }

    if (action === "functions") {
      const functions = await managementRequest(pat, "functions");
      return reply(200, { success: true, functions: Array.isArray(functions) ? functions : functions?.functions || [] });
    }

    if (action === "function_detail") {
      const slug = String(input?.slug || "");
      if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(slug)) return reply(400, { error: "Invalid function name." });
      const [details, body] = await Promise.all([
        managementRequest(pat, "functions/" + encodeURIComponent(slug)),
        managementRequest(pat, "functions/" + encodeURIComponent(slug) + "/body")
      ]);
      return reply(200, { success: true, details, body });
    }

    if (action === "function_deploy") {
      const slug = String(input?.slug || "").trim();
      const name = String(input?.name || slug).trim();
      const source = String(input?.source || "");
      if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(slug) || !source.trim()) return reply(400, { error: "Enter a valid function name and source code." });
      if (source.length > 500000) return reply(413, { error: "Function source is too large." });

      if (input?.update_mode === true) {
        try {
        const expectedVersion = Number(input?.expected_version);
        const sourceCommit = String(input?.source_commit || "");
        if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return reply(400, { error: "A valid expected live version is required. Refresh the function list and try again." });
        if (!/^[a-f0-9]{40}$/i.test(sourceCommit)) return reply(400, { error: "A verified immutable Git commit SHA is required." });
        if (typeof input?.verify_jwt !== "boolean") return reply(400, { error: "The current JWT setting must be explicitly confirmed." });

        const beforeList = await managementRequest(pat, "functions");
        const before = (Array.isArray(beforeList) ? beforeList : beforeList?.functions || []).find((item: any) => item.slug === slug);
        if (!before || before.status !== "ACTIVE") return reply(409, { error: "The live function is missing or not ACTIVE. No deployment was made." });
        if (Number(before.version) !== expectedVersion) return reply(409, { error: "The live version changed since this page was loaded. No deployment was made; refresh and review the new version." });
        if (before.verify_jwt !== input.verify_jwt) return reply(409, { error: "The live JWT setting changed. No deployment was made; refresh and review the setting." });

        const form = new FormData();
        form.append("metadata", JSON.stringify({ name, entrypoint_path: "index.ts", verify_jwt: before.verify_jwt }));
        form.append("file", new Blob([source], { type: "application/octet-stream" }), "index.ts");
        await managementRequest(pat, "functions/deploy?slug=" + encodeURIComponent(slug), { method: "POST", body: form });

        const afterList = await managementRequest(pat, "functions");
        const after = (Array.isArray(afterList) ? afterList : afterList?.functions || []).find((item: any) => item.slug === slug);
        if (!after || after.status !== "ACTIVE" || after.verify_jwt !== before.verify_jwt) {
          return reply(502, { success: false, error: "The deployment was submitted, but ACTIVE status or the original JWT setting could not be verified. Check the function before relying on it." });
        }
        if (Number(after.version) === expectedVersion && before.source_sha256 && after.source_sha256 === before.source_sha256) {
          return reply(200, { success: true, unchanged: true, version: after.version, verify_jwt: after.verify_jwt, source_commit: sourceCommit, message: "The deployed source already matches; Supabase skipped an unnecessary redeploy." });
        }
        if (!Number.isSafeInteger(Number(after.version)) || Number(after.version) <= expectedVersion) {
          return reply(502, { success: false, error: "The deployment response did not confirm a newer version. Check the function status before relying on it." });
        }
        return reply(200, { success: true, updated: true, version: after.version, status: after.status, verify_jwt: after.verify_jwt, source_commit: sourceCommit });
        } catch (updateError) {
          const detail = updateError instanceof Error ? updateError.message : String(updateError);
          const status = Number((updateError as any)?.status);
          return reply(Number.isInteger(status) && status >= 400 && status <= 599 ? status : 502, {
            success: false, error: "Edge Function update failed: " + detail.slice(0, 700),
            code: (updateError as any)?.code || "EDGE_FUNCTION_UPDATE_FAILED",
            permission_hint: status === 403 ? "Grant this token Edge Functions Read and Read-write permissions, then reconnect it in the secure token panel." : null
          });
        }
      }

      const form = new FormData();
      form.append("metadata", JSON.stringify({ name, entrypoint_path: "index.ts", verify_jwt: input?.verify_jwt !== false }));
      form.append("file", new Blob([source], { type: "application/octet-stream" }), "index.ts");
      const result = await managementRequest(pat, "functions/deploy?slug=" + encodeURIComponent(slug), { method: "POST", body: form });
      return reply(200, { success: true, result });
    }

    if (action === "function_delete") {
      const slug = String(input?.slug || "").trim();
      const confirmSlug = String(input?.confirm_slug || "").trim();
      const expectedVersion = Number(input?.expected_version);
      if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(slug)) return reply(400, { error: "Invalid function name." });
      if (slug === "configkit-owner-auth-console") return reply(403, { error: "The Supabase Control function is protected and cannot be removed here." });
      if (confirmSlug !== slug) return reply(400, { error: "The typed function name did not match. Nothing was removed." });
      if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return reply(400, { error: "A valid expected live version is required. Refresh the function list and try again." });

      const beforeList = await managementRequest(pat, "functions");
      const beforeItems = Array.isArray(beforeList) ? beforeList : beforeList?.functions || [];
      const before = beforeItems.find((item: any) => item.slug === slug);
      if (!before) return reply(404, { error: "That Edge Function no longer exists. Refresh the function list." });
      if (before.status !== "ACTIVE") return reply(409, { error: "The function is not ACTIVE. Refresh and review its current state before removing it." });
      if (Number(before.version) !== expectedVersion) return reply(409, { error: "The live version changed since this page was loaded. Nothing was removed; refresh and review the new version." });

      await managementRequest(pat, "functions/" + encodeURIComponent(slug), { method: "DELETE" });
      const afterList = await managementRequest(pat, "functions");
      const afterItems = Array.isArray(afterList) ? afterList : afterList?.functions || [];
      if (afterItems.some((item: any) => item.slug === slug)) {
        return reply(502, { success: false, error: "Supabase accepted the removal request, but the function is still listed. Refresh and check its status." });
      }
      let auditLogged = true;
      const { error: auditError } = await admin.from("configkit_admin_audit_logs").insert({
        actor_id: OWNER_ID,
        action: "owner_delete_edge_function",
        entity_type: "edge_function",
        entity_id: slug,
        note: "Owner removed an Edge Function from ConfigKit Supabase Control",
        before_data: { version: expectedVersion, status: before.status, verify_jwt: before.verify_jwt }
      });
      if (auditError) auditLogged = false;
      return reply(200, { success: true, deleted: slug, verified_absent: true, audit_logged: auditLogged });
    }

    if (action === "secrets") {
      const secrets = await managementRequest(pat, "secrets");
      return reply(200, { success: true, secrets: Array.isArray(secrets) ? secrets : [] });
    }

    if (action === "secret_save") {
      const name = String(input?.name || "").trim();
      const value = String(input?.value || "");
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name) || name.startsWith("SUPABASE_") || !value) return reply(400, { error: "Use an uppercase secret name and enter a value. Names beginning SUPABASE_ are reserved." });
      await managementRequest(pat, "secrets", { method: "POST", body: JSON.stringify([{ name, value }]) });
      return reply(200, { success: true, name });
    }

    if (action === "secret_delete") {
      const name = String(input?.name || "").trim();
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name) || name.startsWith("SUPABASE_")) return reply(400, { error: "Invalid secret name." });
      await managementRequest(pat, "secrets", { method: "DELETE", body: JSON.stringify([name]) });
      return reply(200, { success: true, name });
    }

    if (action === "secret_check_runtime") {
      const name = String(input?.name || "").trim();
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name) || name.startsWith("SUPABASE_")) return reply(400, { error: "Invalid or reserved secret name." });
      const listed = await managementRequest(pat, "secrets");
      const present = Array.isArray(listed) && listed.some((item: any) => String(item.name || "").toUpperCase() === name);
      return reply(200, { success: true, name, present, message: present ? name + " exists in the project's Edge Function secrets." : name + " was not found in the project's Edge Function secrets." });
    }

    if (action === "secret_usage") {
      const name = String(input?.name || "").trim();
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name) || name.startsWith("SUPABASE_")) return reply(400, { error: "Invalid or reserved secret name." });
      const list = await managementRequest(pat, "functions");
      const functionsList = Array.isArray(list) ? list : Array.isArray(list?.functions) ? list.functions : [];
      const matches: string[] = [];
      const failures: string[] = [];
      await Promise.all(functionsList.slice(0, 100).map(async (fn: any) => {
        const slug = String(fn.slug || fn.name || "");
        if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(slug)) return;
        try {
          const body = await managementRequest(pat, "functions/" + encodeURIComponent(slug) + "/body");
          const files = Array.isArray(body?.files) ? body.files : Array.isArray(body?.body?.files) ? body.body.files : [];
          const sourceText = files.map((file: any) => String(file.content || "")).join("\n");
          const pattern = new RegExp("(?:Deno\\s*\\.\\s*env\\s*\\.\\s*get|process\\s*\\.\\s*env)\\s*(?:\\(\\s*['\\x22]" + name + "['\\x22]\\s*\\)|\\[\\s*['\\x22]" + name + "['\\x22]\\s*\\])");
          if (pattern.test(sourceText)) matches.push(slug);
        } catch { failures.push(slug); }
      }));
      return reply(200, { success: true, usage: { available: true, note: matches.length ? "Static source scan found references in: " + matches.join(", ") + (failures.length ? ". Some functions could not be scanned." : ".") : "No direct static environment-variable references were found in the scanned function sources. Dynamic lookups and external services may not be detected.", functions: matches, scanned_functions: functionsList.length, scan_incomplete: functionsList.length > 100 || failures.length > 0 } });
    }

    if (action === "secret_test_api") {
      const name = String(input?.name || "").trim();
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(name) || name.startsWith("SUPABASE_")) return reply(400, { error: "Invalid or reserved secret name." });
      return reply(200, { success: true, supported: false, message: "There is no safe universal API test for an arbitrary secret. Use the service-specific connection test where that integration is configured; this button will not send your secret to an unknown endpoint." });
    }

    if (action === "database_restore_pitr") {
      const target = Number(input?.recovery_time_target_unix);
      if (String(input?.confirm_phrase || "") !== "RESTORE DATABASE") return reply(400, { error: "Type RESTORE DATABASE exactly. No restore was started." });
      if (!Number.isSafeInteger(target) || target <= 0 || target >= Math.floor(Date.now() / 1000)) return reply(400, { error: "Recovery time must be a valid time in the past." });
      const result = await managementRequest(pat, "database/backups/restore-pitr", {
        method: "POST", body: JSON.stringify({ recovery_time_target_unix: target })
      });
      return reply(200, { success: true, ...result, status: result?.status || "accepted" });
    }

    const quoteIdentifier = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const runWriteSql = async (query: string) => managementRequest(pat, "database/query", {
      method: "POST", body: JSON.stringify({ query })
    });
    const runReadSql = async (query: string) => {
      const result = await managementRequest(pat, "database/query/read-only", { method: "POST", body: JSON.stringify({ query }) });
      return Array.isArray(result) ? result : Array.isArray(result?.result) ? result.result : Array.isArray(result?.rows) ? result.rows : [];
    };
    const protectedSchemas = new Set(["pg_catalog","information_schema","auth","extensions","realtime","vault","pgbouncer","supabase_migrations","graphql","graphql_public","net"]);
    if (action === "security_rls_enable" || action === "security_rls_force") {
      const schema = String(input?.schema || "").trim(), table = String(input?.table || "").trim();
      const label = schema + "." + table;
      if (String(input?.confirm_table || "") !== label) return reply(400, { error: "Table confirmation did not match. No RLS change was made." });
      if (!/^[A-Za-z_][A-Za-z0-9_$]{0,62}$/.test(schema) || !/^[A-Za-z_][A-Za-z0-9_$]{0,62}$/.test(table) || protectedSchemas.has(schema.toLowerCase())) return reply(400, { error: "This schema or table name is not editable through ConfigKit." });
      const exists = await runReadSql("SELECT c.relrowsecurity, c.relforcerowsecurity FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=" + "'" + schema.replace(/'/g, "''") + "' AND c.relname='" + table.replace(/'/g, "''") + "' AND c.relkind IN ('r','p')");
      if (!exists.length) return reply(404, { error: "Table not found or not an ordinary/partitioned table." });
      if (action === "security_rls_force" && exists[0]?.relrowsecurity !== true) return reply(409, { error: "Enable RLS before forcing it. No change was made." });
      const statement = action === "security_rls_enable" ? "ALTER TABLE " + quoteIdentifier(schema) + "." + quoteIdentifier(table) + " ENABLE ROW LEVEL SECURITY" : "ALTER TABLE " + quoteIdentifier(schema) + "." + quoteIdentifier(table) + " FORCE ROW LEVEL SECURITY";
      await runWriteSql(statement);
      const verified = await runReadSql("SELECT c.relrowsecurity AS enabled, c.relforcerowsecurity AS forced FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='" + schema.replace(/'/g, "''") + "' AND c.relname='" + table.replace(/'/g, "''") + "'");
      const expected = action === "security_rls_enable" ? verified[0]?.enabled === true : verified[0]?.forced === true;
      if (!expected) return reply(502, { success: false, error: "Supabase did not confirm the RLS change.", table: label });
      return reply(200, { success: true, table: label, rls_enabled: verified[0]?.enabled === true, rls_forced: verified[0]?.forced === true });
    }

    if (action === "security_policy_delete" || action === "storage_policy_delete") {
      const schema = action === "storage_policy_delete" ? "storage" : String(input?.schema || "").trim();
      const table = String(input?.table || "").trim();
      const name = String(input?.policy_name || "").trim();
      if (!name || name.length > 63 || String(input?.confirm_policy_name || "") !== name) return reply(400, { error: "Exact policy-name confirmation is required. No policy was deleted." });
      if (!/^[A-Za-z_][A-Za-z0-9_$]{0,62}$/.test(schema) || !/^[A-Za-z_][A-Za-z0-9_$]{0,62}$/.test(table)) return reply(400, { error: "Invalid schema or table name." });
      if (action === "security_policy_delete" && protectedSchemas.has(schema.toLowerCase())) return reply(403, { error: "Policies in protected schemas cannot be deleted here." });
      if (action === "storage_policy_delete" && !["objects","buckets"].includes(table)) return reply(400, { error: "Only Storage objects/buckets policies can be changed here." });
      const exists = await runReadSql("SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='" + schema.replace(/'/g, "''") + "' AND tablename='" + table.replace(/'/g, "''") + "' AND policyname='" + name.replace(/'/g, "''") + "'");
      if (!exists.length) return reply(404, { error: "The selected policy no longer exists. Refresh the policy list." });
      await runWriteSql("DROP POLICY " + quoteIdentifier(name) + " ON " + quoteIdentifier(schema) + "." + quoteIdentifier(table));
      return reply(200, { success: true, deleted: true, schema, table, policy_name: name });
    }

    if (action === "security_role_delete") {
      const name = String(input?.role_name || "").trim();
      if (!/^[A-Za-z_][A-Za-z0-9_$]{0,62}$/.test(name) || String(input?.confirm_role_name || "") !== name) return reply(400, { error: "Exact custom-role confirmation is required. No role was deleted." });
      const blocked = new Set(["anon","authenticated","service_role","postgres","supabase_admin","supabase_auth_admin","authenticator","dashboard_user","pgbouncer"]);
      if (blocked.has(name.toLowerCase()) || name.toLowerCase().startsWith("pg_")) return reply(403, { error: "This is a protected Supabase/Postgres role." });
      const roles = await runReadSql("SELECT rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolreplication FROM pg_catalog.pg_roles WHERE rolname='" + name.replace(/'/g, "''") + "'");
      if (!roles.length) return reply(404, { error: "Database role not found." });
      const role = roles[0];
      if (role.rolsuper || role.rolbypassrls || role.rolcreaterole || role.rolcreatedb || role.rolreplication) return reply(403, { error: "Privileged roles cannot be deleted through this console." });
      await runWriteSql("DROP ROLE " + quoteIdentifier(name));
      return reply(200, { success: true, deleted: true, role_name: name });
    }

    const knownButUnavailable = new Set<string>();
    if (knownButUnavailable.has(action)) {
      return reply(501, { success: false, error: "This Supabase Control operation is not implemented by the deployed Edge Function yet. No change was made.", action, supported: false });
    }
    return reply(400, { success: false, error: "Unknown action. Refresh ConfigKit Supabase Control and try again.", action: action || null });
  } catch (error) {
    const status = Number((error as any)?.status);
    const safeStatus = Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500;
    return reply(safeStatus, {
      error: safeMessage(error),
      code: (error as any)?.code || (safeStatus === 500 ? "OWNER_CONSOLE_INTERNAL_ERROR" : "MANAGEMENT_API_ERROR"),
      permission_hint: safeStatus === 403 ? "Check the scoped Management API token permissions for the requested Supabase resource." : null
    });
  }
});
