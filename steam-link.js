(() => {
  const config = window.CONFIGKIT_AUTH || {};
  const host = document.getElementById("providers");
  if (!host || !config.supabaseUrl || !config.supabaseAnonKey || !window.supabase?.createClient) return;
  if (document.getElementById("configkit-steam-link")) return;

  const section = document.createElement("section");
  section.className = "notice";
  section.id = "configkit-steam-link";
  section.setAttribute("aria-labelledby", "steam-link-title");
  section.innerHTML = '<h3 id="steam-link-title">Steam account</h3><p id="steam-link-description">Link your Steam account to your existing ConfigKit account. Steam sign-in is not available yet.</p><p id="steam-link-status" role="status" aria-live="polite">Checking your ConfigKit session…</p><div class="actions"><button id="steam-link-connect" type="button" disabled>Connect Steam</button><button id="steam-link-disconnect" class="danger" type="button" hidden>Disconnect Steam</button></div>';
  host.parentElement.appendChild(section);

  const statusNode = section.querySelector("#steam-link-status");
  const connect = section.querySelector("#steam-link-connect");
  const disconnect = section.querySelector("#steam-link-disconnect");
  // Always use the page's shared ConfigKit client. Creating a second client can
  // contend for the same auth storage/lock and produce false signed-out checks.
  const client = config.getClient
    ? config.getClient({auth:{experimental:{passkey:true}}})
    : config.createClient({auth:{experimental:{passkey:true}}});
  const endpoint = config.supabaseUrl.replace(/\/$/, "") + "/functions/v1/configkit-steam-link";
  let signedIn = false;
  let refreshInFlight = null;

  const params = new URLSearchParams(location.search);
  const result = params.get("steam");
  const messages = {
    linked: "Steam was successfully linked to this ConfigKit account. 🎮",
    "already-linked": "That Steam account is already linked to a different ConfigKit account, or this ConfigKit account already has a Steam connection.",
    invalid: "Steam could not verify this response. Please try connecting again.",
    "assertion-invalid": "Steam returned an incomplete or mismatched verification response. ConfigKit has recorded the validation checks for diagnosis.",
    "state-error": "ConfigKit could not find the temporary Steam connection request. Please start again.",
    "nonce-expired": "Steam's verification response arrived outside the allowed time window. Please start again.",
    "steam-rejected": "Steam rejected the verification assertion. ConfigKit has recorded the safe verification result.",
    "nonce-save-failed": "ConfigKit could not record Steam's one-time verification receipt. Please try again later.",
    "account-save-failed": "Steam verification passed, but ConfigKit could not save the linked account. Please try again.",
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

  async function currentSession(forceRefresh = false) {
    let result = forceRefresh ? await client.auth.refreshSession() : await client.auth.getSession();
    if (result.error) throw result.error;
    if (!result.data.session?.access_token && !forceRefresh) {
      result = await client.auth.refreshSession();
      if (result.error) throw result.error;
    }
    return result.data.session || null;
  }

  async function callWithSession(action) {
    let session = await currentSession();
    if (!session?.access_token) throw new Error("You are signed out. Sign in to ConfigKit to manage Steam.");
    const send = token => fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "apikey": config.supabaseAnonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({action})
    });
    let response = await send(session.access_token);
    if (response.status === 401) {
      session = await currentSession(true);
      if (!session?.access_token) throw new Error("Your ConfigKit session expired. Sign in again, then reopen Account settings.");
      response = await send(session.access_token);
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Steam connection request failed.");
    return payload;
  }

  function showSignedOut(message) {
    signedIn = false;
    connect.disabled = true;
    disconnect.hidden = true;
    disconnect.disabled = true;
    statusNode.textContent = message || "Sign in to ConfigKit before linking or managing Steam.";
  }

  async function refresh() {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      try {
        const session = await currentSession();
        if (!session?.access_token) {
          showSignedOut("Sign in to ConfigKit before linking or managing Steam.");
          return;
        }
        signedIn = true;
        const state = await callWithSession("status");
        if (state.linked && state.steam_id) {
          statusNode.textContent = "Connected to Steam account ending in " + String(state.steam_id).slice(-4) + ".";
          connect.hidden = true;
          disconnect.hidden = false;
          disconnect.disabled = false;
        } else {
          statusNode.textContent = "No Steam account is linked. Connect your existing Steam account below.";
          connect.hidden = false;
          connect.disabled = false;
          disconnect.hidden = true;
        }
      } catch (error) {
        if (/signed out|session expired/i.test(error.message || "")) {
          showSignedOut(error.message);
        } else {
          connect.disabled = true;
          disconnect.disabled = true;
          statusNode.textContent = (error.message || "Could not check Steam connection.") + " Your existing link has not been changed.";
        }
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  }

  connect.addEventListener("click", async () => {
    if (!signedIn) return showSignedOut();
    connect.disabled = true;
    statusNode.textContent = "Starting secure Steam connection…";
    try {
      const result = await callWithSession("start");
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
    if (!signedIn) return showSignedOut();
    if (!confirm("Disconnect Steam from this ConfigKit account? Your ConfigKit account will remain active.")) return;
    disconnect.disabled = true;
    statusNode.textContent = "Disconnecting Steam…";
    try {
      await callWithSession("unlink");
      statusNode.textContent = "Steam has been disconnected.";
      await refresh();
    } catch (error) {
      statusNode.textContent = error.message || "Could not disconnect Steam.";
      disconnect.disabled = false;
    }
  });

  client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session) showSignedOut("You are signed out. Sign in to ConfigKit before managing Steam.");
    else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") void refresh();
  });
  window.addEventListener("pageshow", () => void refresh());
  window.addEventListener("focus", () => void refresh());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void refresh();
  });
  void refresh();
})();