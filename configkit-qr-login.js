(() => {
  const config = window.CONFIGKIT_AUTH;
  if (!config?.supabaseUrl || !config?.supabaseAnonKey || !config?.createClient || !window.supabase?.createClient) return;

  const client = config.createClient();
  const panel = document.createElement("section");
  panel.className = "education-note";
  panel.id = "configkit-qr-login";
  panel.innerHTML = '<h2>📱 Sign in on another device</h2><p class="muted">Scan this QR code with a device where you are already signed in to ConfigKit. You must approve the request on that device.</p><div id="configkit-qr-image" role="img" aria-label="Temporary ConfigKit device sign-in QR code" style="display:grid;place-items:center;min-height:190px;background:#fff;border:1px solid #dce5df;border-radius:.6rem;padding:12px;max-width:230px;margin:12px auto"></div><p id="configkit-qr-status" class="muted" role="status" aria-live="polite">Preparing a secure QR request…</p><button type="button" id="configkit-qr-refresh" class="secondary">Create a new QR code</button><p class="muted fine-print">QR requests expire after 2 minutes. Scanning does not sign you in; approval from an already signed-in device is required.</p>';

  const status = document.getElementById("status");
  if (status?.parentNode) status.parentNode.insertBefore(panel, status);
  const qrBox = panel.querySelector("#configkit-qr-image");
  const qrStatus = panel.querySelector("#configkit-qr-status");
  const refresh = panel.querySelector("#configkit-qr-refresh");
  let cancelled = false;
  let run = 0;

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function start() {
    const { data: sessionData } = await client.auth.getSession();
    if (sessionData?.session) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    const current = ++run;
    cancelled = false;
    refresh.disabled = true;
    qrBox.replaceChildren();
    qrStatus.textContent = "Preparing a secure QR request…";

    try {
      const { data, error } = await client.functions.invoke("configkit-device-login", { body: { action: "create" } });
      if (error || !data?.request_id || !data?.poll_secret) {
        throw new Error(data?.error || error?.message || "QR sign-in could not start.");
      }

      const approveUrl = new URL("qr-approve.html", window.location.href);
      approveUrl.searchParams.set("request", data.request_id);
      if (!window.QRCode) throw new Error("The QR display library did not load. Reload and try again.");
      new QRCode(qrBox, { text: approveUrl.href, width: 190, height: 190, correctLevel: QRCode.CorrectLevel.M });
      qrStatus.textContent = "Waiting for approval on your signed-in device…";

      const expires = Date.parse(data.expires_at);
      while (!cancelled && current === run && Date.now() < expires) {
        await wait(1800);
        if (cancelled || current !== run) return;
        const { data: result, error: pollError } = await client.functions.invoke("configkit-device-login", {
          body: { action: "consume", request_id: data.request_id, poll_secret: data.poll_secret }
        });
        if (pollError) throw new Error("Could not check the approval yet. Please refresh the QR code.");
        if (result?.approved && result?.token_hash) {
          qrStatus.textContent = "Approved! Finishing your ConfigKit sign-in…";
          const { data: sessionResult, error: verifyError } = await client.auth.verifyOtp({
            token_hash: result.token_hash,
            type: "magiclink"
          });
          if (verifyError || !sessionResult?.session) {
            throw new Error(verifyError?.message || "The approved sign-in could not be completed.");
          }
          qrStatus.textContent = "Sign-in successful! Opening your dashboard…";
          window.location.reload();
          return;
        }
      }
      if (current === run) {
        qrStatus.textContent = "This QR code expired. Create a new one to try again.";
        qrBox.replaceChildren();
      }
    } catch (error) {
      qrStatus.textContent = error.message || "QR sign-in is temporarily unavailable.";
    } finally {
      if (current === run) refresh.disabled = false;
    }
  }

  refresh.addEventListener("click", start);
  document.getElementById("signupTab")?.addEventListener("click", () => {
    cancelled = true;
    run++;
    panel.hidden = true;
  });
  document.getElementById("loginTab")?.addEventListener("click", () => {
    if (panel.hidden) void start();
  });

  if (document.getElementById("signupTab")?.getAttribute("aria-selected") !== "true") void start();
  else panel.hidden = true;
})();