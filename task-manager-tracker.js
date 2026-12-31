/* ConfigKit Task Manager: canonical account-only recent-page tracker. */
(() => {
  'use strict';
  if (window.__configKitTaskManagerTracker) return;
  window.__configKitTaskManagerTracker = true;
  window.__configKitTaskManagerTrackerStatus = 'starting';

  const skip = new Set(['login.html', 'logout.html', 'task-manager.html', 'reset-password.html', 'set-password.html']);
  const currentPage = () => location.pathname.split('/').filter(Boolean).pop() || 'index.html';

  // Poll for the global rather than relying only on a script load event.
  // A dynamically added script may already have finished before a listener is attached.
  const loadScript = (src, test, timeoutMs = 15000) => new Promise((resolve, reject) => {
    if (test()) return resolve();
    let script = [...document.scripts].find(s => {
      try { return s.src && new URL(s.src, location.href).pathname === new URL(src, location.href).pathname; }
      catch (_) { return false; }
    });
    if (!script) {
      script = document.createElement('script');
      script.src = src;
      script.async = true;
      (document.head || document.documentElement).append(script);
    }
    let finished = false;
    const started = Date.now();
    const finish = (error) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      script.removeEventListener('error', onError);
      if (error) reject(error); else resolve();
    };
    const onError = () => finish(new Error('Could not load ' + src));
    script.addEventListener('error', onError, { once: true });
    const check = () => {
      if (test()) return finish();
      if (Date.now() - started >= timeoutMs) return finish(new Error('Timed out waiting for ' + src));
      timer = setTimeout(check, 50);
    };
    let timer = setTimeout(check, 0);
  });

  async function boot() {
    const page = currentPage();
    if (skip.has(page) || page.startsWith('auth-callback')) {
      window.__configKitTaskManagerTrackerStatus = 'skipped';
      return;
    }
    try {
      await loadScript('/auth-config.js?v=task-manager-global-tracker-20261231a', () => !!window.CONFIGKIT_AUTH);
      // Match the SDK version already used by Task Manager itself.
      await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.112.4', () => !!window.supabase?.createClient);

      const cfg = window.CONFIGKIT_AUTH;
      const client = cfg?.getClient?.() || cfg?.createClient?.();
      if (!client?.auth) throw new Error('ConfigKit account client is unavailable.');

      let lastSaved = '';
      let inFlight = Promise.resolve();
      const record = async session => {
        const userId = session?.user?.id;
        if (!userId) return;
        const path = location.pathname.replace(/^\//, '') + location.search + location.hash;
        const signature = userId + ':' + path;
        if (signature === lastSaved) return;

        const title = (document.title || page).replace(/\s*[—|·].*$/, '').slice(0, 160);
        const visitedAt = new Date().toISOString();
        // Save locally first so Task Manager can recover this visit even if
        // the network or Supabase request fails on this page.
        try {
          const key = 'configkit.task-manager.recent.v1.' + userId;
          let rows = [];
          try { rows = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) {}
          localStorage.setItem(key, JSON.stringify([
            { path, title, visited_at: visitedAt },
            ...rows.filter(x => x?.path !== path)
          ].slice(0, 100)));
        } catch (_) {}

        const { error } = await client.from('configkit_task_manager_recent_pages').upsert({
          user_id: userId,
          page_path: path,
          page_title: title,
          visited_at: visitedAt
        }, { onConflict: 'user_id,page_path' });
        if (error) throw error;

        lastSaved = signature;
        window.__configKitTaskManagerTrackerStatus = 'recorded';
      };

      const queueRecord = session => {
        // Defer database work until after Supabase finishes its auth-state callback.
        inFlight = inFlight.then(() => record(session)).catch(error => {
          window.__configKitTaskManagerTrackerStatus = 'error';
          console.warn('[ConfigKit Task Manager] Could not save this page visit:', error.message);
        });
      };

      client.auth.onAuthStateChange((_event, session) => {
        setTimeout(() => queueRecord(session), 0);
      });

      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data?.session) await record(data.session);
      else window.__configKitTaskManagerTrackerStatus = 'waiting-for-sign-in';
    } catch (error) {
      window.__configKitTaskManagerTrackerStatus = 'error';
      console.warn('[ConfigKit Task Manager] Tracker could not start:', error.message);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
