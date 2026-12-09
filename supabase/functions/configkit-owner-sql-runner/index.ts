import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const OWNER_ID = "dc7d85d3-e40c-4002-87ea-8df7f904a3ed";
const cors = {
  "Access-Control-Allow-Origin": "https://huynhw19.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const origin = req.headers.get("origin");
  if (origin && origin !== "https://huynhw19.github.io") return reply(403, { error: "Origin not allowed" });

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !anonKey || !serviceKey) return reply(500, { error: "SQL runner server configuration is incomplete" });

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token || token === authHeader) return reply(401, { error: "Sign in as the ConfigKit owner first" });

  try {
    const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await authClient.auth.getUser(token);
    if (error || data.user?.id !== OWNER_ID) return reply(403, { error: "Only the verified ConfigKit owner can run SQL" });

    const body = await req.json();
    const sql = typeof body.sql === "string" ? body.sql.trim() : "";
    const mode = ["read", "explain", "change"].includes(body.mode) ? body.mode : "";
    if (!sql || sql.length > 100000) return reply(400, { error: "Enter a SQL query under 100,000 characters" });
    if (!mode) return reply(400, { error: "Choose read, explain, or change mode" });
    if (mode === "change" && body.confirmed !== true) return reply(400, { error: "Confirm the database change before running it" });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: result, error: runError } = await admin.rpc("configkit_owner_execute_sql", { p_sql: sql, p_mode: mode });
    if (runError) return reply(400, { error: runError.message });
    return reply(200, { success: true, result });
  } catch (error) {
    return reply(400, { error: error instanceof Error ? error.message : "SQL execution failed" });
  }
});
