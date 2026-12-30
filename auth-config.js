// Public browser configuration only. Never put OAuth client secrets here.
// Set these public browser values to the Supabase project used by the deployed site.
window.CONFIGKIT_AUTH = {
  supabaseUrl: 'https://gwhqnqzzlgslwgijkkpt.supabase.co',
  supabaseAnonKey: 'sb_publishable_qf35m_HhuP-QC_lFVlfmWg_VLPoUY7w',
  // Public Cloudflare Turnstile site key. Keep the corresponding secret in Supabase only.
  turnstileSiteKey: '0x4AAAAAAF0lgF9cPbDl120-'
};

// ConfigKit Authentication is the shared identity/session layer for every app
// hosted on this origin. Keep the existing Supabase default storage key so
// current signed-in users retain their sessions during this rollout.
window.CONFIGKIT_AUTH.sessionStorageKey = 'sb-gwhqnqzzlgslwgijkkpt-auth-token';

// Register the current browser session with ConfigKit so the device inventory
// and new-device alerts work across every app using the shared auth config.
window.CONFIGKIT_AUTH.trackSession = client => {
  if (!client?.auth?.onAuthStateChange || client.auth.__configKitSessionTracking) return client;
  client.auth.__configKitSessionTracking = true;
  client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session?.user?.id) {
      setTimeout(() => {
        client.functions.invoke('configkit-audit-events', {
          body: { action: 'record', action_key: 'auth.sign_in', target_user_id: session.user.id, details: { auth_event: 'SIGNED_IN' } }
        }).then(({error}) => { if (error) console.debug('ConfigKit sign-in audit event was not recorded.', error.message); }).catch(() => {});
      }, 0);
    }
    if (!session?.access_token) return;
    setTimeout(async () => {
      try {
        const encoded = session.access_token.split('.')[1];
        if (!encoded) return;
        const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(atob(base64 + '='.repeat((4 - base64.length % 4) % 4)));
        const sessionId = payload.session_id;
        const userId = session.user?.id || '';
        const expiresAt = Number(payload.exp || 0);
        // Device-session RLS intentionally excludes OAuth client tokens. Skip
        // stale or non-user tokens before attempting the supplemental upsert.
        if (
          payload.role !== 'authenticated' ||
          !sessionId ||
          !userId ||
          payload.sub !== userId ||
          !/^[0-9a-f-]{36}$/i.test(sessionId) ||
          !Number.isFinite(expiresAt) ||
          expiresAt <= Math.floor(Date.now() / 1000) + 30 ||
          payload.client_id
        ) return;
        const ua = navigator.userAgent || '';
        const browser = /Edg\//.test(ua) ? 'Microsoft Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
        const device = /iPhone/i.test(ua) ? 'iPhone' : /iPad/i.test(ua) ? 'iPad' : /Android/i.test(ua) ? 'Android device' : /Macintosh|Mac OS/i.test(ua) ? 'Mac' : /Windows/i.test(ua) ? 'Windows PC' : /Linux/i.test(ua) ? 'Linux device' : 'Unknown device';
        const {error} = await client.from('configkit_device_sessions').upsert({
          session_id: sessionId,
          user_id: userId,
          device_name: device + ' · ' + browser,
          user_agent: ua.slice(0, 1000),
          last_seen_at: new Date().toISOString()
        }, {onConflict:'session_id'});
        if (error) console.debug('ConfigKit device inventory update skipped.', error.message);
      } catch (_) {
        // Device tracking is supplemental and must never interrupt sign-in.
      }
    }, 0);
  });
  return client;
};

window.CONFIGKIT_AUTH.createClient = (options = {}) => {
  const config = window.CONFIGKIT_AUTH;
  if (!window.supabase?.createClient) throw new Error('ConfigKit authentication library is unavailable.');
  const supplied = options || {};
  const authOptions = supplied.auth || {};
  const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
    ...supplied,
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      ...authOptions,
      // Every ConfigKit app shares one same-origin Supabase session.
      storageKey: authOptions.storageKey || config.sessionStorageKey
    }
  });
  config.trackSession(client);
  return client;
};

// Reuse one Supabase client per page. Multiple clients sharing the same
// browser storage key can contend for Supabase's auth lock and leave account
// checks waiting indefinitely.
window.CONFIGKIT_AUTH.getClient = (options = {}) => {
  const config = window.CONFIGKIT_AUTH;
  if (!config._sharedClient) {
    // Enable Supabase passkeys on the shared client from its first creation.
    const requestedAuth = options.auth || {};
    config._sharedClient = config.createClient({
      ...options,
      auth: {
        ...requestedAuth,
        experimental: {passkey:true, ...(requestedAuth.experimental || {})}
      }
    });
  }
  return config._sharedClient;
};

