import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const OWNER_ID = "dc7d85d3-e40c-4002-87ea-8df7f904a3ed";
const API = "https://api.github.com";
const cors = {
  "Access-Control-Allow-Origin": "https://huynhw19.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}
function b64url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function derLength(length: number): Uint8Array {
  if (length < 128) return new Uint8Array([length]);
  const bytes: number[] = [];
  let n = length;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>>= 8;
  }
  return new Uint8Array([0x80 | bytes.length, ...bytes]);
}
function der(tag: number, value: Uint8Array): Uint8Array {
  return new Uint8Array([tag, ...derLength(value.length), ...value]);
}
function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
function pemBytes(pem: string) {
  const normalized = pem
    .replaceAll("\\\\r\\\\n", "\n")
    .replaceAll("\\\\n", "\n")
    .replaceAll("\\r\\n", "\n")
    .replaceAll("\\n", "\n")
    .trim();
  const match = normalized.match(/-----BEGIN (RSA )?PRIVATE KEY-----([\s\S]*?)-----END (RSA )?PRIVATE KEY-----/);
  if (!match) throw new Error("Unsupported GitHub private-key PEM. Expected PRIVATE KEY or RSA PRIVATE KEY format.");
  const body = match[2].replace(/\s/g, "");
  const binary = atob(body);
  const keyDer = Uint8Array.from(binary, c => c.charCodeAt(0));

  // GitHub-generated RSA PRIVATE KEY files are PKCS#1. WebCrypto imports
  // PKCS#8, so wrap the PKCS#1 bytes in the standard rsaEncryption envelope.
  if (match[1]) {
    const version = new Uint8Array([0x02, 0x01, 0x00]);
    const rsaEncryptionOid = new Uint8Array([
      0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00
    ]);
    return der(0x30, concatBytes(version, rsaEncryptionOid, der(0x04, keyDer)));
  }
  return keyDer;
}
async function createAppJwt(appId: string, pem: string) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId })));
  const signingInput = header + "." + payload;
  const key = await crypto.subtle.importKey(
    "pkcs8", pemBytes(pem),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false, ["sign"]
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(signingInput));
  return signingInput + "." + b64url(new Uint8Array(signature));
}
let cachedToken = "";
let cachedUntil = 0;
async function installationToken() {
  if (cachedToken && cachedUntil > Date.now() + 60000) return cachedToken;
  const appId = (Deno.env.get("GITHUB_APP_ID") || "").trim();
  const privateKey = (Deno.env.get("GITHUB_PRIVATE_KEY") || "").trim();
  const installationId = (Deno.env.get("GITHUB_INSTALLATION_ID") || "").trim();
  if (!appId || !privateKey || !installationId) {
    throw new Error("GitHub App setup is incomplete. Configure GITHUB_APP_ID, GITHUB_PRIVATE_KEY and GITHUB_INSTALLATION_ID in Supabase Edge Function secrets.");
  }
  const jwt = await createAppJwt(appId, privateKey.replace(/\\n/g, "\n"));
  const response = await fetch(API + "/app/installations/" + encodeURIComponent(installationId) + "/access_tokens", {
    method: "POST",
    headers: { Authorization: "Bearer " + jwt, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.token) throw new Error("GitHub App could not create an installation token. Check its installation, private key and repository permissions. " + (result.message || ""));
  cachedToken = result.token;
  cachedUntil = Date.parse(result.expires_at || "") || Date.now() + 3300000;
  return cachedToken;
}
async function gh(path: string, token: string, method = "GET", body?: unknown) {
  const response = await fetch(API + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const raw = await response.text();
  let data: any = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw.slice(0, 500) }; }
  if (!response.ok) {
    const message = data.message || ("GitHub returned HTTP " + response.status);
    throw new Error(message + " (HTTP " + response.status + ")");
  }
  return data;
}
function cleanSegment(value: unknown, label: string, max = 100) {
  const text = String(value || "").trim();
  if (!text || text.length > max || !/^[A-Za-z0-9_.-]+$/.test(text)) throw new Error("Invalid " + label + ".");
  return text;
}
function repoPath(owner: string, repo: string) { return "/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo); }
function requiredText(value: unknown, label: string, max = 5000) {
  const text = String(value || "").trim();
  if (!text || text.length > max) throw new Error(label + " is required (maximum " + max + " characters).");
  return text;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const origin = req.headers.get("Origin");
  if (origin && origin !== "https://huynhw19.github.io") return json({ error: "Origin not allowed." }, 403);

  try {
    const auth = req.headers.get("Authorization") || "";
    const publishableKeys = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}"); } catch { return {}; } })();
    const apiKey = Deno.env.get("SUPABASE_ANON_KEY") || publishableKeys.default || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    if (!auth.startsWith("Bearer ") || !apiKey || !supabaseUrl) return json({ error: "Sign in to ConfigKit first." }, 401);
    const userResponse = await fetch(supabaseUrl + "/auth/v1/user", {
      headers: { apikey: apiKey, Authorization: auth }
    });
    const user = await userResponse.json().catch(() => ({}));
    if (!userResponse.ok || user.id !== OWNER_ID) return json({ error: "Owner access required." }, 403);

    const input = await req.json();
    const action = String(input.action || "");
    const owner = cleanSegment(input.owner || "huynhw19", "repository owner");
    const repo = cleanSegment(input.repo || "huynhw19.github.io", "repository name");
    const base = repoPath(owner, repo);

    // The status check never mints a token or reveals any secret values.
    if (action === "status") {
      const appIdValue = (Deno.env.get("GITHUB_APP_ID") || "").trim();
      const privateKeyValue = (Deno.env.get("GITHUB_PRIVATE_KEY") || "").trim();
      const installationIdValue = (Deno.env.get("GITHUB_INSTALLATION_ID") || "").trim();
      const secretDiagnostics = {
        appIdPresent: Boolean(appIdValue),
        appIdLooksNumeric: /^[0-9]+$/.test(appIdValue),
        privateKeyPresent: Boolean(privateKeyValue),
        privateKeyPemHeaderPresent: privateKeyValue.includes("-----BEGIN") && privateKeyValue.includes("PRIVATE KEY-----"),
        installationIdPresent: Boolean(installationIdValue),
        installationIdLooksNumeric: /^[0-9]+$/.test(installationIdValue)
      };
      const missing = [
        ...(!secretDiagnostics.appIdPresent ? ["GITHUB_APP_ID"] : []),
        ...(!secretDiagnostics.privateKeyPresent ? ["GITHUB_PRIVATE_KEY"] : []),
        ...(!secretDiagnostics.installationIdPresent ? ["GITHUB_INSTALLATION_ID"] : [])
      ];
      if (missing.length) return json({ ok: true, result: { connected: false, appClientIdConfigured: Boolean(Deno.env.get("GITHUB_APP_CLIENT_ID")), missing, secretDiagnostics, repository: owner + "/" + repo } });
      try {
        // Verify the installation from GitHub itself before attempting token creation.
        // This prevents a stale/wrong installation ID from producing an opaque 404.
        const appJwt = await createAppJwt(appIdValue, privateKeyValue.replace(/\\\\n/g, "\\n"));
        const repoInstallResponse = await fetch(API + repoPath(owner, repo) + "/installation", {
          headers: { Authorization: "Bearer " + appJwt, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
        });
        const repoInstall = await repoInstallResponse.json().catch(() => ({}));
        if (!repoInstallResponse.ok) {
          if (repoInstallResponse.status === 404) {
            const listResponse = await fetch(API + "/app/installations?per_page=100", {
              headers: { Authorization: "Bearer " + appJwt, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
            });
            const listData = await listResponse.json().catch(() => []);
            const accountInstalls = Array.isArray(listData) ? listData.filter((item: any) => String(item.account?.login || "").toLowerCase() === owner.toLowerCase()).map((item: any) => ({ id: item.id, account: item.account?.login, repositorySelection: item.repository_selection })) : [];
            return json({ ok: true, result: { connected: false, appClientIdConfigured: Boolean(Deno.env.get("GITHUB_APP_CLIENT_ID")), missing: [], connectionError: "GitHub confirms this App has no installation for " + owner + "/" + repo + ". Check that the ConfigKit GitHub App (not another GitHub App) is installed on this account and that this repository is selected.", appInstallationsForOwner: accountInstalls, repository: owner + "/" + repo } });
          }
          throw new Error("GitHub could not verify the repository installation (HTTP " + repoInstallResponse.status + ").");
        }
        const actualInstallationId = String(repoInstall.id || "");
        const configuredInstallationId = installationIdValue;
        if (!actualInstallationId || actualInstallationId !== configuredInstallationId) {
          return json({ ok: true, result: { connected: false, appClientIdConfigured: Boolean(Deno.env.get("GITHUB_APP_CLIENT_ID")), missing: [], connectionError: "The configured GITHUB_INSTALLATION_ID does not match the installation GitHub reports for this repository.", configuredInstallationId, correctInstallationId: actualInstallationId || null, installationAccount: repoInstall.account?.login || null, repositorySelection: repoInstall.repository_selection || null, repository: owner + "/" + repo } });
        }
        await installationToken();
        return json({ ok: true, result: { connected: true, appClientIdConfigured: Boolean(Deno.env.get("GITHUB_APP_CLIENT_ID")), missing: [], installationAccount: repoInstall.account?.login || null, repositorySelection: repoInstall.repository_selection || null, repository: owner + "/" + repo } });
      }
    }
    const token = await installationToken();

    // Every operation is allow-listed. No arbitrary GitHub URL or endpoint can be supplied.
    let result: unknown;
    switch (action) {
      case "repositories":
        result = await gh("/installation/repositories?per_page=100", token);
        break;
      case "repository":
        result = await gh(base, token);
        break;
      case "contents":
        result = await gh(base + "/contents" + (input.path ? "/" + String(input.path).split("/").map(encodeURIComponent).join("/") : ""), token);
        break;
      case "read_file": {
        const path = requiredText(input.path, "File path", 500).split("/").map(encodeURIComponent).join("/");
        const file = await gh(base + "/contents/" + path, token);
        if (file.type !== "file") throw new Error("The selected path is not a file.");
        const decoded = atob(String(file.content || "").replace(/\s/g, ""));
        const bytes = Uint8Array.from(decoded, c => c.charCodeAt(0));
        result = { name: file.name, path: file.path, sha: file.sha, size: file.size, content: new TextDecoder().decode(bytes) };
        break;
      }
      case "save_file": {
        const path = requiredText(input.path, "File path", 500).split("/").map(encodeURIComponent).join("/");
        const message = requiredText(input.message || "Update file from ConfigKit", "Commit message", 200);
        const content = requiredText(input.content, "File content", 900000);
        const bytes = new TextEncoder().encode(content);
        let binary = "";
        for (const byte of bytes) binary += String.fromCharCode(byte);
        const payload: Record<string, unknown> = { message, content: btoa(binary) };
        if (input.sha) payload.sha = requiredText(input.sha, "File SHA", 100);
        if (input.branch) payload.branch = cleanSegment(input.branch, "branch name", 250);
        result = await gh(base + "/contents/" + path, token, "PUT", payload);
        break;
      }
      case "branches":
        result = await gh(base + "/branches?per_page=100", token);
        break;
      case "create_branch": {
        const branch = cleanSegment(input.branch, "new branch name", 250);
        const from = cleanSegment(input.from || "main", "source branch", 250);
        const ref = await gh(base + "/git/ref/heads/" + encodeURIComponent(from), token);
        result = await gh(base + "/git/refs", token, "POST", { ref: "refs/heads/" + branch, sha: ref.object.sha });
        break;
      }
      case "commits":
        result = await gh(base + "/commits?per_page=30" + (input.branch ? "&sha=" + encodeURIComponent(cleanSegment(input.branch, "branch name", 250)) : ""), token);
        break;
      case "issues":
        result = await gh(base + "/issues?state=" + (input.state === "closed" ? "closed" : "open") + "&per_page=50", token);
        break;
      case "create_issue":
        result = await gh(base + "/issues", token, "POST", {
          title: requiredText(input.title, "Issue title", 240),
          body: String(input.body || "").slice(0, 60000)
        });
        break;
      case "pulls":
        result = await gh(base + "/pulls?state=" + (input.state === "closed" ? "closed" : "open") + "&per_page=50", token);
        break;
      case "create_pull":
        result = await gh(base + "/pulls", token, "POST", {
          title: requiredText(input.title, "Pull request title", 240),
          head: cleanSegment(input.head, "head branch", 250),
          base: cleanSegment(input.base || "main", "base branch", 250),
          body: String(input.body || "").slice(0, 60000)
        });
        break;
      case "workflows":
        result = await gh(base + "/actions/workflows?per_page=100", token);
        break;
      case "runs":
        result = await gh(base + "/actions/runs?per_page=30", token);
        break;
      case "dispatch_workflow":
        result = await gh(base + "/actions/workflows/" + encodeURIComponent(String(input.workflow_id || "")) + "/dispatches", token, "POST", {
          ref: cleanSegment(input.ref || "main", "workflow branch", 250),
          inputs: input.inputs && typeof input.inputs === "object" ? input.inputs : {}
        });
        break;
      case "releases":
        result = await gh(base + "/releases?per_page=50", token);
        break;
      case "create_release":
        result = await gh(base + "/releases", token, "POST", {
          tag_name: cleanSegment(input.tag, "release tag", 100),
          name: requiredText(input.title || input.tag, "Release title", 240),
          body: String(input.body || "").slice(0, 60000),
          draft: false,
          prerelease: Boolean(input.prerelease)
        });
        break;
      case "tags":
        result = await gh(base + "/tags?per_page=100", token);
        break;
      case "deployments":
        result = await gh(base + "/deployments?per_page=30", token);
        break;
      case "collaborators":
        result = await gh(base + "/collaborators?per_page=100", token);
        break;
      case "webhooks":
        result = await gh(base + "/hooks?per_page=100", token);
        break;
      case "pages":
        result = await gh(base + "/pages", token);
        break;
      case "environments":
        result = await gh(base + "/environments?per_page=100", token);
        break;
      case "branch_protection": {
        const branch = cleanSegment(input.branch || "main", "protected branch", 250);
        result = await gh(base + "/branches/" + encodeURIComponent(branch) + "/protection", token);
        break;
      }
      case "dependabot_alerts":
        result = await gh(base + "/dependabot/alerts?state=open&per_page=30", token);
        break;
      case "code_alerts":
        result = await gh(base + "/code-scanning/alerts?state=open&per_page=30", token);
        break;
      case "secret_alerts":
        result = await gh(base + "/secret-scanning/alerts?state=open&per_page=30", token);
        break;
      default:
        return json({ error: "Unknown or unavailable GitHub action." }, 400);
    }
    console.info("ConfigKit GitHub owner action", JSON.stringify({ action, ownerId: user.id, repository: owner + "/" + repo }));
    return json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "GitHub request failed.";
    console.error("ConfigKit GitHub action failed:", message.slice(0, 300));
    return json({ error: message }, 400);
  }
});
