import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { parseHTML } from "npm:linkedom@0.18.12";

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
async function repositoryInstallationId(owner: string, repo: string) {
  const appId = (Deno.env.get("GITHUB_APP_ID") || "").trim();
  const privateKey = (Deno.env.get("GITHUB_PRIVATE_KEY") || "").trim();
  if (!appId || !privateKey) throw new Error("Configure GITHUB_APP_ID and GITHUB_PRIVATE_KEY in Supabase Edge Function secrets.");
  const jwt = await createAppJwt(appId, privateKey.replace(/\\n/g, "\n"));
  const response = await fetch(API + repoPath(owner, repo) + "/installation", {
    headers: { Authorization: "Bearer " + jwt, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 404) throw new Error("GitHub says the ConfigKit GitHub App is not installed on " + owner + "/" + repo + ". Check that the correct App is installed and this repository is selected.");
    throw new Error("GitHub could not look up this repository's App installation (HTTP " + response.status + "): " + (data.message || "Unknown error."));
  }
  if (!data.id) throw new Error("GitHub returned an installation record without an installation ID.");
  return String(data.id);
}
let cachedToken = "";
let cachedUntil = 0;
let cachedForInstallation = "";
async function installationToken(installationIdOverride = "") {
  const appId = (Deno.env.get("GITHUB_APP_ID") || "").trim();
  const privateKey = (Deno.env.get("GITHUB_PRIVATE_KEY") || "").trim();
  const installationId = String(installationIdOverride || Deno.env.get("GITHUB_INSTALLATION_ID") || "").trim();
  if (!appId || !privateKey || !installationId) {
    throw new Error("GitHub App setup is incomplete. Configure GITHUB_APP_ID and GITHUB_PRIVATE_KEY in Supabase Edge Function secrets.");
  }
  if (cachedToken && cachedForInstallation === installationId && cachedUntil > Date.now() + 60000) return cachedToken;
  const jwt = await createAppJwt(appId, privateKey.replace(/\\n/g, "\n"));
  const response = await fetch(API + "/app/installations/" + encodeURIComponent(installationId) + "/access_tokens", {
    method: "POST",
    headers: { Authorization: "Bearer " + jwt, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.token) throw new Error("GitHub could not create an installation token (HTTP " + response.status + "): " + (result.message || "Unknown error."));
  cachedToken = result.token;
  cachedForInstallation = installationId;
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

function safeCss(value: string) {
  const css = String(value || "");
  if (css.length > 250000 || /@import|url\s*\(|expression\s*\(|javascript:|behavior\s*:/i.test(css) || /-moz-binding/i.test(css)) {
    throw new Error("Styles contain a blocked external resource or unsafe CSS feature.");
  }
  return css;
}
function safeHref(value: string) {
  const v = String(value || "").trim();
  if (!v || v.startsWith("#") || v.startsWith("./") || v.startsWith("../") || v.startsWith("/") || !/^[a-z][a-z0-9+.-]*:/i.test(v)) return true;
  return /^(https:|mailto:|tel:)/i.test(v);
}
function sanitizePublishedHtml(source: string, css: string) {
  if (source.length > 250000) throw new Error("Each HTML page must be smaller than 250 KB.");
  const { document } = parseHTML(source);
  const blocked = new Set(["script","iframe","frame","frameset","object","embed","form","input","button","textarea","select","option","svg","math","canvas","video","audio","source","track","base","link","portal","template"]);
  const allowed = new Set(["a","abbr","article","aside","b","blockquote","br","caption","code","dd","div","dl","dt","em","figcaption","figure","footer","h1","h2","h3","h4","h5","h6","header","hr","i","img","li","main","meta","nav","ol","p","pre","section","small","span","strong","style","sub","sup","table","tbody","td","th","thead","tr","u","ul"]);
  for (const node of Array.from(document.querySelectorAll("*")) as any[]) {
    const tag = String(node.tagName || "").toLowerCase();
    if (blocked.has(tag) || !allowed.has(tag)) { node.remove(); continue; }
    for (const attr of Array.from(node.attributes || []) as any[]) {
      const name = String(attr.name || "").toLowerCase();
      const value = String(attr.value || "");
      if (name.startsWith("on") || name === "srcdoc" || name === "formaction" || name === "contenteditable" || name === "autofocus") { node.removeAttribute(attr.name); continue; }
      if (name === "style") {
        try { node.setAttribute("style", safeCss(value)); } catch { node.removeAttribute("style"); }
        continue;
      }
      if (name === "href" && !safeHref(value)) { node.removeAttribute(attr.name); continue; }
      if (name === "src" && !safeHref(value)) { node.removeAttribute(attr.name); continue; }
      if (!(["id","class","title","lang","dir","role","href","src","alt","width","height","loading","decoding","colspan","rowspan","scope","datetime","target","rel","style","name","content","property","charset"].includes(name) || name.startsWith("aria-") || name.startsWith("data-"))) {
        node.removeAttribute(attr.name);
      }
    }
    if (tag === "a" && node.getAttribute("target") === "_blank") node.setAttribute("rel", "noopener noreferrer");
    if (tag === "img") {
      const src = node.getAttribute("src") || "";
      if (!src || !safeHref(src)) node.remove();
      else { node.setAttribute("loading","lazy"); node.setAttribute("decoding","async"); }
    }
  }
  let html = document.documentElement;
  if (!html) throw new Error("Could not parse the HTML page.");
  let head = document.head;
  if (!head) { head = document.createElement("head"); html.insertBefore(head, html.firstChild); }
  let body = document.body;
  if (!body) { body = document.createElement("body"); html.appendChild(body); }
  for (const meta of Array.from(head.querySelectorAll("meta[http-equiv],meta[http-equiv]")) as any[]) meta.remove();
  const title = head.querySelector("title") || document.createElement("title");
  if (!title.parentNode) head.appendChild(title);
  if (!title.textContent?.trim()) title.textContent = "Made with ConfigKit";
  const charset = document.createElement("meta"); charset.setAttribute("charset","utf-8"); head.prepend(charset);
  const viewport = document.createElement("meta"); viewport.setAttribute("name","viewport"); viewport.setAttribute("content","width=device-width,initial-scale=1"); head.appendChild(viewport);
  const style = document.createElement("style");
  style.textContent = safeCss(css) + "\\n" + Array.from(head.querySelectorAll("style")).map((n:any)=>safeCss(n.textContent || "")).join("\\n");
  for (const old of Array.from(head.querySelectorAll("style")) as any[]) old.remove();
  head.appendChild(style);
  const csp = document.createElement("meta");
  csp.setAttribute("http-equiv","Content-Security-Policy");
  csp.setAttribute("content","default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src https: data:; script-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
  head.appendChild(csp);
  return "<!doctype html>\\n" + document.toString();
}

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
        ...(!secretDiagnostics.privateKeyPresent ? ["GITHUB_PRIVATE_KEY"] : [])
      ];
      if (missing.length) return json({ ok: true, result: { connected: false, appClientIdConfigured: Boolean(Deno.env.get("GITHUB_APP_CLIENT_ID")), missing, secretDiagnostics, repository: owner + "/" + repo } });
      try {
        // Resolve the installation ID directly from GitHub for this repository.
        // GITHUB_INSTALLATION_ID remains optional for older deployments.
        const actualInstallationId = await repositoryInstallationId(owner, repo);
        await installationToken(actualInstallationId);
        return json({ ok: true, result: { connected: true, appClientIdConfigured: Boolean(Deno.env.get("GITHUB_APP_CLIENT_ID")), missing: [], installationIdResolved: true, repository: owner + "/" + repo } });
      } catch (connectionError) {
        return json({ ok: true, result: { connected: false, appClientIdConfigured: Boolean(Deno.env.get("GITHUB_APP_CLIENT_ID")), missing: [], connectionError: connectionError instanceof Error ? connectionError.message : "GitHub App validation failed.", repository: owner + "/" + repo } });
      }
    }
    const resolvedInstallationId = await repositoryInstallationId(owner, repo);
    const token = await installationToken(resolvedInstallationId);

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
      case "create_folder": {
        const path = requiredText(input.path, "Folder path", 500).replace(/^\/+|\/+$/g, "");
        if (path.split("/").some((part: string) => !part || part === "." || part === "..")) throw new Error("Invalid folder path.");
        const folderFile = path + "/.gitkeep";
        const exists = await fetch(API + base + "/contents/" + folderFile.split("/").map(encodeURIComponent).join("/"), { headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } });
        if (exists.ok) throw new Error("This folder already exists or contains a .gitkeep file.");
        result = await gh(base + "/contents/" + folderFile.split("/").map(encodeURIComponent).join("/"), token, "PUT", { message: "Create folder " + path, content: btoa("ConfigKit folder placeholder\\n") });
        break;
      }
      case "download_file": {
        const path = requiredText(input.path, "File path", 500).split("/").map(encodeURIComponent).join("/");
        const file = await gh(base + "/contents/" + path, token);
        if (file.type !== "file") throw new Error("Select a file, not a folder.");
        if (Number(file.size || 0) > 900000) throw new Error("This file is too large for the in-app download. Use the file's GitHub raw download link.");
        result = { name: file.name, path: file.path, size: file.size, content_base64: String(file.content || "").replace(/\\s/g, "") };
        break;
      }
      case "delete_folder": {
        const folder = requiredText(input.path, "Folder path", 500).replace(/^\/+|\/+$/g, "");
        if (!folder || folder.split("/").some((part: string) => !part || part === "." || part === "..")) throw new Error("Invalid folder path. The repository root cannot be deleted.");
        const repository = await gh(base, token);
        const tree = await gh(base + "/git/trees/" + encodeURIComponent(repository.default_branch) + "?recursive=1", token);
        if (tree.truncated) throw new Error("GitHub truncated the repository tree. Delete a smaller folder.");
        const prefix = folder + "/";
        const files = (tree.tree || []).filter((item: any) => item.type === "blob" && String(item.path).startsWith(prefix));
        if (!files.length) throw new Error("Folder is empty or does not exist.");
        if (files.length > 25) throw new Error("Folder deletion is limited to 25 files per operation. Remove some files first.");
        let deletedCount = 0;
        for (const item of files) {
          const current = await gh(base + "/contents/" + String(item.path).split("/").map(encodeURIComponent).join("/"), token);
          if (current.sha !== item.sha) throw new Error("Folder changed during deletion at " + item.path + ". " + deletedCount + " files were deleted; refresh and review the folder.");
          await gh(base + "/contents/" + String(item.path).split("/").map(encodeURIComponent).join("/"), token, "DELETE", { message: "Delete " + item.path + " from ConfigKit folder manager", sha: current.sha });
          deletedCount++;
        }
        result = { folder, deleted_count: deletedCount };
        break;
      }
      case "export_folder": {
        const folder = String(input.path || "").replace(/^\/+|\/+$/g, "");
        if (folder.split("/").some((part: string) => part === "." || part === "..")) throw new Error("Invalid folder path.");
        const repository = await gh(base, token);
        const tree = await gh(base + "/git/trees/" + encodeURIComponent(repository.default_branch) + "?recursive=1", token);
        if (tree.truncated) throw new Error("GitHub truncated the repository tree. Export a smaller folder.");
        const prefix = folder ? folder + "/" : "";
        const entries = (tree.tree || []).filter((item: any) => item.type === "blob" && String(item.path).startsWith(prefix));
        if (!folder && entries.length > 100) throw new Error("Root export is limited to 100 files. Choose a smaller folder.");
        const selected = entries.filter((item: any) => !folder || String(item.path).slice(prefix.length).length > 0);
        if (selected.length > 100) throw new Error("Folder export is limited to 100 files.");
        let total = 0;
        const files = [];
        for (const item of selected) {
          if (Number(item.size || 0) > 500000) throw new Error("A file exceeds the 500 KB per-file export limit: " + item.path);
          const blob = await gh(base + "/git/blobs/" + encodeURIComponent(item.sha), token);
          if (blob.encoding !== "base64") throw new Error("GitHub returned an unsupported blob encoding for " + item.path);
          const content = String(blob.content || "").replace(/\\s/g, "");
          total += Math.floor(content.length * 3 / 4);
          if (total > 5000000) throw new Error("Folder export exceeds the 5 MB total limit. Choose a smaller folder.");
          files.push({ path: item.path, size: item.size, content_base64: content });
        }
        result = { folder, count: files.length, files };
        break;
      }
      case "move_file": {
        const from = requiredText(input.path, "Source file path", 500);
        const to = requiredText(input.to, "Destination file path", 500);
        if (from === to || [from, to].some(p => p.startsWith("/") || p.split("/").some(part => !part || part === "." || part === ".."))) throw new Error("Invalid source or destination path.");
        const oldPath = from.split("/").map(encodeURIComponent).join("/");
        const newPath = to.split("/").map(encodeURIComponent).join("/");
        const current = await gh(base + "/contents/" + oldPath, token);
        const expectedSha = requiredText(input.sha, "File SHA", 100);
        if (current.type !== "file" || current.sha !== expectedSha) throw new Error("The source file changed. Reopen it before moving.");
        const destination = await fetch(API + base + "/contents/" + newPath, { headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } });
        if (destination.ok) throw new Error("The destination already exists.");
        const created = await gh(base + "/contents/" + newPath, token, "PUT", { message: "Move " + from + " to " + to, content: String(current.content || "").replace(/\\s/g, "") });
        try {
          await gh(base + "/contents/" + oldPath, token, "DELETE", { message: "Remove old path after move to " + to, sha: expectedSha });
        } catch (error) {
          throw new Error("The destination was created, but the old file could not be removed. Check both paths before retrying. " + (error instanceof Error ? error.message : ""));
        }
        result = { path: to, sha: created.content?.sha || "", commit: created.commit?.sha || "" };
        break;
      }
      case "read_file": {
        const path = requiredText(input.path, "File path", 500).split("/").map(encodeURIComponent).join("/");
        const file = await gh(base + "/contents/" + path, token);
        if (file.type !== "file") throw new Error("The selected path is not a file.");
        const decoded = atob(String(file.content || "").replace(/\s/g, ""));
        const bytes = Uint8Array.from(decoded, c => c.charCodeAt(0));
        result = { name: file.name, path: file.path, sha: file.sha, size: file.size, content: new TextDecoder().decode(bytes) };
        break;
      }

      case "publish_site": {
        const slug = cleanSegment(input.slug, "site name", 60).toLowerCase();
        if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(slug) || ["admin","api","assets","configkit","dashboard","kids-zone","login","published-sites"].includes(slug)) throw new Error("Choose a different site name using letters, numbers and hyphens.");
        if (!Array.isArray(input.files) || input.files.length < 1 || input.files.length > 20) throw new Error("Publish between 1 and 20 website files.");
        const prefix = "published-sites/" + slug + "/";
        const prepared: { path: string; content: string }[] = [];
        let totalBytes = 0;
        let css = "";
        for (const entry of input.files) {
          const name = String(entry?.name || "").trim();
          if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(name) || name.startsWith(".") || name.includes("..")) throw new Error("Invalid website file name: " + name);
          const ext = name.split(".").pop()?.toLowerCase() || "";
          if (!["html","css","txt"].includes(ext)) throw new Error("Only HTML, CSS and TXT files can be published to this shared ConfigKit Pages origin. JavaScript and active content are blocked for safety.");
          const content = String(entry?.content ?? "");
          if (content.length > 250000) throw new Error(name + " exceeds the 250 KB file limit.");
          totalBytes += new TextEncoder().encode(content).length;
          if (totalBytes > 1000000) throw new Error("The complete website must be smaller than 1 MB.");
          if (ext === "css") css = safeCss(content);
          prepared.push({ path: name, content });
        }
        if (!prepared.some(file => file.path.toLowerCase() === "index.html")) throw new Error("Your website needs an index.html homepage.");
        const finalFiles = prepared.map(file => ({
          path: prefix + file.path,
          content: file.path.toLowerCase().endsWith(".html") ? sanitizePublishedHtml(file.content, css) : file.path.toLowerCase().endsWith(".css") ? safeCss(file.content) : file.content
        }));
        const repository = await gh(base, token);
        const branch = "main";
        const ref = await gh(base + "/git/ref/heads/" + branch, token);
        const parentSha = ref.object?.sha;
        if (!parentSha) throw new Error("Could not resolve the main branch commit.");
        const commitData = await gh(base + "/git/commits/" + encodeURIComponent(parentSha), token);
        const currentTree = await gh(base + "/git/trees/" + encodeURIComponent(commitData.tree?.sha), token);
        if (currentTree.truncated) throw new Error("GitHub's repository tree is truncated; publishing is paused for safety.");
        const markerPath = prefix + ".configkit-published";
        const existing = (currentTree.tree || []).filter((item:any) => item.type === "blob" && String(item.path).startsWith(prefix));
        if (existing.length) {
          const marker = existing.find((item:any) => item.path === markerPath);
          if (!marker) throw new Error("That site address is already in use by another repository folder. Choose a new site name.");
          const markerBlob = await gh(base + "/git/blobs/" + encodeURIComponent(marker.sha), token);
          const markerText = atob(String(markerBlob.content || "").replace(/\\s/g,""));
          if (markerText !== "ConfigKit published site\\n") throw new Error("The existing folder is not a verified ConfigKit-published site. Choose another name.");
        }
        const blobs = await Promise.all(finalFiles.map(async file => {
          const blob = await gh(base + "/git/blobs", token, "POST", { content: file.content, encoding: "utf-8" });
          return { path: file.path, mode: "100644", type: "blob", sha: blob.sha };
        }));
        const markerBlob = await gh(base + "/git/blobs", token, "POST", { content: "ConfigKit published site\\n", encoding: "utf-8" });
        blobs.push({ path: markerPath, mode: "100644", type: "blob", sha: markerBlob.sha });
        const newPaths = new Set(blobs.map(item => item.path));
        const removals = existing.filter((item:any) => !newPaths.has(item.path)).map((item:any) => ({ path: item.path, sha: null }));
        const tree = await gh(base + "/git/trees", token, "POST", { base_tree: commitData.tree.sha, tree: [...blobs, ...removals] });
        const commit = await gh(base + "/git/commits", token, "POST", {
          message: "Publish ConfigKit website: " + slug,
          tree: tree.sha,
          parents: [parentSha]
        });
        await gh(base + "/git/refs/heads/" + branch, token, "PATCH", { sha: commit.sha, force: false });
        result = { slug, url: "https://huynhw19.github.io/" + prefix, commit: commit.sha, files: finalFiles.length, public: true, javascript_enabled: false };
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
      case "delete_file": {
        const path = requiredText(input.path, "File path", 500).split("/").map(encodeURIComponent).join("/");
        const current = await gh(base + "/contents/" + path, token);
        const expectedSha = requiredText(input.sha, "File SHA", 100);
        if (current.sha !== expectedSha) throw new Error("The file changed since it was opened. Reopen it and review the latest version before deleting.");
        result = await gh(base + "/contents/" + path, token, "DELETE", { message: requiredText(input.message || ("Delete " + input.path), "Commit message", 200), sha: expectedSha, ...(input.branch ? { branch: cleanSegment(input.branch, "branch name", 250) } : {}) });
        break;
      }
      case "delete_branch": {
        const branch = requiredText(input.branch, "branch name", 250);
        if (branch.startsWith("/") || branch.endsWith("/") || branch.split("/").some(part => !/^[A-Za-z0-9_.-]+$/.test(part) || part === "." || part === "..")) throw new Error("Invalid branch name.");
        const repository = await gh(base, token);
        if (branch === repository.default_branch) throw new Error("The default branch cannot be deleted.");
        result = await gh(base + "/git/refs/heads/" + branch.split("/").map(encodeURIComponent).join("/"), token, "DELETE");
        break;
      }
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
      case "labels":
        result = await gh(base + "/labels?per_page=100", token);
        break;
      case "create_label": {
        const name = requiredText(input.name, "Label name", 50);
        const color = String(input.color || "1d76db").replace(/^#/, "");
        if (!/^[0-9a-fA-F]{6}$/.test(color)) throw new Error("Label color must be six hexadecimal characters.");
        result = await gh(base + "/labels", token, "POST", { name, color });
        break;
      }
      case "delete_label": {
        const name = requiredText(input.name, "Label name", 50);
        result = await gh(base + "/labels/" + encodeURIComponent(name), token, "DELETE");
        break;
      }
      case "milestones":
        result = await gh(base + "/milestones?state=all&per_page=100", token);
        break;
      case "create_milestone": {
        const title = requiredText(input.title, "Milestone title", 240);
        result = await gh(base + "/milestones", token, "POST", { title });
        break;
      }
      case "delete_milestone": {
        const number = Number(input.number);
        if (!Number.isSafeInteger(number) || number < 1) throw new Error("Enter a valid milestone number.");
        result = await gh(base + "/milestones/" + number, token, "DELETE");
        break;
      }
      case "issues":
        result = await gh(base + "/issues?state=" + (input.state === "closed" ? "closed" : "open") + "&per_page=50", token);
        break;
      case "create_issue":
        result = await gh(base + "/issues", token, "POST", {
          title: requiredText(input.title, "Issue title", 240),
          body: String(input.body || "").slice(0, 60000)
        });
        break;
      case "update_issue_state": {
        const number = Number(input.number);
        if (!Number.isSafeInteger(number) || number < 1) throw new Error("Enter a valid issue number.");
        const state = input.state === "closed" ? "closed" : input.state === "open" ? "open" : "";
        if (!state) throw new Error("Choose open or closed.");
        result = await gh(base + "/issues/" + number, token, "PATCH", { state });
        break;
      }
      case "update_issue_details": {
        const number = Number(input.number);
        if (!Number.isSafeInteger(number) || number < 1) throw new Error("Enter a valid issue number.");
        const payload: Record<string, unknown> = {};
        if (typeof input.title === "string" && input.title.trim()) payload.title = requiredText(input.title, "Issue title", 240);
        if (typeof input.body === "string") payload.body = input.body.slice(0, 60000);
        if (!Object.keys(payload).length) throw new Error("Provide a title or body.");
        result = await gh(base + "/issues/" + number, token, "PATCH", payload);
        break;
      }
      case "pulls":
        result = await gh(base + "/pulls?state=" + (input.state === "closed" ? "closed" : "open") + "&per_page=50", token);
        break;
      case "close_pull": {
        const number = Number(input.number);
        if (!Number.isSafeInteger(number) || number < 1) throw new Error("Enter a valid pull request number.");
        const current = await gh(base + "/pulls/" + number, token);
        if (current.state !== "open" || current.merged) throw new Error("Only an open, unmerged pull request can be closed.");
        result = await gh(base + "/pulls/" + number, token, "PATCH", { state: "closed" });
        break;
      }
      case "pull_details": {
        const number = Number(input.number);
        if (!Number.isSafeInteger(number) || number < 1) throw new Error("Enter a valid pull request number.");
        const pull = await gh(base + "/pulls/" + number, token);
        result = {
          number: pull.number, title: pull.title, state: pull.state, draft: pull.draft,
          merged: pull.merged, mergeable: pull.mergeable, mergeable_state: pull.mergeable_state,
          head: pull.head?.ref, base: pull.base?.ref, user: pull.user?.login,
          html_url: pull.html_url, updated_at: pull.updated_at
        };
        break;
      }
      case "merge_pull": {
        const number = Number(input.number);
        if (!Number.isSafeInteger(number) || number < 1) throw new Error("Enter a valid pull request number.");
        const method = ["merge", "squash", "rebase"].includes(String(input.merge_method)) ? String(input.merge_method) : "squash";
        const pull = await gh(base + "/pulls/" + number, token);
        if (pull.state !== "open") throw new Error("This pull request is not open.");
        if (pull.draft) throw new Error("Draft pull requests cannot be merged. Mark it ready for review first.");
        if (pull.merged) throw new Error("This pull request is already merged.");
        if (pull.mergeable === false) throw new Error("GitHub reports merge conflicts. Resolve them before merging.");
        if (pull.mergeable !== true) throw new Error("GitHub has not finished checking mergeability. Inspect again in a moment.");
        result = await gh(base + "/pulls/" + number + "/merge", token, "PUT", {
          merge_method: method,
          ...(input.commit_title ? { commit_title: String(input.commit_title).slice(0, 240) } : {}),
          ...(input.commit_message ? { commit_message: String(input.commit_message).slice(0, 60000) } : {})
        });
        break;
      }
      case "compare_branches": {
        const baseBranch = cleanSegment(input.base, "base branch", 250);
        const headBranch = cleanSegment(input.head, "compare branch", 250);
        result = await gh(base + "/compare/" + encodeURIComponent(baseBranch) + "..." + encodeURIComponent(headBranch), token);
        break;
      }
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
      case "rerun_workflow": {
        const id = Number(input.run_id);
        if (!Number.isSafeInteger(id) || id < 1) throw new Error("Enter a valid workflow run ID.");
        result = await gh(base + "/actions/runs/" + id + "/rerun", token, "POST", {});
        break;
      }
      case "cancel_workflow": {
        const id = Number(input.run_id);
        if (!Number.isSafeInteger(id) || id < 1) throw new Error("Enter a valid workflow run ID.");
        const current = await gh(base + "/actions/runs/" + id, token);
        if (!["queued", "in_progress", "requested", "waiting", "pending"].includes(current.status)) throw new Error("This workflow run is not currently cancellable.");
        result = await gh(base + "/actions/runs/" + id + "/cancel", token, "POST", {});
        break;
      }
      case "dispatch_workflow":
        result = await gh(base + "/actions/workflows/" + encodeURIComponent(String(input.workflow_id || "")) + "/dispatches", token, "POST", {
          ref: cleanSegment(input.ref || "main", "workflow branch", 250),
          inputs: input.inputs && typeof input.inputs === "object" ? input.inputs : {}
        });
        break;
      case "releases":
        result = await gh(base + "/releases?per_page=50", token);
        break;
      case "update_release": {
        const id = Number(input.release_id);
        if (!Number.isSafeInteger(id) || id < 1) throw new Error("Enter a valid release ID.");
        const payload: Record<string, unknown> = {};
        if (typeof input.title === "string" && input.title.trim()) payload.name = requiredText(input.title, "Release title", 240);
        if (typeof input.body === "string") payload.body = input.body.slice(0, 60000);
        if (!Object.keys(payload).length) throw new Error("Provide a release title or notes.");
        result = await gh(base + "/releases/" + id, token, "PATCH", payload);
        break;
      }
      case "delete_release": {
        const id = Number(input.release_id);
        if (!Number.isSafeInteger(id) || id < 1) throw new Error("Enter a valid release ID.");
        result = await gh(base + "/releases/" + id, token, "DELETE");
        break;
      }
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
      case "create_tag":
      case "update_tag": {
        const tag = requiredText(input.tag, "Tag name", 100);
        if (tag.startsWith("/") || tag.endsWith("/") || tag.split("/").some((part: string) => !/^[A-Za-z0-9_.-]+$/.test(part) || part === "." || part === "..")) throw new Error("Invalid tag name.");
        const target = requiredText(input.target, "Tag target", 250);
        let targetSha = target;
        if (!/^[0-9a-f]{40}$/i.test(target)) {
          const branch = await gh(base + "/git/ref/heads/" + target.split("/").map(encodeURIComponent).join("/"), token);
          targetSha = branch.object?.sha || "";
        }
        if (!/^[0-9a-f]{40}$/i.test(targetSha)) throw new Error("GitHub did not return a valid commit SHA for that target.");
        if (action === "create_tag") {
          result = await gh(base + "/git/refs", token, "POST", { ref: "refs/tags/" + tag, sha: targetSha });
        } else {
          result = await gh(base + "/git/refs/tags/" + tag.split("/").map(encodeURIComponent).join("/"), token, "PATCH", { sha: targetSha, force: true });
        }
        break;
      }
      case "delete_tag": {
        const tag = requiredText(input.tag, "Tag name", 100);
        if (tag.startsWith("/") || tag.endsWith("/") || tag.split("/").some((part: string) => !/^[A-Za-z0-9_.-]+$/.test(part) || part === "." || part === "..")) throw new Error("Invalid tag name.");
        result = await gh(base + "/git/refs/tags/" + tag.split("/").map(encodeURIComponent).join("/"), token, "DELETE");
        break;
      }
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