// Brand the OAuth page and expose account links only after sign-in.
(() => {
  const isLoginPage = () => window.location.pathname.endsWith('/login.html') || window.location.pathname === '/login';

  const addLoginEnhancements = () => {
    if (!isLoginPage()) return;

    const header = document.querySelector('header');
    if (header && !header.querySelector('.oauth-app-logo')) {
      const logo = document.createElement('img');
      logo.className = 'oauth-app-logo';
      logo.src = 'configkit-oauth-logo.svg';
      logo.alt = 'ConfigKit';
      logo.width = 40;
      logo.height = 40;
      logo.style.cssText = 'width:40px;height:40px;display:inline-block;vertical-align:middle;margin-right:10px;border-radius:12px';
      header.prepend(logo);
    }

    const accountType = document.getElementById('accountType');
    const educationNote = document.querySelector('.education-note');
    if (accountType && !accountType.querySelector('option[value="organization"]')) {
      const option = document.createElement('option');
      option.value = 'organization';
      option.textContent = 'Organization account';
      accountType.append(option);
    }
    if (accountType && educationNote && !document.getElementById('organizationField')) {
      const field = document.createElement('div');
      field.id = 'organizationField';
      field.hidden = true;
      field.innerHTML = '<label for="organizationName">Organization name</label><input id="organizationName" name="organizationName" maxlength="120" autocomplete="organization" placeholder="Name of your organization">';
      const note = educationNote.querySelector('small');
      if (note) educationNote.insertBefore(field, note);
      else educationNote.append(field);
      const input = field.querySelector('input');
      const updateOrganizationField = () => {
        const selected = accountType.value === 'organization';
        field.hidden = !selected;
        input.required = selected;
      };
      accountType.addEventListener('change', updateOrganizationField);
      updateOrganizationField();
    }

    // Preserve the organization name through OAuth's redirect-based sign-in flow.
    const originalSetItem = Storage.prototype.setItem;
    if (!Storage.prototype.setItem.__configKitOrganization) {
      const setItem = function(key, value) {
        if (this === window.sessionStorage && key === 'configkit_account_oauth_intent') {
          try {
            const intent = JSON.parse(value);
            const accountType = document.getElementById('accountType');
            const organizationName = document.getElementById('organizationName');
            if (accountType?.value === 'organization' && organizationName?.value.trim()) {
              intent.organization_name = organizationName.value.trim();
              value = JSON.stringify(intent);
            }
          } catch (_) { /* Keep the original value if it is not valid JSON. */ }
        }
        return originalSetItem.call(this, key, value);
      };
      setItem.__configKitOrganization = true;
      Storage.prototype.setItem = setItem;
    }

    const account = document.getElementById('account');
    if (!account || account.dataset.accountObserver) return;
    account.dataset.accountObserver = 'true';

    const addAccountLinks = () => {
      const dashboardLink = account.querySelector('.dashboard-link');
      const discussionLink = account.querySelector('.builder-discussion-link');
      const settingsLink = account.querySelector('.account-settings-link');
      const organizationLink = account.querySelector('.organization-dashboard-link');
      const mailLink = account.querySelector('.configkit-mail-link');
      const moneyLink = account.querySelector('.configkit-money-link');
      if (account.hidden) {
        dashboardLink?.remove();
        discussionLink?.remove();
        settingsLink?.remove();
        organizationLink?.remove();
        mailLink?.remove();
        moneyLink?.remove();
        return;
      }
      if (!dashboardLink) {
        const link = document.createElement('a');
        link.className = 'dashboard-link';
        link.href = 'dashboard.html';
        link.textContent = 'Open dashboard →';
        link.style.cssText = 'display:block;margin-top:8px;font-weight:600';
        account.append(document.createElement('br'), link);
      }
      if (!discussionLink) {
        const link = document.createElement('a');
        link.className = 'builder-discussion-link';
        link.href = 'builder-discussion.html';
        link.textContent = 'Open builder discussion →';
        link.style.cssText = 'display:block;margin-top:8px;font-weight:600';
        account.append(document.createElement('br'), link);
      }
      if (!settingsLink) {
        const link = document.createElement('a');
        link.className = 'account-settings-link';
        link.href = 'account-settings.html';
        link.textContent = 'Account settings →';
        link.style.cssText = 'display:block;margin-top:6px;font-weight:600';
        account.append(document.createElement('br'), link);
      }
      if (!mailLink) {
        const link = document.createElement('a');
        link.className = 'configkit-mail-link';
        link.href = 'mail.html';
        link.textContent = 'Open ConfigKit Mail →';
        link.style.cssText = 'display:block;margin-top:6px;font-weight:600';
        account.append(document.createElement('br'), link);
      }
      if (!moneyLink) {
        const link = document.createElement('a');
        link.className = 'configkit-money-link';
        link.href = 'finance.html';
        link.textContent = 'Open Money Manager →';
        link.style.cssText = 'display:block;margin-top:6px;font-weight:600';
        account.append(document.createElement('br'), link);
      }
      if (!organizationLink) {
        const link = document.createElement('a');
        link.className = 'organization-dashboard-link';
        link.href = 'organization-dashboard.html';
        link.textContent = 'Organization dashboard →';
        link.style.cssText = 'display:block;margin-top:6px;font-weight:600';
        account.append(document.createElement('br'), link);
      }
    };

    const observer = new MutationObserver(addAccountLinks);
    observer.observe(account, {attributes: true, childList: true, subtree: true});
    addAccountLinks();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addLoginEnhancements, {once: true});
  } else {
    addLoginEnhancements();
  }
})();

