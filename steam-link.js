(() => {
  const config = window.CONFIGKIT_AUTH || {};
  const host = document.getElementById("providers");
  if (!host || !config.supabaseUrl || !config.supabaseAnonKey || !window.supabase?.createClient) return;

  const section = document.createElement("section");
  section.className = "notice";
  section.id = "configkit-steam-link";
  section.setAttribute("aria-labelledby", "steam-link-title");
  section.innerHTML = '<h3 id="steam-link-title">Steam account</h3><p id="steam-link-description">Link your Steam account to your existing ConfigKit account. New ConfigKit accounts are not created through Steam.</p><p id="steam-link-status" role="status" aria-live="polite">Checking Steam connection…</p><div class="actions"><button id="steam-link-connect" type="button">Connect Steam</button><button id="steam-link-disconnect" class="danger" type="button" hidden>Disconnect Steam</button></div>';
  host.parentElement.appendChild(section);

  const statusNode = section.querySelector("#steam-link-status");
  const connect = section.querySelector("#steam-link-connect");
  const disconnect = section.querySelector("#steam-link-disconnect");
  // Reuse the exact ConfigKit auth client used by account-settings.html. A second
  // client can use different auth storage/options and incorrectly appear signed out.
  const client = config.getClient
    ? config.getClient({ auth: { experimental: { passkey: true } } })
    : config.createClient
      ? config.createClient({ auth: { experimental: { passkey: true } } })
      : window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
  const endpoint = config.supabaseUrl.replace(/\/$/, "") + "/functions/v1/configkit-steam-link";

  const params = new URLSearchParams(location.search);
  const result = params.get("steam");
  const messages = {
    linked: "Steam was successfully linked to this ConfigKit account. 🎮",
    "already-linked": "That Steam account is already linked to a different ConfigKit account, or this ConfigKit account already has a Steam connection.",
    invalid: "Steam could not verify this response. Please try connecting again.",
    expired: "The Steam linking request expired. Please try again.",
    replayed: "This Steam response has already been used. Please start a new linking request.",
    "verification-failed": "Steam verification is temporarily unavailable. Please try again.",
    error: "Steam could not be connected. Please try again."
  };
  if (result && messages[result]) {
    statusNode.textContent = messages[result];
    params.delete("steam");
    const query = params.toString();
    history.replaceState({}, "", location.pathname + (query ? "?" + query : "") + location.hash);
  }

  async function request(action) {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session?.access_token) throw new Error("Please sign in to ConfigKit again.");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + data.session.access_token,
        "apikey": config.supabaseAnonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Steam connection request failed.");
    return payload;
  }

  async function refresh() {
    try {
      const state = await request("status");
      if (state.linked) {
        statusNode.textContent = "Connected to Steam account ending in " + state.steam_id.slice(-4) + ".";
        connect.hidden = true;
        disconnect.hidden = false;
      } else {
        statusNode.textContent = "No Steam account is linked. Connect an existing Steam account below.";
        connect.hidden = false;
        disconnect.hidden = true;
      }
    } catch (error) {
      statusNode.textContent = error.message || "Could not check Steam connection.";
      connect.disabled = true;
      disconnect.disabled = true;
    }
  }

  connect.addEventListener("click", async () => {
    connect.disabled = true;
    statusNode.textContent = "Starting secure Steam connection…";
    try {
      const result = await request("start");
      if (!result.auth_url || !result.auth_url.startsWith("https://steamcommunity.com/openid/login?")) {
        throw new Error("Steam returned an unexpected sign-in address.");
      }
      location.assign(result.auth_url);
    } catch (error) {
      statusNode.textContent = error.message || "Could not start Steam connection.";
      connect.disabled = false;
    }
  });

  disconnect.addEventListener("click", async () => {
    if (!confirm("Disconnect Steam from this ConfigKit account? Your ConfigKit account will remain active.")) return;
    disconnect.disabled = true;
    statusNode.textContent = "Disconnecting Steam…";
    try {
      await request("unlink");
      statusNode.textContent = "Steam has been disconnected.";
      await refresh();
    } catch (error) {
      statusNode.textContent = error.message || "Could not disconnect Steam.";
    } finally {
      disconnect.disabled = false;
    }
  });

  refresh();
})();