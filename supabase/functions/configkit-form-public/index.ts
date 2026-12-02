import { createClient } from "https://esm.sh/@supabase/supabase-js@2.112.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SITE_ORIGIN = "https://huynhw19.github.io";
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const corsHeaders = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function validateAnswers(fields: any[], answers: unknown): string | null {
  if (!Array.isArray(fields) || fields.length < 1 || fields.length > 60 || !isObject(answers)) return "The response format is invalid.";
  const ids = new Set<string>();
  const questions = fields.filter((field) => field?.type !== "page");
  if (questions.length < 1 || questions.length > 50 || fields.filter((field) => field?.type === "page").length > 9) return "This form has too many questions or pages.";
  for (const field of fields) {
    if (!field || typeof field.id !== "string" || ids.has(field.id) || typeof field.label !== "string") return "This form contains an invalid question.";
    ids.add(field.id);
    if (field.type === "page" && field.label.length > 200) return "A page title is too long.";
  }
  const keys = Object.keys(answers);
  if (keys.length > questions.length || keys.some((key) => !ids.has(key) || fields.some((field) => field.id === key && field.type === "page"))) return "The response contains unexpected fields.";
  if (JSON.stringify(answers).length > 30000) return "Your response is too large.";
  for (const field of fields) {
    const type = field.type;
    if (type === "page") continue;
    const value = answers[field.id];
    const options = Array.isArray(field.options) ? field.options.filter((x: unknown) => typeof x === "string") : [];
    const condition = field.condition;
    if (condition && typeof condition.fieldId === "string" && String(answers[condition.fieldId] ?? "") !== String(condition.value ?? "")) continue;
    const missing = value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
    if (field.required && (missing || (type === "checkbox" && value !== true))) return "Please complete all required questions.";
    if (missing) continue;
    if (type === "checkbox") {
      if (typeof value !== "boolean") return "A yes/no answer is invalid.";
    } else if (type === "multi") {
      if (!Array.isArray(value) || value.length > 20 || value.some((v) => typeof v !== "string" || !options.includes(v))) return "A checkbox answer is invalid.";
    } else if (["single", "dropdown"].includes(type)) {
      if (typeof value !== "string" || !options.includes(value)) return "A choice answer is invalid.";
    } else if (type === "rating") {
      if (!["1", "2", "3", "4", "5"].includes(String(value))) return "A rating answer is invalid.";
    } else if (type === "scale") {
      if (typeof value !== "string" || !/^(?:[1-9]|10)$/.test(value)) return "Choose a value from 1 to 10.";
    } else if (type === "email") {
      if (typeof value !== "string" || value.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Enter a valid email address.";
    } else if (type === "phone") {
      if (typeof value !== "string" || value.length > 40 || !/^[+()0-9.\s-]{5,40}$/.test(value)) return "Enter a valid phone number.";
    } else if (type === "url") {
      try { const parsed = new URL(String(value)); if (!["http:", "https:"].includes(parsed.protocol) || String(value).length > 2048) return "Enter a valid website URL."; }
      catch { return "Enter a valid website URL."; }
    } else if (type === "number") {
      if (typeof value !== "string" || value.length > 100 || !Number.isFinite(Number(value))) return "Enter a valid number.";
    } else if (type === "currency") {
      if (typeof value !== "string" || !/^-?\d{1,12}(?:\.\d{1,2})?$/.test(value) || !Number.isFinite(Number(value))) return "Enter a valid amount with up to two decimal places.";
    } else if (type === "color") {
      if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value)) return "Enter a valid six-digit hex colour, such as #176344.";
    } else if (type === "month") {
      if (typeof value !== "string" || !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(value)) return "Choose a valid month.";
    } else if (type === "week") {
      if (typeof value !== "string" || !/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(value)) return "Choose a valid week.";
    } else if (type === "date") {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) return "Enter a valid date.";
    } else if (type === "time") {
      if (typeof value !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return "Enter a valid time.";
    } else if (type === "datetime") {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) || Number.isNaN(Date.parse(value))) return "Enter a valid date and time.";
    } else if (type === "short" || type === "paragraph" || type === "address") {
      const limit = type === "address" ? 2000 : type === "paragraph" ? 3000 : 500;
      if (typeof value !== "string" || value.length > limit) return "A text answer is too long.";
    } else {
      return "This form contains an unsupported question type.";
    }
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const origin = req.headers.get("origin");
  if (origin && origin !== SITE_ORIGIN) return reply({ error: "Origin not allowed." }, 403);
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 65536) return reply({ error: "The request is too large." }, 413);
  let body: any;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON request." }, 400); }
  if (!body || typeof body !== "object" || typeof body.action !== "string") return reply({ error: "Invalid request." }, 400);
  const token = typeof body.token === "string" ? body.token : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) return reply({ error: "This form link is invalid." }, 400);
  const { data: form, error } = await admin.from("configkit_forms")
    .select("id,public_token,title,description,fields,settings,status,accepting_responses,opens_at,closes_at,response_limit,view_count")
    .eq("public_token", token).eq("status", "published").maybeSingle();
  if (error) {
    console.error("ConfigKit form lookup failed:", error.message);
    return reply({ error: "The form could not be loaded. Please try again." }, 500);
  }
  if (!form) return reply({ error: "This form is unavailable." }, 404);
  // Private forms are available only to authenticated ConfigKit accounts.
  if (form.settings?.accessMode === "signed_in") {
    const authorization = req.headers.get("authorization") || "";
    const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1] || "";
    if (!bearer) return reply({ error: "Sign in to ConfigKit to access this private form." }, 401);
    const { data: authData, error: authError } = await admin.auth.getUser(bearer);
    if (authError || !authData.user) return reply({ error: "Your sign-in session is invalid or expired. Please sign in again." }, 401);
  }
  if (body.action === "get") {
    const now = Date.now();
    const opensAt = form.opens_at ? new Date(form.opens_at).getTime() : 0;
    const closesAt = form.closes_at ? new Date(form.closes_at).getTime() : 0;
    if ((opensAt && now < opensAt) || (closesAt && now >= closesAt)) form.accepting_responses = false;
    if (form.response_limit) {
      const { count } = await admin.from("configkit_form_submissions").select("id", { count: "exact", head: true }).eq("form_id", form.id);
      if ((count || 0) >= form.response_limit) form.accepting_responses = false;
    }
    await admin.from("configkit_forms").update({ view_count: (form.view_count || 0) + 1 }).eq("id", form.id);
    await admin.from("configkit_form_events").insert({ form_id: form.id, event_type: "view" });
    return reply({ form });
  }
  if (body.action !== "submit") return reply({ error: "Unknown action." }, 400);
  // A quiet honeypot catches basic automated form fills without collecting respondent identifiers.
  if (typeof body.website === "string" && body.website.length > 0) return reply({ ok: true });
  if (!form.accepting_responses) return reply({ error: "This form is currently closed." }, 409);
  const now = Date.now();
  if ((form.opens_at && now < new Date(form.opens_at).getTime()) || (form.closes_at && now >= new Date(form.closes_at).getTime())) return reply({ error: form.settings?.closedMessage || "This form is not currently accepting responses." }, 409);
  if (form.settings?.requireConsent && body.consent !== true) return reply({ error: "Please confirm consent before submitting." }, 400);
  const authorization = req.headers.get("authorization") || "";
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1] || "";
  let respondentUserId: string | null = null;
  if (form.settings?.accessMode === "signed_in" || form.settings?.oneResponsePerUser) {
    const authResult = bearer ? await admin.auth.getUser(bearer) : null;
    if (!authResult?.data?.user || authResult.error) return reply({ error: "Sign in to ConfigKit to submit this form." }, 401);
    respondentUserId = form.settings?.oneResponsePerUser ? authResult.data.user.id : null;
  }
  if (form.response_limit) {
    const { count } = await admin.from("configkit_form_submissions").select("id", { count: "exact", head: true }).eq("form_id", form.id);
    if ((count || 0) >= form.response_limit) return reply({ error: form.settings?.closedMessage || "This form has reached its response limit." }, 409);
  }
  if (respondentUserId) {
    const { data: prior } = await admin.from("configkit_form_submissions").select("id").eq("form_id", form.id).eq("respondent_user_id", respondentUserId).maybeSingle();
    if (prior) return reply({ error: "You have already submitted a response to this form." }, 409);
  }
  const validationError = validateAnswers(form.fields, body.answers);
  if (validationError) return reply({ error: validationError }, 400);
  const { error: insertError } = await admin.from("configkit_form_submissions").insert({
    form_id: form.id,
    answers: body.answers,
    ...(respondentUserId ? { respondent_user_id: respondentUserId } : {}),
  });
  if (insertError) {
    if (insertError.code === "23505" && respondentUserId) return reply({ error: "You have already submitted a response to this form." }, 409);
    if (insertError.code === "23514") return reply({ error: "This form is closed or has reached its response limit." }, 409);
    console.error("ConfigKit form submission failed:", insertError.message);
    return reply({ error: "Your response could not be saved. Please try again." }, 500);
  }
  await admin.from("configkit_form_events").insert({ form_id: form.id, event_type: "submit" });
  return reply({ ok: true });
});
