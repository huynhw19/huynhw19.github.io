(() => {
  const form = document.getElementById('video-downloader-form');
  if (!form) return;
  const input = document.getElementById('youtube-video-url');
  const status = document.getElementById('youtube-video-status');
  const wrap = document.getElementById('youtube-video-preview-wrap');
  const frame = document.getElementById('youtube-video-preview');
  const download = document.getElementById('youtube-video-download');
  const watch = document.getElementById('youtube-video-watch');
  const clear = document.getElementById('youtube-video-clear');

  function parseYouTubeUrl(value) {
    let url;
    try { url = new URL(value.trim()); } catch (_) { return null; }
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let id = '';
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (['youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
      const parts = url.pathname.split('/').filter(Boolean);
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else if (['shorts', 'embed', 'live'].includes(parts[0])) id = parts[1] || '';
    } else return null;
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? { id, watchUrl: 'https://www.youtube.com/watch?v=' + id } : null;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const video = parseYouTubeUrl(input.value);
    if (!video) {
      wrap.hidden = true;
      frame.src = 'about:blank';
      status.className = 'status error';
      status.textContent = 'Please enter a valid YouTube video URL (watch, youtu.be, Shorts, or live link).';
      input.focus();
      return;
    }
    frame.src = 'https://www.youtube-nocookie.com/embed/' + video.id;
    watch.href = video.watchUrl;
    download.href = video.watchUrl;
    wrap.hidden = false;
    status.className = 'status success';
    status.textContent = 'Video preview is ready. Use YouTube’s own download options when they are available for this video and account.';
  });

  clear.addEventListener('click', () => {
    form.reset();
    frame.src = 'about:blank';
    wrap.hidden = true;
    status.className = 'status';
    status.textContent = 'Enter a valid YouTube video link to preview it.';
    input.focus();
  });
})();