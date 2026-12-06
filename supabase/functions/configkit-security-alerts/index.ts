import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.2";

const SITE_ORIGIN = "https://huynhw19.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
});

const PROJECT_OWNER_ID = "dc7d85d3-e40c-4002-87ea-8df7f904a3ed";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const OUTLOOK_CLIENT_ID = Deno.env.get("OUTLOOK_CLIENT_ID") || "";
const OUTLOOK_CLIENT_SECRET = Deno.env.get("OUTLOOK_CLIENT_SECRET") || "";
const OUTLOOK_TOKEN_ENCRYPTION_KEY = Deno.env.get("OUTLOOK_TOKEN_ENCRYPTION_KEY") || "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const REDIRECT_URI = SUPABASE_URL + "/functions/v1/configkit-outlook";
const SCOPES = "openid profile email offline_access User.Read https://graph.microsoft.com/Mail.ReadWrite https://graph.microsoft.com/Mail.Send";
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const unb64 = (value: string) => Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - value.length % 4) % 4)), c => c.charCodeAt(0));
async function encryptionKey() {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(OUTLOOK_TOKEN_ENCRYPTION_KEY));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["decrypt", "encrypt"]);
}
async function decrypt(value: string) {
  const [iv, ciphertext] = value.split(".");
  return decoder.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await encryptionKey(), unb64(ciphertext)));
}
async function encrypt(value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await encryptionKey(), encoder.encode(value));
  return b64(iv) + "." + b64(new Uint8Array(ciphertext));
}
async function db(path: string, method = "GET", body?: unknown, prefer?: string) {
  const headers: Record<string,string> = { apikey:SERVICE_ROLE, Authorization:"Bearer "+SERVICE_ROLE, "Content-Type":"application/json" };
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, { method, headers, body:body===undefined?undefined:JSON.stringify(body) });
  const text = await response.text();
  if (!response.ok) throw new Error("Secure Outlook connection lookup failed.");
  return text ? JSON.parse(text) : null;
}
async function getOutlookAccessToken() {
  const rows = await db("mail_outlook_connections?user_id=eq."+encodeURIComponent(PROJECT_OWNER_ID)+"&select=user_id,email,refresh_token_ciphertext&limit=1");
  const connection = rows?.[0];
  if (!connection?.refresh_token_ciphertext) throw new Error("The ConfigKit Outlook mailbox is not connected.");
  const refreshToken = await decrypt(connection.refresh_token_ciphertext);
  const form = new URLSearchParams({client_id:OUTLOOK_CLIENT_ID,client_secret:OUTLOOK_CLIENT_SECRET,grant_type:"refresh_token",refresh_token:refreshToken,redirect_uri:REDIRECT_URI,scope:SCOPES});
  const response = await fetch("https://login.microsoftonline.com/consumers/oauth2/v2.0/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
  const token = await response.json();
  if (!response.ok || !token.access_token) throw new Error("Outlook authorization needs to be reconnected.");
  if (token.refresh_token) await db("mail_outlook_connections?user_id=eq."+encodeURIComponent(PROJECT_OWNER_ID),"PATCH",{refresh_token_ciphertext:await encrypt(token.refresh_token),updated_at:new Date().toISOString()},"return=minimal");
  return token.access_token as string;
}


async function findSentItem(accessToken: string, subject: string, recipient: string, since: string) {
  const params = new URLSearchParams();
  params.set("$filter", "subject eq '" + subject.replaceAll("'", "''") + "' and sentDateTime ge " + since);
  params.set("$select", "id,subject,sentDateTime,toRecipients");
  params.set("$top", "10");
  const response = await fetch("https://graph.microsoft.com/v1.0/me/mailFolders/sentitems/messages?" + params.toString(), {
    headers: { Authorization: "Bearer " + accessToken },
  });
  if (!response.ok) {
    console.error("Microsoft Graph Sent Items check failed:", response.status);
    return false;
  }
  const data = await response.json();
  return Array.isArray(data.value) && data.value.some((message: any) =>
    Array.isArray(message.toRecipients) && message.toRecipients.some((item: any) =>
      String(item.emailAddress?.address || "").toLowerCase() === recipient.toLowerCase()
    )
  );
}

const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char] || char));

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (req.headers.get("origin") !== SITE_ORIGIN) return new Response("Forbidden", { status: 403 });
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (req.headers.get("origin") !== SITE_ORIGIN) return json({ error: "This service is available through ConfigKit only." }, 403);

  const token = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!token || !supabaseUrl || !anonKey || !serviceKey) return json({ error: "A valid signed-in ConfigKit session is required." }, 401);

  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  const user = authData.user;
  if (authError || !user?.id || !user.email || !user.email_confirmed_at) {
    return json({ error: "Sign in with a confirmed ConfigKit email address to manage security alerts." }, 401);
  }
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return json({ error: "Invalid JSON request." }, 400); }
  const action = typeof payload.action === "string" ? payload.action : "";
  if (!["dispatch", "retry", "test"].includes(action)) return json({ error: "Unknown security alert action." }, 400);

  const { data: preferences, error: preferenceError } = await admin
    .from("configkit_security_alert_preferences")
    .select("email_enabled,email_new_device,email_new_signin,email_password_changed,email_security_changed,email_app_access,email_account_changed")
    .eq("user_id", user.id).maybeSingle();
  if (preferenceError) return json({ error: "Could not load your email alert preferences." }, 500);
  if (!preferences?.email_enabled) {
    await admin.from("configkit_security_alerts").update({ email_status: "not_requested" })
      .eq("user_id", user.id).eq("email_status", "pending");
    return json({ message: "Email alerts are turned off in your preferences." });
  }

  if (!OUTLOOK_CLIENT_ID || !OUTLOOK_CLIENT_SECRET || !OUTLOOK_TOKEN_ENCRYPTION_KEY || !SERVICE_ROLE || !SUPABASE_URL) {
    return json({ error: "The ConfigKit Outlook security email connection is not fully configured." }, 503);
  }

  const sendEmail = async (subject: string, html: string, textBody: string) => {
    try {
      const accessToken = await getOutlookAccessToken();
      const response = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
        method: "POST",
        headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: {
            subject,
            body: { contentType: "Text", content: textBody },
            toRecipients: [{ emailAddress: { address: user.email! } }],
          },
          saveToSentItems: true,
        }),
      });
      if (response.status === 202 || response.status === 204) return { ok: true, id: "", status: response.status };
      const detail = await response.text();
      console.error("Microsoft Graph security email send failed:", response.status, detail.slice(0, 400));
      return { ok: false, id: "", status: response.status };
    } catch (error) {
      console.error("Outlook security email sender:", error instanceof Error ? error.message : "Unknown send error");
      return { ok: false, id: "", status: 0 };
    }
  };

  if (action === "test") {
    const testSubject = "ConfigKit email delivery test";
    const sentCheckSince = new Date(Date.now() - 60000).toISOString();
    const result = await sendEmail(
      testSubject,
      '<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#17231f;line-height:1.6"><h2>ConfigKit security alerts</h2><p>This is a test message. Your ConfigKit account email can receive security notifications.</p><p><a href="https://huynhw19.github.io/security-alerts.html">Open Security Alerts</a></p></body></html>',
      "ConfigKit email delivery test. This is a plain-text test from ConfigKit security alerts. If you receive it, replies are not monitored. Manage alerts: https://huynhw19.github.io/security-alerts.html",
    );
    if (!result.ok) return json({ error: "Outlook could not accept the security-alert test message. Check the connected ConfigKit Outlook mailbox." }, 502);
    await new Promise(resolve => setTimeout(resolve, 1200));
    const verificationToken = await getOutlookAccessToken();
    const sentItemConfirmed = await findSentItem(verificationToken, testSubject, user.email, sentCheckSince);
    return json({
      ok: true,
      sentItemConfirmed,
      message: sentItemConfirmed
        ? "The test message is visible in the connected Outlook Sent Items. Inbox delivery is not yet confirmed."
        : "Outlook accepted the test message, but it is not yet visible in Sent Items. Inbox delivery is not confirmed.",
    });
  }

  if (action === "retry") {
    const { error } = await admin.from("configkit_security_alerts")
      .update({ email_status: "pending", email_error: null })
      .eq("user_id", user.id).eq("email_status", "failed");
    if (error) return json({ error: "Could not queue failed alert emails for retry." }, 500);
  }

  const { data: pending, error: pendingError } = await admin.from("configkit_security_alerts")
    .select("id,event_key,title,message,details,created_at,email_status")
    .eq("user_id", user.id).eq("email_status", "pending")
    .order("created_at", { ascending: false }).limit(5);
  if (pendingError) return json({ error: "Could not load pending security emails." }, 500);

  let sent = 0;
  let failed = 0;
  for (const alert of pending || []) {
    const prefKey = alert.event_key === "new_device" ? "email_new_device"
      : alert.event_key === "new_signin" ? "email_new_signin"
      : ["password_changed", "password_recovery_requested"].includes(alert.event_key) ? "email_password_changed"
      : (alert.event_key.startsWith("oauth_app_") || alert.event_key.startsWith("extension_app_") || alert.event_key.startsWith("extension_token_")) ? "email_app_access"
      : ["account_changed", "email_changed"].includes(alert.event_key) ? "email_account_changed"
      : "email_security_changed";
    if (!preferences[prefKey]) {
      await admin.from("configkit_security_alerts").update({ email_status: "not_requested" })
        .eq("id", alert.id).eq("user_id", user.id).eq("email_status", "pending");
      continue;
    }

    const { data: claimed, error: claimError } = await admin.from("configkit_security_alerts")
      .update({ email_status: "sending", email_error: null })
      .eq("id", alert.id).eq("user_id", user.id).eq("email_status", "pending")
      .select("id").maybeSingle();
    if (claimError || !claimed) continue;

    const details = alert.details && typeof alert.details === "object" ? alert.details as Record<string, unknown> : {};
    const detailLines = Object.entries(details).filter(([key, value]) =>
      ["device_name", "app_name", "scopes"].includes(key) && typeof value === "string"
    ).map(([key, value]) => key.replace(/_/g, " ") + ": " + String(value).slice(0, 300));
    const title = String(alert.title || "ConfigKit security event").slice(0, 160);
    const message = String(alert.message || "A security event was detected on your account.").slice(0, 500);
    const html = '<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#17231f;line-height:1.6"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td><h2>' +
      escapeHtml(title) + '</h2><p>' + escapeHtml(message) + '</p><p>' + detailLines.map(escapeHtml).join("<br>") +
      '</p><p><a href="https://huynhw19.github.io/security-alerts.html">Review security alerts</a></p><p style="color:#66736d;font-size:13px">ConfigKit security notification · ' +
      escapeHtml(new Date(alert.created_at).toLocaleString("en")) + '</p></td></tr></table></body></html>';
    const textBody = title + "\n\n" + message + "\n" + detailLines.join("\n") +
      "\n\nReview alerts: https://huynhw19.github.io/security-alerts.html";
    const result = await sendEmail("ConfigKit security alert: " + title, html, textBody);
    if (result.ok) {
      const { error } = await admin.from("configkit_security_alerts")
        .update({ email_status: "sent", email_sent_at: new Date().toISOString(), email_error: null })
        .eq("id", alert.id).eq("user_id", user.id);
      if (!error) sent++;
    } else {
      await admin.from("configkit_security_alerts")
        .update({ email_status: "failed", email_error: result.status ? "Email provider rejected the message (HTTP " + result.status + ")." : "Email provider could not be reached." })
        .eq("id", alert.id).eq("user_id", user.id);
      failed++;
    }
  }
  const { count: remainingCount } = await admin.from("configkit_security_alerts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id).eq("email_status", "pending");
  return json({ ok: failed === 0, sent, failed, remaining: remainingCount || 0, message: sent
    ? sent + " security alert email(s) sent."
    : failed ? "Some security alert emails could not be sent. You can retry them."
    : "No pending security alert emails." });
});
