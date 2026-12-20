/* ConfigKit Identity Verification — shared gate for sensitive account areas. */
(() => {
  const cfg = window.CONFIGKIT_AUTH;
  const client = cfg?.getClient ? cfg.getClient() : cfg?.createClient?.();
  if (!client) { window.CONFIGKIT_IDENTITY_GATE = Promise.reject(new Error("ConfigKit authentication is unavailable.")); return; }
  const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const sessionId = session => {
    try { const p=session.access_token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"); return JSON.parse(atob(p+"=".repeat((4-p.length%4)%4))).session_id; } catch { return null; }
  };
  const gate = async () => {
    const {data:{session},error}=await client.auth.getSession();
    if(error) throw error;
    if(!session){ const next=encodeURIComponent(location.pathname.split("/").pop()||"account-settings.html"); location.replace("login.html?next="+next); return; }
    const sid=sessionId(session); if(!sid) throw new Error("Your current session could not be verified. Please sign in again.");
    const trusted=await client.rpc("is_current_device_trusted");
    if(trusted.error) throw trusted.error;
    if(trusted.data===true) return;
    const assurance=await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if(!assurance.error && assurance.data?.currentLevel==="aal2") return;
    try { const recovery=await client.functions.invoke("recovery-codes",{body:{action:"status"}}); if(!recovery.error && recovery.data?.verified) return; } catch(e) {}
    return await new Promise((resolve,reject)=>{
      const overlay=document.createElement("div"); overlay.id="ck-identity-verification-gate";
      overlay.innerHTML=`<style>
      #ck-identity-verification-gate{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#f3f7f4;color:#17231f;font:16px/1.55 system-ui,sans-serif;padding:24px;display:grid;place-items:center}
      #ck-identity-verification-gate .panel{width:min(100%,520px);background:#fff;border:1px solid #dce7df;border-radius:18px;padding:24px;box-shadow:0 20px 60px #10271920}
      #ck-identity-verification-gate h1{font-size:1.7rem;margin:0 0 8px}#ck-identity-verification-gate p{color:#58665e}
      #ck-identity-verification-gate input[type=text]{width:100%;box-sizing:border-box;padding:12px;border:1px solid #b9c9bf;border-radius:9px;font:inherit;letter-spacing:.18em}
      #ck-identity-verification-gate button{border:0;border-radius:9px;padding:11px 15px;background:#176344;color:#fff;font:inherit;font-weight:700;cursor:pointer;margin:6px 6px 0 0}
      #ck-identity-verification-gate button:disabled{opacity:.55}#ck-identity-verification-gate .secondary{background:#e7f2eb;color:#174b39}
      #ck-identity-verification-gate label{display:flex;gap:9px;align-items:flex-start;margin:14px 0}#ck-identity-verification-gate .status{min-height:24px;color:#9b3030}
      #ck-identity-verification-gate a{color:#176344}#ck-identity-verification-gate [hidden]{display:none!important}
      </style><section class="panel" role="dialog" aria-modal="true" aria-labelledby="ckiv-title">
      <h1 id="ckiv-title">Verify your identity</h1><p>Confirm it's you before opening this protected ConfigKit area.</p>
      <label><input id="ckiv-consent" type="checkbox"> <span>I agree to the <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a> and <a href="terms.html" target="_blank" rel="noopener">Terms of Service</a>.</span></label>
      <div id="ckiv-actions"><button id="ckiv-email" class="secondary">Send email verification code</button><button id="ckiv-totp" class="secondary">Use authenticator app</button><button id="ckiv-recovery" class="secondary">Use recovery code</button></div>
      <div id="ckiv-code-area" hidden><p id="ckiv-instructions">Enter the verification code.</p><input id="ckiv-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="40" aria-label="Verification code"><button id="ckiv-submit">Verify and continue</button></div>
      <label id="ckiv-trust-wrap" hidden><input id="ckiv-trust" type="checkbox"> <span>Trust this device on this account.</span></label>
      <p id="ckiv-status" class="status" role="status" aria-live="polite"></p>
      <button id="ckiv-cancel" class="secondary">Cancel and return to dashboard</button>
      </section>`;
      document.body.append(overlay);
      const $=id=>overlay.querySelector("#"+id), say=m=>$("ckiv-status").textContent=m;
      let method="totp", factorId=null, challengeId=null;
      const requireConsent=()=>{if(!$("ckiv-consent").checked){say("Please agree to the Privacy Policy and Terms of Service first.");return false;}return true;};
      $("ckiv-totp").onclick=async()=>{if(!requireConsent())return;try{const r=await client.auth.mfa.listFactors();if(r.error)throw r.error;const f=(r.data.totp||[]).find(x=>x.status==="verified");if(!f)throw new Error("No verified authenticator app is registered. Use a recovery code if one is available.");const c=await client.auth.mfa.challenge({factorId:f.id});if(c.error)throw c.error;factorId=f.id;challengeId=c.data.id;method="totp";$("ckiv-code-area").hidden=false;$("ckiv-trust-wrap").hidden=false;$("ckiv-instructions").textContent="Enter the current six-digit code from your authenticator app.";say("Authenticator challenge ready.");}catch(e){say(e.message||"Could not start authenticator verification.");}};
      $("ckiv-recovery").onclick=()=>{if(!requireConsent())return;method="recovery";$("ckiv-code-area").hidden=false;$("ckiv-trust-wrap").hidden=false;$("ckiv-instructions").textContent="Enter one unused ConfigKit recovery code.";say("Your recovery code can be used once.");};
      $("ckiv-email").onclick=async()=>{if(!requireConsent())return;const button=$("ckiv-email");button.disabled=true;try{const r=await client.functions.invoke("configkit-identity-email",{body:{action:"send"}});if(r.error)throw r.error;if(r.data?.error)throw new Error(r.data.error);method="email";$("ckiv-code-area").hidden=false;$("ckiv-trust-wrap").hidden=false;$("ckiv-code").inputMode="numeric";$("ckiv-code").maxLength=6;$("ckiv-instructions").textContent="Enter the six-digit code sent to your confirmed ConfigKit account email. It expires in 10 minutes.";say("Email code sent. Check your inbox.");}catch(e){say(e.message||"Could not send an email verification code.");}finally{button.disabled=false;}};

      $("ckiv-submit").onclick=async()=>{if(!requireConsent())return;const code=$("ckiv-code").value.trim();if(!code){say("Enter your verification code.");return;}$("ckiv-submit").disabled=true;try{
        if(method==="totp"){const r=await client.auth.mfa.verify({factorId,challengeId,code});if(r.error)throw r.error;}
        else if(method==="email"){const r=await client.functions.invoke("configkit-identity-email",{body:{action:"verify",code}});if(r.error)throw r.error;if(r.data?.error)throw new Error(r.data.error);}
        else {const r=await client.functions.invoke("recovery-codes",{body:{action:"verify",code}});if(r.error)throw r.error;if(r.data?.error)throw new Error(r.data.error);}
        if($("ckiv-trust").checked){const t=await client.rpc("trust_current_device");if(t.error)throw t.error;}
        overlay.remove();resolve(true);
      }catch(e){say(e.message||"Verification failed. Please try again.");}finally{$("ckiv-submit").disabled=false;}};
      $("ckiv-cancel").onclick=()=>{overlay.remove();location.replace("dashboard.html");resolve(false);};
      $("ckiv-consent").focus();
    });
  };
  window.CONFIGKIT_IDENTITY_GATE = gate().catch(error=>{console.error("ConfigKit identity verification failed closed:",error);document.body.innerHTML='<main style="font:16px system-ui;padding:32px"><h1>Identity verification unavailable</h1><p>ConfigKit could not confirm your identity. Protected account information has not been opened.</p><p>Please refresh or return to your dashboard.</p><a href="dashboard.html">Return to dashboard</a></main>';throw error;});
})();