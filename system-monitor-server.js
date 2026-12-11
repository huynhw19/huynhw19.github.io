(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const authNode = $('serverMonitorAuth');
  const uptimeNode = $('serverUptime');
  const checksNode = $('serverChecks');
  if (!authNode || !uptimeNode || !checksNode) return;
  const names = {
    'supabase-database': 'Supabase database',
    'configkit-website': 'ConfigKit website',
    'github-platform': 'GitHub platform',
    'supabase-platform': 'Supabase platform',
    'configkit-edge-functions': 'ConfigKit Edge Functions'
  };
  const clear = node => { while (node.firstChild) node.removeChild(node.firstChild); };
  const line = (node, title, detail, status) => {
    const item = document.createElement('div');
    item.className = 'event';
    const heading = document.createElement('strong');
    heading.textContent = title;
    const text = document.createElement('div');
    text.textContent = detail;
    const state = document.createElement('small');
    state.className = 'status ' + (status === 'operational' ? 'ok' : status === 'degraded' ? 'warn' : 'bad');
    state.textContent = status || 'unknown';
    item.append(heading, text, state);
    node.append(item);
  };
  const date = value => {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? 'Unknown time' : parsed.toLocaleString();
  };
  async function refresh() {
    authNode.className = 'status warn';
    authNode.textContent = 'Checking owner access…';
    try {
      const config = window.CONFIGKIT_AUTH;
      if (!config?.getClient) throw new Error('ConfigKit authentication is not available on this page.');
      const client = config.getClient();
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData?.session) {
        authNode.className = 'status warn';
        authNode.textContent = 'Sign in with the ConfigKit owner account to view server-side history.';
        clear(uptimeNode); clear(checksNode);
        line(checksNode, 'Authentication required', 'Server records are private and are not available to public visitors.', 'unavailable');
        return;
      }
      const { data, error } = await client.functions.invoke('configkit-system-monitor-data', { body: {} });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'The monitor API did not return data.');
      authNode.className = 'status ok';
      authNode.textContent = 'Owner authenticated · Last data refresh ' + new Date().toLocaleTimeString();
      clear(uptimeNode);
      const uptime = data.uptime_24h || [];
      if (!uptime.length) {
        line(uptimeNode, 'Waiting for scheduled checks', 'The first scheduled run has not produced history yet.', 'unavailable');
      } else {
        uptime.forEach(item => {
          const pct = item.uptime_percent == null ? '—' : item.uptime_percent.toFixed(2) + '%';
          line(uptimeNode, names[item.service] || item.service, pct + ' · ' + item.operational_checks + '/' + item.checks_24h + ' successful checks', item.uptime_percent === 100 ? 'operational' : item.uptime_percent >= 99 ? 'degraded' : 'down');
        });
      }
      clear(checksNode);
      const checks = data.checks || [];
      if (!checks.length) {
        line(checksNode, 'No server checks yet', 'Wait for the scheduled collector to run.', 'unavailable');
      } else {
        checks.slice(0, 30).forEach(item => {
          const latency = item.response_ms == null ? '' : ' · ' + Number(item.response_ms).toFixed(1) + ' ms';
          const http = item.http_status == null ? '' : ' · HTTP ' + item.http_status;
          line(checksNode, names[item.service_key] || item.service_key, date(item.checked_at) + latency + http + (item.details ? ' · ' + item.details : ''), item.status);
        });
      }
    } catch (error) {
      authNode.className = 'status bad';
      authNode.textContent = error?.message || 'Could not load server-side monitoring.';
      clear(uptimeNode); clear(checksNode);
      line(checksNode, 'Server data unavailable', 'Check your sign-in and the ConfigKit monitor Edge Function.', 'unavailable');
    }
  }
  $('serverRefresh')?.addEventListener('click', refresh);
  refresh();
  window.setInterval(refresh, 60000);
})();