// Add Turnstile verification to email/password, magic-link, and recovery auth flows on the login page.
// Supabase validates the token using the secret configured in its Auth dashboard.
(() => {
  const isLoginPage = () => window.location.pathname.endsWith('/login.html') || window.location.pathname === '/login';
  if (!isLoginPage()) return;

  const config = window.CONFIGKIT_AUTH || {};
  let token = '';
  let widgetId = null;
  let turnstile = null;
  let sdk;

  const resetWidget = () => {
    token = '';
    if (turnstile && widgetId !== null) turnstile.reset(widgetId);
  };

  const withCaptcha = (method, getOptions, setOptions) => async (...args) => {
    if (!config.turnstileSiteKey) {
      throw new Error('Email sign-in requires Turnstile setup. Add the site key to auth-config.js and configure CAPTCHA in Supabase.');
    }
    // Read directly from Turnstile at submit time as well as retaining its callback value.
    // This avoids relying solely on callback timing on mobile browsers.
    let liveToken = '';
    try {
      if (turnstile && widgetId !== null && typeof turnstile.getResponse === 'function') {
        liveToken = turnstile.getResponse(widgetId) || '';
      }
    } catch (_) { /* Fall back to the success callback token. */ }
    const captchaToken = liveToken || token;
    if (!captchaToken) throw new Error('Turnstile shows as incomplete to ConfigKit. Please refresh the challenge and try again.');
    token = '';
    setOptions(args, captchaToken, getOptions(args));
    try {
      return await method(...args);
    } finally {
      resetWidget();
    }
  };

  // One shared, accessible activity overlay for session checks and auth actions.
  const activity = (() => {
    let active = new Map();
    let timer = null;
    let overlay = null;
    const ensure = () => {
      if (overlay?.isConnected) return overlay;
      const style = document.createElement('style');
      style.id = 'ck-auth-activity-style';
      style.textContent = `
        #ck-auth-activity{position:fixed;inset:0;z-index:2147483002;display:grid;place-items:center;background:rgba(247,250,248,.82);backdrop-filter:blur(5px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s ease,visibility .18s ease}
        #ck-auth-activity.ck-visible{opacity:1;visibility:visible;pointer-events:all}
        #ck-auth-activity .ck-auth-card{display:grid;justify-items:center;gap:13px;min-width:210px;padding:24px 28px;border:1px solid #dce9e0;border-radius:20px;background:#fff;color:#174b39;box-shadow:0 18px 55px rgba(20,65,43,.16);font:700 14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
        #ck-auth-activity .ck-auth-mark{width:54px;height:54px;border-radius:17px;display:grid;place-items:center;background:#176344;color:#fff;font:900 28px/1 system-ui,sans-serif;animation:ck-auth-bob .9s ease-in-out infinite}
        #ck-auth-activity .ck-auth-ring{width:27px;height:27px;border:3px solid #dcece2;border-top-color:#176344;border-right-color:#75c9a4;border-radius:50%;animation:ck-auth-spin .7s linear infinite}
        @keyframes ck-auth-spin{to{transform:rotate(360deg)}}
        @keyframes ck-auth-bob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-6px) rotate(-4deg)}}
        @media(prefers-reduced-motion:reduce){#ck-auth-activity *,#ck-auth-activity{animation:none!important;transition:none!important}}
      `;
      if (!document.getElementById(style.id)) document.head.append(style);
      overlay = document.createElement('div');
      overlay.id = 'ck-auth-activity';
      overlay.setAttribute('role','status');
      overlay.setAttribute('aria-live','polite');
      overlay.setAttribute('aria-atomic','true');
      overlay.innerHTML = '<div class="ck-auth-card"><div class="ck-auth-mark" aria-hidden="true">C</div><span class="ck-auth-label">Checking your session…</span><div class="ck-auth-ring" aria-hidden="true"></div></div>';
      (document.body || document.documentElement).append(overlay);
      return overlay;
    };
    const render = () => {
      if (!active.size) {
        if (overlay) overlay.classList.remove('ck-visible');
        return;
      }
      const node = ensure();
      node.querySelector('.ck-auth-label').textContent = [...active.values()].at(-1);
      node.classList.add('ck-visible');
    };
    return {
      begin(label) {
        const id = Symbol('auth-activity');
        active.set(id,label);
        if (!timer) timer = setTimeout(() => { timer = null; render(); },120);
        return () => {
          active.delete(id);
          if (!active.size) {
            if (timer) { clearTimeout(timer); timer = null; }
            if (overlay) overlay.classList.remove('ck-visible');
          } else render();
        };
      }
    };
  })();

  window.CONFIGKIT_AUTH = window.CONFIGKIT_AUTH || {};
  window.CONFIGKIT_AUTH.withActivity = (label, task) => {
    const finish = activity.begin(label);
    return Promise.resolve().then(task).finally(finish);
  };

  // Install before the Supabase SDK/client is created so its REST transport
  // inherits this wrapper for account preference/profile writes.
  if (location.pathname.endsWith('/account-settings.html') && !window.__configKitSettingsFetchActivity) {
    window.__configKitSettingsFetchActivity = true;
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (resource, options = {}) => {
      const url = typeof resource === 'string' ? resource : resource?.url || '';
      const method = String(options?.method || resource?.method || 'GET').toUpperCase();
      const isSettingsWrite = url.includes('/rest/v1/') && ['POST','PUT','PATCH','DELETE'].includes(method);
      if (!isSettingsWrite) return nativeFetch(resource,options);
      return window.CONFIGKIT_AUTH.withActivity('Updating account settings…', () => nativeFetch(resource,options));
    };
  }

  const protectClient = client => {
    if (!client?.auth || client.auth.__configKitCaptcha) return client;
    const auth = client.auth;
    auth.__configKitCaptcha = true;

    // Supabase auth callbacks run while its internal auth lock is held. Defer
    // consumer work to the next task so handlers may safely call getSession()
    // without waiting on the same lock (notably during OAuth callback restore).
    if (typeof auth.onAuthStateChange === 'function') {
      const originalOnAuthStateChange = auth.onAuthStateChange.bind(auth);
      auth.onAuthStateChange = callback => originalOnAuthStateChange((event, session) => {
        setTimeout(() => callback(event, session), 0);
      });
    }

    if (typeof auth.signUp === 'function') {
      const original = auth.signUp.bind(auth);
      const captchaSignUp = withCaptcha(original, args => args[0]?.options || {}, (args, captchaToken, options) => {
        args[0] = {...args[0], options:{...options, captchaToken}};
      });
      auth.signUp = async credentials => {
        const accountType = document.getElementById('accountType');
        const organizationName = document.getElementById('organizationName');
        if (accountType?.value === 'organization' && organizationName?.value.trim()) {
          credentials = {
            ...credentials,
            options: {
              ...(credentials.options || {}),
              data: {
                ...(credentials.options?.data || {}),
                account_type: 'organization',
                organization_name: organizationName.value.trim()
              }
            }
          };
        }
        return captchaSignUp(credentials);
      };
    }
    // Passkey authentication also sends its CAPTCHA token in options.
    if (typeof auth.signInWithPasskey === 'function') {
      const original = auth.signInWithPasskey.bind(auth);
      auth.signInWithPasskey = withCaptcha(
        original,
        args => args[0]?.options || {},
        (args, captchaToken, options) => {
          args[0] = {
            ...(args[0] || {}),
            options: {...options, captchaToken}
          };
        }
      );
    }
    if (typeof auth.signInWithOtp === 'function') {
      const original = auth.signInWithOtp.bind(auth);
      // Supabase JS expects captchaToken inside credentials.options.
      auth.signInWithOtp = withCaptcha(original, args => args[0]?.options || {}, (args, captchaToken, options) => {
        args[0] = {...args[0], options:{...options, captchaToken}};
      });
    }
    if (typeof auth.signInWithPassword === 'function') {
      const original = auth.signInWithPassword.bind(auth);
      auth.signInWithPassword = withCaptcha(original, () => ({}), (args, captchaToken) => {
        // Supabase JS expects captchaToken inside credentials.options.
        args[0] = {
          ...args[0],
          options: {...(args[0]?.options || {}), captchaToken}
        };
      });
    }
    if (typeof auth.resend === 'function') {
      const original = auth.resend.bind(auth);
      auth.resend = withCaptcha(original, args => args[0]?.options || {}, (args, captchaToken, options) => {
        args[0] = {...args[0], options:{...options, captchaToken}};
      });
    }
    if (typeof auth.resetPasswordForEmail === 'function') {
      const original = auth.resetPasswordForEmail.bind(auth);
      auth.resetPasswordForEmail = withCaptcha(original, args => args[1] || {}, (args, captchaToken, options) => {
        args[1] = {...options, captchaToken};
      });
    }
    // Wrap auth operations after CAPTCHA protection so every supported sign-in
    // method, including OAuth and passkeys, gets the same visible feedback.
    const activityLabels = {
      getSession: 'Checking your session…',
      getUser: 'Verifying your account…',
      signUp: 'Creating your account…',
      signInWithPassword: 'Signing you in…',
      signInWithOtp: 'Sending your sign-in link…',
      signInWithOAuth: 'Connecting your sign-in provider…',
      signInWithPasskey: 'Verifying your passkey…',
      signInWithIdToken: 'Signing you in…',
      signInWithSSO: 'Connecting your sign-in provider…',
      verifyOtp: 'Verifying your sign-in…',
      updateUser: 'Updating account settings…',
      setSession: 'Restoring your session…',
      refreshSession: 'Checking your session…',
      resend: 'Sending verification…',
      resetPasswordForEmail: 'Sending password reset…',
      signOut: 'Signing you out…'
    };
    const withAuthActivityDeadline = (label, task, timeout = 12000) => {
      const finish = activity.begin(label);
      let timer;
      const operation = Promise.resolve().then(task);
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(label + ' timed out after ' + Math.round(timeout / 1000) + ' seconds. Check your connection and try again.')), timeout);
      });
      return Promise.race([operation, deadline]).finally(() => {
        clearTimeout(timer);
        finish();
      });
    };
    for (const [methodName,label] of Object.entries(activityLabels)) {
      if (typeof auth[methodName] !== 'function' || auth[methodName].__configKitActivity) continue;
      const original = auth[methodName].bind(auth);
      const wrapped = (methodName === 'getSession' || methodName === 'getUser')
        ? (...args) => withAuthActivityDeadline(label, () => original(...args))
        : (...args) => window.CONFIGKIT_AUTH.withActivity(label, () => original(...args));
      wrapped.__configKitActivity = true;
      auth[methodName] = wrapped;
    }

    // Multi-factor authentication is exposed as a nested auth namespace.
    const mfaLabels = {
      getAuthenticatorAssuranceLevel: 'Checking your sign-in security…',
      listFactors: 'Checking your sign-in security…',
      challenge: 'Preparing verification…',
      verify: 'Verifying your sign-in…',
      enroll: 'Setting up account security…',
      unenroll: 'Updating account security…'
    };
    if (auth.mfa) {
      for (const [methodName,label] of Object.entries(mfaLabels)) {
        if (typeof auth.mfa[methodName] !== 'function' || auth.mfa[methodName].__configKitActivity) continue;
        const original = auth.mfa[methodName].bind(auth.mfa);
        const wrapped = (...args) => window.CONFIGKIT_AUTH.withActivity(label, () => original(...args));
        wrapped.__configKitActivity = true;
        auth.mfa[methodName] = wrapped;
      }
    }

    config.trackSession?.(client);
    return client;
  };

  // Supabase's UMD script loads immediately after this config file; wrap its
  // client factory so existing login code receives CAPTCHA-protected methods.
  try {
    Object.defineProperty(window, 'supabase', {
      configurable: true,
      get: () => sdk,
      set: value => {
        sdk = value;
        if (value?.createClient && !value.createClient.__configKitCaptcha) {
          const createClient = value.createClient.bind(value);
          const wrapped = (...args) => {
            const [url, key, suppliedOptions = {}] = args;
            const authOptions = suppliedOptions.auth || {};
            const options = {
              ...suppliedOptions,
              auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true,
                ...authOptions,
                storageKey: authOptions.storageKey || window.CONFIGKIT_AUTH?.sessionStorageKey || 'sb-gwhqnqzzlgslwgijkkpt-auth-token'
              }
            };
            return protectClient(createClient(url, key, options));
          };
          wrapped.__configKitCaptcha = true;
          value.createClient = wrapped;
        }
      }
    });
  } catch (error) {
    console.error('Could not initialize login CAPTCHA integration.', error);
  }

  const setupWidget = () => {
    const form = document.getElementById('emailForm');
    if (!form) return;
    const container = document.createElement('div');
    container.id = 'turnstile-container';
    container.style.cssText = 'margin:16px 0;min-height:65px';
    const message = document.createElement('p');
    message.id = 'turnstile-help';
    message.className = 'muted';
    message.setAttribute('role', 'status');
    message.style.margin = '6px 0';
    const actions = form.querySelector('.form-actions');
    if (actions) form.insertBefore(container, actions);
    else form.append(container);
    form.insertBefore(message, container.nextSibling);

    if (!config.turnstileSiteKey) {
      message.textContent = 'Human verification is not configured yet. Email sign-in is unavailable until Turnstile is set up.';
      message.className = 'status error';
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      turnstile = window.turnstile;
      if (!turnstile) {
        message.textContent = 'Could not load human verification. Check your connection and reload the page.';
        return;
      }
      widgetId = turnstile.render(container, {
        sitekey: config.turnstileSiteKey,
        callback: value => { token = value; message.textContent = ''; },
        'expired-callback': () => { token = ''; message.textContent = 'Verification expired. Please complete it again.'; },
        'error-callback': () => { token = ''; message.textContent = 'Verification failed to load. Please try again.'; }
      });
    };
    script.onerror = () => { message.textContent = 'Could not load human verification. Check your connection and reload the page.'; };
    document.head.append(script);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupWidget, {once:true});
  else setupWidget();
})();

