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
      #ck-identity-verification-gate{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:radial-gradient(ellipse at 50% 0%,#e3f3e9 0%,#f4f8f5 48%,#edf3ef 100%);color:#17251e;font:16px/1.55 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:20px;display:grid;place-items:center}
      #ck-identity-verification-gate *{box-sizing:border-box}
      #ck-identity-verification-gate .panel{width:min(100%,540px);background:#fff;border:1px solid #dce9e0;border-radius:26px;padding:clamp(22px,5vw,34px);box-shadow:0 24px 80px #123d2520}
      #ck-identity-verification-gate .brand{display:flex;align-items:center;gap:10px;color:#176344;font-size:.83rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;margin-bottom:22px}
      #ck-identity-verification-gate .brand-mark{width:38px;height:38px;border-radius:13px;background:linear-gradient(145deg,#1d8057,#125238);color:white;display:grid;place-items:center;font-size:19px;box-shadow:0 5px 14px #17634435}
      #ck-identity-verification-gate .eyebrow{color:#287653;font-size:.76rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;margin:0 0 7px}
      #ck-identity-verification-gate h1{font-size:clamp(1.65rem,5vw,2rem);line-height:1.15;letter-spacing:-.035em;margin:0 0 10px}
      #ck-identity-verification-gate p{color:#5c6c62;margin:0 0 16px}
      #ck-identity-verification-gate .steps{display:flex;gap:7px;margin:20px 0 22px}
      #ck-identity-verification-gate .step{height:5px;flex:1;border-radius:99px;background:#e6eee8}
      #ck-identity-verification-gate .step.active{background:#23845a}
      #ck-identity-verification-gate .email-note{display:flex;gap:11px;align-items:flex-start;background:#f0f8f3;border:1px solid #dceee2;border-radius:15px;padding:13px 14px;margin:18px 0;color:#315b43;font-size:.91rem}
      #ck-identity-verification-gate .email-note strong{display:block;color:#204b34;overflow-wrap:anywhere}
      #ck-identity-verification-gate .method-list{display:grid;gap:10px;margin:18px 0}
      #ck-identity-verification-gate .method{width:100%;display:flex;align-items:center;gap:13px;text-align:left;background:#fff;color:#20372a;border:1px solid #dce8df;border-radius:15px;padding:14px 15px;margin:0;font:inherit;cursor:pointer;transition:border-color .15s,background .15s,transform .15s}
      #ck-identity-verification-gate .method:hover{border-color:#76b391;background:#f8fcf9}
      #ck-identity-verification-gate .method:focus-visible,#ck-identity-verification-gate button:focus-visible,#ck-identity-verification-gate input:focus-visible{outline:3px solid #9bd4b1;outline-offset:2px}
      #ck-identity-verification-gate .method.primary{background:#176344;color:#fff;border-color:#176344;box-shadow:0 7px 18px #17634425}
      #ck-identity-verification-gate .method.primary:hover{background:#125238}
      #ck-identity-verification-gate .method-icon{width:40px;height:40px;flex:0 0 40px;display:grid;place-items:center;border-radius:12px;background:#eaf5ee;font-size:19px}
      #ck-identity-verification-gate .method.primary .method-icon{background:#ffffff20}
      #ck-identity-verification-gate .method-copy{display:block;min-width:0;flex:1}
      #ck-identity-verification-gate .method-copy strong{display:block;font-size:.98rem}
      #ck-identity-verification-gate .method-copy small{display:block;color:#6b7a70;font-size:.82rem;line-height:1.35;margin-top:2px}
      #ck-identity-verification-gate .method.primary .method-copy small{color:#e0f1e6}
      #ck-identity-verification-gate .method-arrow{font-size:1.25rem;opacity:.75}
      #ck-identity-verification-gate .code-wrap{background:#f8fbf9;border:1px solid #e1ebe4;border-radius:17px;padding:16px;margin:18px 0}
      #ck-identity-verification-gate input[type=text]{width:100%;padding:15px;border:1px solid #bdcfc2;border-radius:12px;background:#fff;color:#183225;font:700 1.25rem/1.3 ui-monospace,monospace;letter-spacing:.18em;text-align:center}
      #ck-identity-verification-gate button.action{width:100%;border:0;border-radius:12px;padding:13px 16px;background:#176344;color:#fff;font:inherit;font-weight:750;cursor:pointer;margin-top:12px}
      #ck-identity-verification-gate button.action:disabled{opacity:.55;cursor:wait}
      #ck-identity-verification-gate .trust{display:flex;gap:10px;align-items:flex-start;margin:16px 0;color:#43594b;font-size:.9rem}
      #ck-identity-verification-gate .trust input,#ck-identity-verification-gate .consent input{width:18px;height:18px;flex:0 0 18px;accent-color:#176344;margin-top:3px}
      #ck-identity-verification-gate .consent{display:flex;gap:10px;align-items:flex-start;margin:17px 0;color:#53665a;font-size:.88rem}
      #ck-identity-verification-gate .consent a{color:#176344;font-weight:650}
      #ck-identity-verification-gate .status{min-height:24px;color:#a02e2e;font-size:.9rem;margin:12px 0}
      #ck-identity-verification-gate .status:empty{min-height:0;margin:0}
      #ck-identity-verification-gate .security-note{display:flex;gap:9px;align-items:flex-start;color:#718077;font-size:.8rem;border-top:1px solid #edf1ee;padding-top:15px;margin-top:18px}
      #ck-identity-verification-gate .cancel{display:block;width:100%;border:0;background:transparent;color:#63746a;font:inherit;font-size:.9rem;padding:12px;cursor:pointer;margin-top:8px}
      #ck-identity-verification-gate [hidden]{display:none!important}
      @media(max-width:420px){#ck-identity-verification-gate{padding:12px}#ck-identity-verification-gate .panel{border-radius:20px;padding:21px}#ck-identity-verification-gate .brand{margin-bottom:18px}}
      </style><section class="panel" role="dialog" aria-modal="true" aria-labelledby="ckiv-title">
      <div class="brand"><span class="brand-mark" aria-hidden="true">✦</span><span>ConfigKit · Account Protection</span></div>
      <p class="eyebrow">A quick security check</p><h1 id="ckiv-title">Let's make sure it's you</h1><p>Your account is important. Choose a secure way to verify your identity and continue to this protected area.</p>
      <div class="steps" aria-label="Verification progress"><span class="step active"></span><span class="step" id="ckiv-step-two"></span><span class="step" id="ckiv-step-three"></span></div>
      <label class="consent"><input id="ckiv-consent" type="checkbox"> <span>I've read and agree to the <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a> and <a href="terms.html" target="_blank" rel="noopener">Terms of Service</a>.</span></label>
      <div id="ckiv-actions" class="method-list">
        <button id="ckiv-email" class="method primary"><span class="method-icon" aria-hidden="true">✉</span><span class="method-copy"><strong>Send me an email code</strong><small>We'll send a one-time code to your confirmed email.</small></span><span class="method-arrow" aria-hidden="true">›</span></button>
        <button id="ckiv-totp" class="method"><span class="method-icon" aria-hidden="true">🔐</span><span class="method-copy"><strong>Use my authenticator app</strong><small>Enter the current code from your authenticator.</small></span><span class="method-arrow" aria-hidden="true">›</span></button>
        <button id="ckiv-recovery" class="method"><span class="method-icon" aria-hidden="true">🛟</span><span class="method-copy"><strong>Use a recovery code</strong><small>Use one of your saved, unused recovery codes.</small></span><span class="method-arrow" aria-hidden="true">›</span></button>
      </div>
      <div id="ckiv-code-area" class="code-wrap" hidden><p id="ckiv-instructions">Enter your verification code.</p><input id="ckiv-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="40" aria-label="Verification code" placeholder="Enter code"><button id="ckiv-submit" class="action">Verify and continue</button></div>
      <label id="ckiv-trust-wrap" class="trust" hidden><input id="ckiv-trust" type="checkbox"> <span>Trust this device for future visits on this account (only choose this on a device you control).</span></label>
      <p id="ckiv-status" class="status" role="status" aria-live="polite"></p>
      <div class="security-note"><span aria-hidden="true">🛡️</span><span>Your verification code is private. ConfigKit uses it only to confirm your identity and protect your account.</span></div>
      <button id="ckiv-cancel" class="cancel">Cancel and return to dashboard</button>
      </section>`;
      document.body.append(overlay);
      const $=id=>overlay.querySelector("#"+id), say=m=>$("ckiv-status").textContent=m;
      let method="totp", factorId=null, challengeId=null;
      const showCodeStep=()=>{ $("ckiv-step-two").classList.add("active"); $("ckiv-step-three").classList.add("active"); $("ckiv-code").focus(); };
      const requireConsent=()=>{if(!$("ckiv-consent").checked){say("Please agree to the Privacy Policy and Terms of Service first.");return false;}return true;};
      $("ckiv-totp").onclick=async()=>{if(!requireConsent())return;try{const r=await client.auth.mfa.listFactors();if(r.error)throw r.error;const f=(r.data.totp||[]).find(x=>x.status==="verified");if(!f)throw new Error("No verified authenticator app is registered. Use a recovery code if one is available.");const c=await client.auth.mfa.challenge({factorId:f.id});if(c.error)throw c.error;factorId=f.id;challengeId=c.data.id;method="totp";$("ckiv-code-area").hidden=false;$("ckiv-trust-wrap").hidden=false;$("ckiv-instructions").textContent="Enter the current six-digit code from your authenticator app.";showCodeStep();say("Authenticator ready. Enter your current six-digit code.");}catch(e){say(e.message||"Could not start authenticator verification.");}};
      $("ckiv-recovery").onclick=()=>{if(!requireConsent())return;method="recovery";$("ckiv-code-area").hidden=false;$("ckiv-trust-wrap").hidden=false;$("ckiv-instructions").textContent="Enter one unused ConfigKit recovery code.";showCodeStep();say("Recovery code selected. Each code can be used once.");};
      $("ckiv-email").onclick=async()=>{if(!requireConsent())return;const button=$("ckiv-email");button.disabled=true;try{const r=await client.functions.invoke("configkit-identity-email",{body:{action:"send"}});if(r.error)throw r.error;if(r.data?.error)throw new Error(r.data.error);method="email";$("ckiv-code-area").hidden=false;$("ckiv-trust-wrap").hidden=false;$("ckiv-code").inputMode="numeric";$("ckiv-code").maxLength=6;$("ckiv-instructions").textContent="Enter the six-digit code sent to your confirmed ConfigKit account email. It expires in 10 minutes.";showCodeStep();say("Your email code is on its way. Check your inbox.");}catch(e){say(e.message||"Could not send an email verification code.");}finally{button.disabled=false;}};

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