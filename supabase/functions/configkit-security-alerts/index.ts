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

  const resendKey = Deno.env.get("RESEND_API_KEY") || "";
  const sender = Deno.env.get("CONFIGKIT_SECURITY_ALERT_FROM") || "";
  if (!resendKey || !sender) {
    return json({ error: "Email delivery is not configured yet. Add RESEND_API_KEY and CONFIGKIT_SECURITY_ALERT_FROM to the Supabase Edge Function secrets, then try again." }, 503);
  }

  const sendEmail = async (subject: string, html: string, textBody: string) => {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + resendKey, "Content-Type": "application/json" },
        body: JSON.stringify({ from: sender, to: [user.email], subject, html, text: textBody }),
      });
      const responseText = await response.text();
      let responseBody: Record<string, unknown> = {};
      try { responseBody = JSON.parse(responseText); } catch { /* provider error text is not shown to the user */ }
      return { ok: response.ok, id: typeof responseBody.id === "string" ? responseBody.id : "", status: response.status };
    } catch {
      return { ok: false, id: "", status: 0 };
    }
  };

  if (action === "test") {
    const result = await sendEmail(
      "ConfigKit security alerts are enabled",
      '<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#17231f;line-height:1.6"><h2>ConfigKit security alerts</h2><p>This is a test message. Your ConfigKit account email can receive security notifications.</p><p><a href="https://huynhw19.github.io/security-alerts.html">Open Security Alerts</a></p></body></html>',
      "This is a test message. Your ConfigKit account email can receive security notifications. Open https://huynhw19.github.io/security-alerts.html",
    );
    if (!result.ok) return json({ error: "The email provider rejected the test message. Check the verified sender and Resend account settings." }, 502);
    return json({ ok: true, message: "Test email sent to your confirmed ConfigKit account address." });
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
    .order("created_at", { ascending: true }).limit(5);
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