// Add a discoverable link on the signed-in dashboard; the destination still
// checks that the current user's self-declared account type is organization.
(() => {
  if (!/dashboard\.html$/.test(window.location.pathname) || /organization-dashboard\.html$/.test(window.location.pathname)) return;
  const addLink = () => {
    const nav = document.querySelector('header nav');
    if (!nav || nav.querySelector('.organization-dashboard-link')) return;
    const link = document.createElement('a');
    link.className = 'organization-dashboard-link';
    link.href = 'organization-dashboard.html';
    link.textContent = 'Organization dashboard';
    nav.prepend(link);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addLink, {once:true});
  else addLink();
})();


// ConfigKit global online presence: ephemeral Realtime state only (no activity history table).
(() => {
  const config = window.CONFIGKIT_AUTH || (window.CONFIGKIT_AUTH = {});
  const topic = 'configkit-global-presence-v1';
  const isCommunity = () => location.pathname.endsWith('/community.html');
  const showStatus = online => {
    let node = document.getElementById('configkit-global-presence-status');
    if (!online) { node?.remove(); return; }
    if (!node) {
      node = document.createElement('div'); node.id = 'configkit-global-presence-status';
      node.setAttribute('role','status'); node.setAttribute('aria-live','polite');
      node.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147482000;padding:8px 12px;border:1px solid #b8dfc7;border-radius:999px;background:#f0fbf4;color:#176b43;box-shadow:0 4px 18px #102a1a1a;font:650 12px/1.3 system-ui,sans-serif;pointer-events:none';
      (document.body || document.documentElement).append(node);
    }
    node.textContent = '● Online in ConfigKit';
  };
  config.startGlobalPresence = client => {
    if (isCommunity() || !client?.auth || config._globalPresenceStarted) return;
    config._globalPresenceStarted = true;
    let channel = null, userId = null, closed = false;
    const stop = async () => { const old=channel; channel=null; userId=null; showStatus(false); if(old){try{await client.removeChannel(old);}catch(_){}} };
    const start = async user => {
      if(closed||!user?.id){await stop();return;}
      if(channel&&userId===user.id)return;
      await stop(); userId=user.id;
      channel=client.channel(topic,{config:{private:true,presence:{key:user.id}}});
      channel.subscribe(async state=>{
        if(closed||!channel)return;
        if(state==='SUBSCRIBED'){
          try{await channel.track({user_id:user.id,page:location.pathname.split('/').pop()||'home',online_at:new Date().toISOString()});showStatus(true);}
          catch(error){showStatus(false);console.debug('ConfigKit global presence unavailable.',error?.message||error);}
        }else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(state))showStatus(false);
      });
    };
    client.auth.onAuthStateChange((event,session)=>setTimeout(()=>{if(event==='SIGNED_OUT'||!session?.user)stop();else start(session.user);},0));
    client.auth.getSession().then(({data,error})=>{if(!error&&data?.session?.user)start(data.session.user);}).catch(()=>{});
    window.addEventListener('pagehide',()=>{closed=true;stop();},{once:true});
  };
  window.addEventListener('load', () => {
    if (isCommunity() || config._globalPresenceStarted) return;
    const initialize = () => {
      try {
        const client = config.getClient ? config.getClient() : config.createClient?.();
        if (client) config.startGlobalPresence(client);
      } catch (error) { console.debug('ConfigKit global presence was not started on this page.',error?.message||error); }
    };
    if (window.supabase?.createClient) { initialize(); return; }
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2';
    script.async=true; script.onload=initialize;
    script.onerror=()=>console.debug('ConfigKit presence SDK unavailable on this page.');
    document.head.append(script);
  },{once:true});
})();

