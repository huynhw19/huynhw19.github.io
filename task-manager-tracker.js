/* ConfigKit Task Manager: account-only recent page tracking across the whole site. */
(() => {
  'use strict';
  if (window.__configKitTaskManagerTracker) return;
  window.__configKitTaskManagerTracker = true;
  const skip = new Set(['login.html','logout.html','task-manager.html']);
  const currentPage = () => location.pathname.split('/').filter(Boolean).pop() || 'index.html';
  const loadScript = (src, test) => new Promise((resolve, reject) => {
    if (test()) return resolve();
    const existing = [...document.scripts].find(s => s.src && new URL(s.src, location.href).pathname === new URL(src, location.href).pathname);
    const script = existing || document.createElement('script');
    if (!existing) { script.src = src; script.async = true; }
    script.addEventListener('load', resolve, {once:true});
    script.addEventListener('error', () => reject(new Error('Could not load ' + src)), {once:true});
    if (!existing) (document.head || document.documentElement).append(script);
  });
  async function boot() {
    const page = currentPage();
    if (skip.has(page) || page.startsWith('auth-callback')) return;
    try {
      await loadScript('/auth-config.js?v=task-manager-global-tracker-20261230d', () => !!window.CONFIGKIT_AUTH);
      await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.min.js', () => !!window.supabase?.createClient);
      const cfg = window.CONFIGKIT_AUTH;
      const client = cfg?.getClient?.() || cfg?.createClient?.();
      if (!client?.auth) throw new Error('ConfigKit account client is unavailable.');
      let lastSaved = '';
      const record = async session => {
        const userId = session?.user?.id;
        if (!userId) return;
        const path = location.pathname.replace(/^\//,'') + location.search + location.hash;
        const signature = userId + ':' + path;
        if (signature === lastSaved) return;
        const title = (document.title || page).replace(/\\s*[—|·].*$/, '').slice(0,160);
        const {error} = await client.from('configkit_task_manager_recent_pages').upsert({
          user_id: userId,
          page_path: path,
          page_title: title,
          visited_at: new Date().toISOString()
        }, {onConflict:'user_id,page_path'});
        if (error) throw error;
        lastSaved = signature;
        try {
          const key = 'configkit.task-manager.recent.v1.' + userId;
          let rows = [];
          try { rows = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) {}
          localStorage.setItem(key, JSON.stringify([{path,title,visited_at:new Date().toISOString()}, ...rows.filter(x=>x?.path!==path)].slice(0,100)));
        } catch (_) {}
      };
      client.auth.onAuthStateChange((_event, session) => { record(session).catch(error => console.warn('[ConfigKit Task Manager]', error.message)); });
      const {data,error} = await client.auth.getSession();
      if (error) throw error;
      if (data?.session) await record(data.session);
    } catch (error) {
      console.debug('[ConfigKit Task Manager] Recent-page tracking did not start on this page.', error);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once:true});
  else boot();
})();