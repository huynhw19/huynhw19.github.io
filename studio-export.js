/* ConfigKit Universal Studio Export — native files plus portable formats. */
(() => {
  if (window.__configKitUniversalExport) return;
  window.__configKitUniversalExport = true;
  const path = location.pathname.split("/").pop().toLowerCase();
  const extMap = {
    "python-studio.html":"py","javascript-studio.html":"js","coding-studio.html":"html",
    "html-studio.html":"html","css-studio.html":"css","xml-studio.html":"xml",
    "json-studio.html":"json","sql-studio.html":"sql","md-studio.html":"md",
    "txt-studio.html":"txt","bat-studio.html":"bat","linux-studio.html":"sh",
    "network-studio.html":"txt","console-studio.html":"txt","website-studio.html":"html",
    "creative-studio.html":"html","design-studio.html":"html","photo-studio.html":"txt",
    "video-studio.html":"txt","zip-studio.html":"txt","apk-studio.html":"txt",
    "xapk-studio.html":"txt","exe-studio.html":"txt","msi-studio.html":"txt",
    "dmg-studio.html":"txt","mobileconfig-builder.html":"mobileconfig",
    "webclip-builder.html":"mobileconfig","dns-builder.html":"txt",
    "oauth-app-studio.html":"json","drive-studio.html":"txt","offline-studio.html":"html",
    "scratch-studio.html":"txt","game-studio.html":"html","avatar-world-studio.html":"json",
    "super-studio.html":"html","tool-studio.html":"txt","matterport-studio.html":"html",
    "youtube-studio.html":"txt","configkit-editor.html":"html",
    "mario-editor.html":"html","mission-editor.html":"html",
    "minecraft-editor.html":"txt","sakura-school-editor.html":"json",
    "ship-destroyer-editor.html":"html","time-machine-editor.html":"html"
  };
  const nativeExt = extMap[path] || "txt";
  const mime = {py:"text/x-python",js:"text/javascript",html:"text/html",css:"text/css",xml:"application/xml",json:"application/json",sql:"application/sql",md:"text/markdown",txt:"text/plain",bat:"text/plain",sh:"text/x-shellscript",mobileconfig:"application/x-apple-aspen-config",};
  const slug = path.replace(/\.html$/,"") || "configkit-project";
  const safe = s => (s || "configkit-project").replace(/[^a-z0-9-_]+/gi,"-").replace(/^-+|-+$/g,"").slice(0,64) || "configkit-project";
  function editorText() {
    const selectors = ["textarea"," .CodeMirror-code"," .cm-content"," [contenteditable=true]"," .monaco-editor"];
    let best = "";
    for (const selector of selectors) for (const el of document.querySelectorAll(selector.trim())) {
      let value = "";
      if (el.matches("textarea,input")) value = el.value || "";
      else if (el.classList.contains("CodeMirror-code")) value = el.innerText || "";
      else if (el.classList.contains("cm-content")) value = el.innerText || "";
      else if (el.matches("[contenteditable=true]")) value = el.innerText || el.textContent || "";
      else if (el.classList.contains("monaco-editor")) value = el.innerText || "";
      if (value.trim().length > best.trim().length) best = value;
    }
    return best;
  }
  function download(name, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], {type:type || "text/plain;charset=utf-8"});
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function source() {
    const value = editorText();
    return value || document.querySelector("main")?.innerText || document.body.innerText || "";
  }
  const panel = document.createElement("aside");
  panel.id = "configkit-universal-export";
  panel.innerHTML = '<style>#configkit-universal-export{position:fixed;right:14px;bottom:14px;z-index:2147483000;background:linear-gradient(135deg,#24104f,#51258c);color:#fff;padding:12px;border:1px solid #e8caff;border-radius:16px;box-shadow:0 8px 30px #0005;font:600 13px system-ui;display:flex;gap:7px;align-items:center;flex-wrap:wrap;max-width:min(94vw,420px)}#configkit-universal-export select,#configkit-universal-export button{border:0;border-radius:9px;padding:8px 10px;font:inherit}#configkit-universal-export button{background:#ffd76a;color:#29134d;cursor:pointer}#configkit-universal-export small{width:100%;font-weight:500;opacity:.9}#configkit-universal-export select{max-width:150px}</style><strong>📦 Export project</strong><select aria-label="File format"><option value="native">Native (.'+nativeExt+')</option><option value="txt">Plain text (.txt)</option><option value="md">Markdown (.md)</option><option value="html">HTML (.html)</option><option value="json">JSON (.json)</option></select><button type="button">Export</button><button type="button" data-snapshot>Page copy</button><small>Download editable project content in a useful file format.</small>';
  document.body.appendChild(panel);
  const select = panel.querySelector("select");
  panel.querySelector("button").addEventListener("click", () => {
    const format = select.value, value = source(), base = safe(slug);
    let ext = format === "native" ? nativeExt : format;
    let content = value;
    if (format === "native" && ext === "json") { try { JSON.parse(value); } catch (_) { ext = "txt"; } }
    if (format === "native" && ext === "svg" && !/^\\s*<svg[\\s>]/i.test(value)) ext = "txt";
    if (format === "html") content = "<!doctype html>\n<html lang=\"en\">\n<head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>"+base+"</title></head>\n<body><pre>"+value.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]))+"</pre></body></html>";
    if (format === "json") content = JSON.stringify({project:base,studio:slug,exportedAt:new Date().toISOString(),content:value},null,2);
    download(base+"."+ext,content,mime[ext] || "text/plain;charset=utf-8");
  });
  const canvasButton = document.createElement("button");\n  canvasButton.type = "button"; canvasButton.textContent = "Canvas PNG"; canvasButton.hidden = !document.querySelector("canvas");\n  canvasButton.addEventListener("click", () => { const canvas = [...document.querySelectorAll("canvas")].sort((a,b)=>(b.width*b.height)-(a.width*a.height))[0]; if (!canvas) return; canvas.toBlob(blob => { if (blob) download(safe(slug)+"-canvas.png",blob,"image/png"); }); });\n  panel.appendChild(canvasButton);\n  panel.querySelector("[data-snapshot]").addEventListener("click", () => {
    const html = "<!doctype html>\n"+document.documentElement.outerHTML;
    download(safe(slug)+"-page.html",html,"text/html;charset=utf-8");
  });
  document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase()==="e") { e.preventDefault(); panel.querySelector("button").click(); } });
})();