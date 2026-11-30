import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE_ORIGIN = "https://huynhw19.github.io";
const headers = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
});
const cleanEmail = (value: unknown) => typeof value === "string" ? value.trim().toLowerCase().slice(0, 320) : "";
const emailPattern = /^[A-Z0-9.!#$%&'*+/=?^`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)*$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    if (req.headers.get("origin") !== SITE_ORIGIN) return new Response("Forbidden", { status: 403 });
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (req.headers.get("origin") !== SITE_ORIGIN) return json({ error: "This service is available through ConfigKit only." }, 403);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!token || !supabaseUrl || !anonKey || !serviceKey) return json({ error: "A valid signed-in ConfigKit session is required." }, 401);

  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user?.id || !authData.user.email) return json({ error: "Your session is invalid or expired. Please sign in again." }, 401);
  const user = authData.user;
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return json({ error: "Invalid JSON request." }, 400); }
  const action = typeof payload.action === "string" ? payload.action : "";
  const invitationId = typeof payload.invitation_id === "string" ? payload.invitation_id : "";

  if (action === "accept") {
    if (!/^[0-9a-f-]{36}$/i.test(invitationId)) return json({ error: "Invalid invitation." }, 400);
    const { data: invitation, error } = await admin.from("configkit_cloud_invitations")
      .select("id,workspace_id,email,role,status,expires_at").eq("id", invitationId).maybeSingle();
    if (error || !invitation) return json({ error: "This invitation could not be found." }, 404);
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) return json({ error: "Sign in with the email address this invitation was sent to." }, 403);
    if (invitation.status !== "pending" || new Date(invitation.expires_at).getTime() <= Date.now()) return json({ error: "This invitation has expired or is no longer active." }, 410);
    const { error: memberError } = await admin.from("configkit_cloud_workspace_members").upsert(
      { workspace_id: invitation.workspace_id, user_id: user.id, role: invitation.role },
      { onConflict: "workspace_id,user_id", ignoreDuplicates: true },
    );
    if (memberError) return json({ error: "Could not add you to the workspace. Please contact its administrator." }, 500);
    const { error: updateError } = await admin.from("configkit_cloud_invitations")
      .update({ status: "accepted", accepted_at: new Date().toISOString() }).eq("id", invitation.id).eq("status", "pending");
    if (updateError) return json({ error: "Your membership was added, but the invitation status could not be updated." }, 500);
    await admin.from("configkit_cloud_admin_audit").insert({
      workspace_id: invitation.workspace_id, actor_id: user.id, action: "invitation_accepted",
      target_type: "invitation", target_id: invitation.id, details: { role: invitation.role },
    });
    await admin.from("configkit_cloud_project_events").insert({
      workspace_id: invitation.workspace_id, actor_id: user.id,
      event_type: "member_joined", summary: "A new member accepted a workspace invitation.",
    });
    return json({ ok: true, workspace_id: invitation.workspace_id });
  }

  const workspaceId = typeof payload.workspace_id === "string" ? payload.workspace_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(workspaceId)) return json({ error: "Choose a valid workspace." }, 400);
  const { data: workspace, error: workspaceError } = await admin.from("configkit_cloud_workspaces")
    .select("id,owner_id,name").eq("id", workspaceId).maybeSingle();
  if (workspaceError || !workspace) return json({ error: "Workspace not found." }, 404);
  let actorRole = workspace.owner_id === user.id ? "owner" : null;
  if (!actorRole) {
    const { data: membership } = await admin.from("configkit_cloud_workspace_members")
      .select("role").eq("workspace_id", workspaceId).eq("user_id", user.id).maybeSingle();
    actorRole = membership?.role || null;
  }
  if (actorRole !== "owner" && actorRole !== "admin") return json({ error: "Only workspace owners and admins can manage invitations." }, 403);

  if (action === "list") {
    const { data, error } = await admin.from("configkit_cloud_invitations")
      .select("id,email,role,status,created_at,expires_at").eq("workspace_id", workspaceId)
      .eq("status", "pending").order("created_at", { ascending: false }).limit(30);
    if (error) return json({ error: "Could not load pending invitations." }, 500);
    return json({ invitations: data || [] });
  }

  if (action === "revoke") {
    if (!/^[0-9a-f-]{36}$/i.test(invitationId)) return json({ error: "Invalid invitation." }, 400);
    const { data, error } = await admin.from("configkit_cloud_invitations").update({ status: "revoked" })
      .eq("id", invitationId).eq("workspace_id", workspaceId).eq("status", "pending").select("id").maybeSingle();
    if (error) return json({ error: "Could not revoke this invitation." }, 500);
    if (!data) return json({ error: "This invitation is no longer pending." }, 409);
    await admin.from("configkit_cloud_admin_audit").insert({
      workspace_id: workspaceId, actor_id: user.id, action: "invitation_revoked",
      target_type: "invitation", target_id: invitationId, details: {},
    });
    return json({ ok: true });
  }

  if (action !== "create") return json({ error: "Unknown invitation action." }, 400);
  const email = cleanEmail(payload.email);
  const role = typeof payload.role === "string" ? payload.role : "";
  if (!emailPattern.test(email)) return json({ error: "Enter a valid email address." }, 400);
  if (email === user.email.toLowerCase()) return json({ error: "You are already a workspace member." }, 400);
  if (!["admin", "developer", "viewer"].includes(role)) return json({ error: "Choose a valid workspace role." }, 400);

  const { data: userPage, error: userPageError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (userPageError) return json({ error: "Could not check the invited account. Please try again." }, 500);
  const existingAuthUser = (userPage.users || []).find((entry: { email?: string }) => entry.email?.toLowerCase() === email);
  if (existingAuthUser) {
    const { data: existingMember, error: memberLookupError } = await admin.from("configkit_cloud_workspace_members")
      .select("user_id").eq("workspace_id", workspaceId).eq("user_id", existingAuthUser.id).maybeSingle();
    if (memberLookupError) return json({ error: "Could not verify workspace membership." }, 500);
    if (existingMember) return json({ error: "This person is already a workspace member." }, 409);
    return json({ error: "This email already has a ConfigKit account. Ask them to sign in, then add their existing account by user UUID." }, 409);
  }
  const { data: duplicate } = await admin.from("configkit_cloud_invitations").select("id")
    .eq("workspace_id", workspaceId).eq("email", email).eq("status", "pending").limit(1).maybeSingle();
  if (duplicate) return json({ error: "A pending invitation already exists for this email address." }, 409);

  const { data: invitation, error: insertError } = await admin.from("configkit_cloud_invitations").insert({
    workspace_id: workspaceId, email, role, invited_by: user.id,
  }).select("id,email,role,expires_at").single();
  if (insertError) return json({ error: "Could not create the invitation. Please try again." }, 500);

  const redirectTo = SITE_ORIGIN + "/cloud.html?cloud_invite=" + encodeURIComponent(invitation.id);
  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { configkit_cloud_invitation_id: invitation.id, configkit_cloud_workspace: workspace.name },
  });
  if (inviteError) {
    await admin.from("configkit_cloud_invitations").update({ status: "revoked" }).eq("id", invitation.id);
    const message = /already been registered|already registered|already exists/i.test(inviteError.message)
      ? "This email already has a ConfigKit account. Ask them to sign in, then add their existing account by user UUID for now."
      : "Supabase could not send the invitation email. Check the project's Auth email/SMTP configuration and allowed redirect URLs.";
    return json({ error: message }, 502);
  }
  await admin.from("configkit_cloud_admin_audit").insert({
    workspace_id: workspaceId, actor_id: user.id, action: "invitation_sent",
    target_type: "invitation", target_id: invitation.id, details: { role },
  });
  return json({ ok: true, invitation: { id: invitation.id, email, role, expires_at: invitation.expires_at } }, 201);
});