// Route sessions with enabled recovery codes and no verified second factor through
// login.html. Database RLS remains the enforcement boundary; this is the
// user-facing redirect that lets the user complete the email challenge.
(() => {
  const isLoginPage = () => window.location.pathname.endsWith('/login.html') || window.location.pathname === '/login';
  if (isLoginPage()) return;

  const installGuard = sdk => {
    if (!sdk?.createClient || sdk.createClient.__configKitRecoveryGuard) return;
    const originalCreateClient = sdk.createClient.bind(sdk);
    const wrappedCreateClient = (...args) => {
      const [url, key, suppliedOptions = {}] = args;
      const authOptions = suppliedOptions.auth || {};
      const client = originalCreateClient(url, key, {
        ...suppliedOptions,
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          ...authOptions,
          storageKey: authOptions.storageKey || window.CONFIGKIT_AUTH?.sessionStorageKey || 'sb-gwhqnqzzlgslwgijkkpt-auth-token'
        }
      });
      window.CONFIGKIT_AUTH?.trackSession?.(client);
      window.CONFIGKIT_AUTH?.startGlobalPresence?.(client);
      if (client?.auth?.onAuthStateChange && !client.auth.__configKitRecoveryGuardInstalled) {
        client.auth.__configKitRecoveryGuardInstalled = true;
        client.auth.onAuthStateChange((event, session) => {
          if (!session) return;
          setTimeout(async () => {
            try {
              // Only call user-specific APIs with a current first-party session.
              // OAuth client sessions are intentionally blocked by server-side RLS.
              const encoded = session.access_token.split('.')[1];
              if (!encoded) return;
              const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
              const claims = JSON.parse(atob(base64 + '='.repeat((4 - base64.length % 4) % 4)));
              const expiresAt = Number(claims.exp || 0);
              if (
                claims.role !== 'authenticated' ||
                claims.sub !== session.user?.id ||
                !Number.isFinite(expiresAt) ||
                expiresAt <= Math.floor(Date.now() / 1000) + 30 ||
                claims.client_id
              ) return;
              const {data:lockState, error:lockStateError} = await client.rpc('is_my_account_locked');
              if (!lockStateError && lockState === true) {
                await client.auth.signOut({scope:'local'});
                if (!window.location.pathname.endsWith('/account-locked.html')) {
                  window.location.replace('account-locked.html');
                }
                return;
              }
              // Events are publicly browsable; RSVP and owner writes remain protected by RLS.
              const pageName = window.location.pathname.split('/').pop();
              // Shared ConfigKit Shortcut recipes are deliberately public, read-only views.
              // They contain only the recipe explicitly shared by its owner, not private shortcuts.
              if (pageName === 'configkit-shortcuts.html' && new URLSearchParams(window.location.search).has('share')) return;
              // Public creator portfolios are read-only for visitors; do not redirect
              // them through the account recovery/MFA gate merely to view a profile.
              if (pageName === 'events.html' || pageName === 'kids-zone.html' || pageName === 'creators.html' || pageName === 'creator-profile.html') return;
              const {data: recovery, error:recoveryError} = await client.functions.invoke('recovery-codes', {body:{action:'status'}});
              const recoveryVerified = !recoveryError && recovery?.verified;
              // A configured recovery gate is normally required here.
              // The signed passkey/WebAuthn claim is checked below as the
              // explicit ConfigKit replacement for the separate code prompt.
              const recoveryNeedsVerification = !recoveryError && recovery?.enabled && !recoveryVerified;
              if (!recoveryNeedsVerification) return;
              const {data: assurance, error:assuranceError} = await client.auth.mfa.getAuthenticatorAssuranceLevel();
              if (assuranceError) throw assuranceError;
              if (assurance?.currentLevel === 'aal2') return;
              // Only a method in Supabase's signed JWT may qualify as passkey sign-in.
              // Do not trust user metadata or client-provided flags for this decision.
              const {data: claimsData, error: claimsError} = await client.auth.getClaims(session.access_token);
              if (claimsError) throw claimsError;
              const signedMethods = [
                ...(assurance?.currentAuthenticationMethods || []),
                ...(claimsData?.claims?.amr || [])
              ];
              const verifiedPasskey = signedMethods.some(item => {
                const method = typeof item === 'string' ? item : item?.method;
                return ['passkey', 'webauthn'].includes(String(method || '').toLowerCase());
              });
              if (verifiedPasskey) return;
              // Other primary sign-in methods still require the separate recovery verification.
              // RLS enforces this independently; redirect here so users see the
              // recovery challenge instead of a save-time policy error.
              const currentPage = window.location.pathname.split('/').pop();
              const destination = ['account-settings.html','dashboard.html','matterport-studio.html','organization-dashboard.html','builder-discussion.html','community.html','community-games.html','video-studio.html','universal-search.html','profile-library.html','notes.html','tasks.html','contacts.html','invoices.html','projects.html','backup-restore.html','forms.html','roadmap.html','education-ai.html','configkit-ai.html','configkit-app-store.html','configkit-shortcuts.html'].includes(currentPage) ? currentPage : 'dashboard.html';
              window.location.replace('login.html?auth-check=shared-recovery&next=' + encodeURIComponent(destination));
            } catch (_) {
              // RLS still denies protected data if verification is missing.
            }
          }, 0);
        });
      }
      return client;
    };
    wrappedCreateClient.__configKitRecoveryGuard = true;
    sdk.createClient = wrappedCreateClient;
  };

  let sdkRef = window.supabase;
  try {
    Object.defineProperty(window, 'supabase', {
      configurable: true,
      get: () => sdkRef,
      set: value => {
        sdkRef = value;
        installGuard(value);
      }
    });
    installGuard(sdkRef);
  } catch (error) {
    console.error('Could not initialize the recovery-code redirect guard.', error);
  }
})();


// ConfigKit public maintenance gate. The owner dashboard remains accessible.
(() => {
  const path = window.location.pathname;
  if (path.endsWith('/maintenance.html') || path.endsWith('/owner-control.html')) return;
  const endpoint = 'https://gwhqnqzzlgslwgijkkpt.supabase.co/functions/v1/owner-site-control';
  fetch(endpoint, {headers:{apikey:window.CONFIGKIT_AUTH?.supabaseAnonKey || ''},cache:'no-store'})
    .then(r => { if (!r.ok) throw new Error('status unavailable'); return r.json(); })
    .then(state => {
      if (state.maintenance_mode) {
        const target = new URL('maintenance.html', window.location.href);
        target.searchParams.set('from', path.split('/').pop() || 'home');
        window.location.replace(target.toString());
      }
    })
    .catch(() => { /* Fail open: an unavailable control API must not take the public site offline. */ });
})();


// Load the floating ConfigKit AI assistant on pages that include the shared auth config.
(() => {
  if (document.querySelector('script[data-configkit-ai-widget]')) return;
  const script = document.createElement('script');
  script.src = 'configkit-ai-widget.js';
  script.defer = true;
  script.dataset.configkitAiWidget = 'true';
  document.head.append(script);
})();


// ConfigKit ID: provide a consistent route to the central identity page on
// pages that load the shared auth configuration. This is navigation only;
// each app must continue enforcing access through Supabase Auth and RLS.
(() => {
  const addIdentityLinks = () => {
    const nav = document.querySelector('header nav');
    if (!nav) return;
    if (!nav.querySelector('.configkit-identity-link')) {
      const identity = document.createElement('a');
      identity.className = 'configkit-identity-link';
      identity.href = '/authentication.html';
      identity.textContent = 'ConfigKit ID';
      nav.append(identity);
    }
    if (!nav.querySelector('.configkit-security-alerts-link')) {
      const alerts = document.createElement('a');
      alerts.className = 'configkit-security-alerts-link';
      alerts.href = '/security-alerts.html';
      alerts.textContent = 'Security Alerts';
      nav.append(alerts);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addIdentityLinks, {once:true});
  else addIdentityLinks();
})();


// ConfigKit Task Manager recent-page tracker.
// Read the existing Supabase browser session directly first. This works even
// on pages where the Supabase SDK is delayed, blocked, or never instantiated.
(() => {
  const PREFIX = 'configkit.task-manager.recent.v1.';
  const TOKEN_KEY = window.CONFIGKIT_AUTH?.sessionStorageKey || 'sb-gwhqnqzzlgslwgijkkpt-auth-token';
  const SKIP = new Set(['login.html','logout.html','task-manager.html']);
  let lastRecorded = '';
  const page = () => location.pathname.split('/').pop() || 'index.html';
  const decode = token => {
    try {
      const part = String(token || '').split('.')[1];
      if (!part) return null;
      const normalized = part.replace(/-/g,'+').replace(/_/g,'/');
      return JSON.parse(atob(normalized + '='.repeat((4-normalized.length%4)%4)));
    } catch (_) { return null; }
  };
  const getSession = () => {
    try {
      const raw = localStorage.getItem(TOKEN_KEY);
      if (!raw) return null;
      const stored = JSON.parse(raw);
      const accessToken = stored?.access_token || stored?.currentSession?.access_token;
      const userId = stored?.user?.id || stored?.currentSession?.user?.id || decode(accessToken)?.sub;
      const claims = decode(accessToken);
      if (!accessToken || !userId || claims?.sub !== userId || claims?.role !== 'authenticated') return null;
      if (Number(claims.exp || 0) <= Math.floor(Date.now()/1000)) return null;
      return {userId};
    } catch (_) { return null; }
  };
  const record = () => {
    try {
      const path = page();
      if (SKIP.has(path) || path.startsWith('auth-callback')) return;
      const session = getSession();
      if (!session) return;
      const key = PREFIX + session.userId;
      const fullPath = path + location.search + location.hash;
      const signature = session.userId + ':' + fullPath;
      if (lastRecorded === signature) return;
      const rows = JSON.parse(localStorage.getItem(key) || '[]');
      const entry = {
        path: fullPath,
        title: (document.title || path).replace(/\\s*[—|·].*$/, '').slice(0,160),
        visited_at: new Date().toISOString()
      };
      localStorage.setItem(key, JSON.stringify([entry, ...rows.filter(x => x?.path !== fullPath)].slice(0,100)));
      lastRecorded = signature;
    } catch (error) {
      console.debug('ConfigKit recent-page tracking unavailable on this page.', error);
    }
  };
  const start = () => {
    record();
    // Auth can be restored after initial page parsing. Retry briefly without
    // depending on the Supabase SDK or its auth lock.
    let attempts = 0;
    const retry = () => {
      if (getSession() || ++attempts >= 40) { record(); return; }
      setTimeout(retry,250);
    };
    retry();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
  window.addEventListener('pageshow',record);
  window.addEventListener('focus',record);
  document.addEventListener('visibilitychange',() => { if (!document.hidden) record(); });
})();
