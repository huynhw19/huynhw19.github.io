(() => {
  "use strict";
  const OWNER_ID = "dc7d85d3-e40c-4002-87ea-8df7f904a3ed";
  const FN = "https://gwhqnqzzlgslwgijkkpt.supabase.co/functions/v1/configkit-github-control";
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const categories = [
    ["Repository intelligence", [
      ["Repository snapshot","Inspect the complete repository metadata.","repository"],["Repository identity","View owner, name and repository ID.","repository"],["Visibility inspector","Check whether the repository is public or private.","repository"],["Default branch monitor","Inspect the configured default branch.","repository"],["Repository permissions","Review the permissions returned for this installation.","repository"],["Repository size report","View the repository size metadata.","repository"],["Merge strategy settings","Inspect enabled merge strategies.","repository"],["Archive status check","Check whether the repository is archived.","repository"],["Repository activity timestamps","Inspect creation and update metadata.","repository"],["Repository metadata export","View the complete repository response.","repository"]
    ]],
    ["Repository discovery", [
      ["Installed repository list","List repositories available to the GitHub App.","repositories"],["Repository selection audit","Review the repositories exposed to this installation.","repositories"],["Repository name index","Build a name and owner index from installed repositories.","repositories"],["Repository visibility index","Group installed repositories by visibility.","repositories"],["Repository permissions index","Summarize access metadata for installed repositories.","repositories"],["Repository size overview","Compare size metadata across installed repositories.","repositories"],["Repository language overview","Inspect language metadata where available.","repositories"],["Repository update overview","Review recent repository update timestamps.","repositories"],["Repository inventory export","View the complete installed repository inventory.","repositories"],["Repository inventory refresh","Reload the installed repository inventory.","repositories"]
    ]],
    ["File and folder explorer", [
      ["Root folder browser","List the root directory contents.","contents",{"path":""}],["README file finder","Check the README file in the repository root.","contents",{"path":""}],["Documentation folder browser","Browse the docs folder.","contents",{"path":"docs"}],["Source folder browser","Browse the src folder.","contents",{"path":"src"}],["Public assets browser","Browse the public folder.","contents",{"path":"public"}],["Supabase folder browser","Browse Supabase project files.","contents",{"path":"supabase"}],["Workflow folder browser","Browse GitHub workflow files.","contents",{"path":".github/workflows"}],["Config file inventory","Browse root configuration files.","contents",{"path":""}],["File type inventory","Summarize file extensions in the root listing.","contents",{"path":""}],["Folder structure snapshot","View the selected repository folder structure.","contents",{"path":""}]
    ]],
    ["Branch intelligence", [
      ["Branch directory","List repository branches.","branches"],["Branch count","Count branches returned by GitHub.","branches"],["Branch name index","Create a quick branch-name listing.","branches"],["Branch commit pointers","Inspect the latest commit SHA for each branch.","branches"],["Branch sorting view","Review branches alphabetically.","branches"],["Main branch check","Inspect the configured default branch metadata.","repository"],["Main branch protection","Inspect protection on the main branch.","branch_protection",{"branch":"main"}],["Development branch protection","Inspect protection on the development branch.","branch_protection",{"branch":"development"}],["Release branch protection","Inspect protection on the release branch.","branch_protection",{"branch":"release"}],["Branch inventory export","View the full branch response.","branches"]
    ]],
    ["Commit intelligence", [
      ["Recent commit history","Load the latest commits.","commits"],["Latest commit details","Inspect the newest commit record.","commits"],["Commit message index","Review recent commit messages.","commits"],["Commit author overview","Review commit author metadata.","commits"],["Commit timestamp overview","Inspect commit dates.","commits"],["Commit SHA inventory","List recent commit identifiers.","commits"],["Commit history on main","Load commits from main.","commits",{"branch":"main"}],["Commit history on development","Load commits from development.","commits",{"branch":"development"}],["Commit history on release","Load commits from release.","commits",{"branch":"release"}],["Commit data export","View the full recent commit response.","commits"]
    ]],
    ["Issue workspace", [
      ["Open issue inbox","Load open issues.","issues",{"state":"open"}],["Closed issue archive","Load closed issues.","issues",{"state":"closed"}],["Issue title index","Review issue titles and numbers.","issues",{"state":"open"}],["Issue author overview","Review issue creator metadata.","issues",{"state":"open"}],["Issue label overview","Inspect labels attached to open issues.","issues",{"state":"open"}],["Issue milestone overview","Inspect milestone metadata on open issues.","issues",{"state":"open"}],["Issue activity overview","Review open issue update timestamps.","issues",{"state":"open"}],["Issue triage queue","Load the open issue queue for triage.","issues",{"state":"open"}],["Closed issue review","Review recently closed issues.","issues",{"state":"closed"}],["Issue data export","View the complete open issue response.","issues",{"state":"open"}]
    ]],
    ["Pull request workspace", [
      ["Open pull request inbox","Load open pull requests.","pulls",{"state":"open"}],["Closed pull request archive","Load closed pull requests.","pulls",{"state":"closed"}],["Pull request title index","Review pull request titles and numbers.","pulls",{"state":"open"}],["Pull request branch map","Inspect source and target branches.","pulls",{"state":"open"}],["Pull request author overview","Review pull request creator metadata.","pulls",{"state":"open"}],["Pull request review queue","Load open pull requests for review.","pulls",{"state":"open"}],["Merged and closed review","Inspect closed pull request records.","pulls",{"state":"closed"}],["Draft pull request finder","Inspect open pull requests for draft status.","pulls",{"state":"open"}],["Pull request update overview","Review pull request update timestamps.","pulls",{"state":"open"}],["Pull request data export","View the complete open pull request response.","pulls",{"state":"open"}]
    ]],
    ["Automation and CI", [
      ["Workflow directory","List configured GitHub Actions workflows.","workflows"],["Workflow status overview","Inspect workflow enabled and state metadata.","workflows"],["Workflow file index","Review workflow file paths.","workflows"],["Workflow ID index","Review workflow identifiers.","workflows"],["Recent run history","Load recent workflow runs.","runs"],["Run status monitor","Inspect queued, in-progress and completed runs.","runs"],["Run conclusion overview","Review success, failure and cancelled conclusions.","runs"],["Run branch overview","Review branches used by recent runs.","runs"],["Run event overview","Inspect trigger event metadata for recent runs.","runs"],["Automation data export","View workflow and run records.","workflows"]
    ]],
    ["Releases and versions", [
      ["Release library","Load published releases.","releases"],["Latest release review","Inspect the newest release record.","releases"],["Release notes browser","Review release descriptions and notes.","releases"],["Release tag index","Inspect tags attached to releases.","releases"],["Tag directory","List repository tags.","tags"],["Tag commit pointers","Inspect commit references for tags.","tags"],["Version inventory","Review release and tag names.","tags"],["Pre-release review","Inspect release prerelease metadata.","releases"],["Draft release review","Inspect release draft metadata.","releases"],["Release data export","View the full release response.","releases"]
    ]],
    ["Deployment and access", [
      ["Deployment history","Load recent deployment records.","deployments"],["Collaborator directory","List repository collaborators.","collaborators"],["Webhook inventory","Inspect configured repository webhooks.","webhooks"],["GitHub Pages status","Inspect Pages configuration and publishing status.","pages"],["Environment directory","List repository environments.","environments"],["Dependabot alert inbox","Load open Dependabot alerts.","dependabot_alerts"],["Code scanning alert inbox","Load open code scanning alerts.","code_alerts"],["Secret scanning alert summary","Load secret scanning alert metadata only.","secret_alerts"],["Repository admin snapshot","Review repository administration metadata.","repository"],["Access and deployment export","View deployment, collaborator and environment metadata.","deployments"]
    ]]
  ];
  const features = categories.flatMap(([category, items]) => items.map(([name, description, action, params]) => ({category,name,description,action,params:params||{}})));
  let client;
  function inject() {
    const tabs = document.querySelector(".tabs");
    if (!tabs || $("tab-power")) return;
    const tab = document.createElement("button");
    tab.dataset.tab = "power";
    tab.textContent = "💯 Power tools";
    tabs.append(tab);
    const section = document.createElement("section");
    section.className = "section";
    section.id = "tab-power";
    section.hidden = true;
    section.innerHTML = `
      <div class="panel">
        <div class="eyebrow">100 integrated capabilities</div>
        <h2>💯 ConfigKit GitHub Power Center</h2>
        <p class="hint">One workspace for repository intelligence, files, branches, commits, issues, pull requests, automation, releases, deployments and security. No GitHub website navigation required.</p>
        <div class="toolbar"><input id="powerSearch" placeholder="Search all 100 tools…" aria-label="Search power tools"><select id="powerCategory" aria-label="Filter category"><option value="">All categories</option>${categories.map(c=>'<option value="'+esc(c[0])+'">'+esc(c[0])+'</option>').join("")}</select><span class="pill" id="powerCount">100 tools</span></div>
      </div>
      <div class="panel">
        <div class="eyebrow">Pull request control</div><h2>🔀 Merge & compare center</h2>
        <p class="hint">Inspect a pull request before merging. ConfigKit checks that it is open, not a draft, and reported mergeable by GitHub. A second confirmation is required before the merge is submitted.</p>
        <div class="split">
          <div class="field"><label for="mergePrNumber">Pull request number</label><input id="mergePrNumber" inputmode="numeric" placeholder="e.g. 42"></div>
          <div class="field"><label for="mergeMethod">Merge method</label><select id="mergeMethod"><option value="squash">Squash and merge</option><option value="merge">Create a merge commit</option><option value="rebase">Rebase and merge</option></select></div>
        </div>
        <div class="toolbar"><button id="inspectMergePr" class="primary">Inspect pull request</button><button id="submitMergePr" disabled>Merge inspected pull request</button></div>
        <div id="mergePrSummary" class="empty">No pull request inspected yet.</div>
        <hr><h3>Compare branches</h3>
        <div class="split"><div class="field"><label for="compareBase">Base branch</label><input id="compareBase" value="main"></div><div class="field"><label for="compareHead">Compare branch</label><input id="compareHead" placeholder="feature/my-change"></div></div>
        <button id="compareBranches" class="primary">Compare branches</button>
      </div>
      <div id="powerGroups"></div>
      <div class="panel"><h3>Tool output</h3><p class="hint" id="powerOutputLabel">Choose any tool above to run it inside ConfigKit.</p><pre class="output" id="powerOutput">Ready — 100 tools available.</pre></div>`;
    tabs.after(section);
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tabs button").forEach(b=>b.setAttribute("aria-selected",String(b===tab)));
      document.querySelectorAll(".section").forEach(s=>s.hidden=s.id!=="tab-power");
    });
    $("powerSearch").addEventListener("input", render);
    $("powerCategory").addEventListener("change", render);
    render();
    let inspectedMerge = null;
    async function callAction(action, params = {}) {
      const cfg = window.CONFIGKIT_AUTH || {};
      if (!client) client = cfg.getClient ? cfg.getClient() : window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      const {data:{session}} = await client.auth.getSession();
      if (!session?.access_token || session.user?.id !== OWNER_ID) throw new Error("Owner sign-in required.");
      const [owner,repo] = (($("repoSelect")?.value || "huynhw19/huynhw19.github.io")).split("/");
      const response = await fetch(FN, {method:"POST",headers:{Authorization:"Bearer "+session.access_token,apikey:cfg.supabaseAnonKey,"Content-Type":"application/json"},body:JSON.stringify({action,owner,repo,...params})});
      const data = await response.json().catch(()=>({error:"Invalid server response"}));
      if (!response.ok || data.error) throw new Error(data.error || "GitHub request failed.");
      return data.result;
    }
    $("inspectMergePr").addEventListener("click", async () => {
      const number = Number($("mergePrNumber").value);
      const summary = $("mergePrSummary");
      inspectedMerge = null; $("submitMergePr").disabled = true;
      if (!Number.isSafeInteger(number) || number < 1) { summary.textContent = "Enter a valid pull request number."; return; }
      summary.textContent = "Checking pull request with GitHub…";
      try {
        const p = await callAction("pull_details",{number});
        inspectedMerge = p;
        const canMerge = p.state === "open" && !p.draft && p.mergeable === true && !p.merged;
        summary.className = "data-item";
        summary.innerHTML = "<strong>#"+esc(p.number)+" · "+esc(p.title)+"</strong><p>"+esc(p.head)+" → "+esc(p.base)+"</p><small>State: "+esc(p.state)+" · Draft: "+(p.draft?"Yes":"No")+" · Mergeability: "+esc(p.mergeable===true?"Ready":p.mergeable===false?"Conflicts":"Checking")+"</small>";
        $("submitMergePr").disabled = !canMerge;
        $("powerOutputLabel").textContent = "Inspected pull request #"+number;
        $("powerOutput").textContent = JSON.stringify(p,null,2);
      } catch (e) { summary.className="empty"; summary.textContent=e.message||"Could not inspect pull request."; }
    });
    $("submitMergePr").addEventListener("click", async () => {
      if (!inspectedMerge || inspectedMerge.mergeable !== true) return;
      const number = inspectedMerge.number;
      const method = $("mergeMethod").value;
      if (!confirm("Merge pull request #"+number+" using "+method+"? This changes the repository and cannot be automatically undone.")) return;
      $("submitMergePr").disabled = true;
      $("mergePrSummary").textContent = "Submitting merge request…";
      try {
        const result = await callAction("merge_pull",{number,merge_method:method});
        inspectedMerge = null;
        $("mergePrSummary").className="data-item";
        $("mergePrSummary").textContent = result.merged ? "Merged successfully. Commit: "+(result.sha||"created") : "GitHub responded: "+JSON.stringify(result);
        $("powerOutputLabel").textContent = "Merge result for pull request #"+number;
        $("powerOutput").textContent = JSON.stringify(result,null,2);
      } catch (e) {
        $("mergePrSummary").className="empty"; $("mergePrSummary").textContent=e.message||"Merge failed.";
      }
    });
    $("compareBranches").addEventListener("click", async () => {
      const base=$("compareBase").value.trim(), head=$("compareHead").value.trim();
      if (!base || !head) { $("powerOutputLabel").textContent="Enter both branch names."; return; }
      $("powerOutputLabel").textContent="Comparing "+base+"…"+head;
      try {
        const result=await callAction("compare_branches",{base,head});
        $("powerOutputLabel").textContent="Branch comparison completed";
        $("powerOutput").textContent=JSON.stringify({status:result.status,ahead_by:result.ahead_by,behind_by:result.behind_by,total_commits:result.total_commits,commits:result.commits?.map(c=>({sha:c.sha,message:c.commit?.message}))},null,2);
      } catch(e) { $("powerOutputLabel").textContent="Branch comparison failed"; $("powerOutput").textContent=e.message||"Request failed."; }
    });
  }
  function render() {
    const q = ($("powerSearch")?.value||"").toLowerCase();
    const cat = $("powerCategory")?.value||"";
    const visible = features.filter(f=>(!cat||f.category===cat)&&(!q||(f.name+" "+f.description+" "+f.category).toLowerCase().includes(q)));
    $("powerCount").textContent = visible.length+" / 100 tools";
    const groups = categories.map(([category])=>({category,items:visible.filter(f=>f.category===category)})).filter(g=>g.items.length);
    $("powerGroups").innerHTML = groups.map(g=>'<div class="panel"><h3>'+esc(g.category)+' <span class="pill">'+g.items.length+'</span></h3><div class="grid">'+g.items.map(f=>'<article class="tile"><h3>'+esc(f.name)+'</h3><p>'+esc(f.description)+'</p><div class="toolbar"><button class="primary" data-power="'+features.indexOf(f)+'">Run tool</button></div></article>').join("")+'</div></div>').join("")||'<div class="empty">No tools match your search.</div>';
    $("powerGroups").querySelectorAll("[data-power]").forEach(btn=>btn.addEventListener("click",()=>runFeature(features[Number(btn.dataset.power)])));
  }
  async function runFeature(feature) {
    const label=$("powerOutputLabel"), out=$("powerOutput");
    label.textContent="Running: "+feature.name+"…";
    out.textContent="Loading data from ConfigKit's secure GitHub connection…";
    try {
      const cfg=window.CONFIGKIT_AUTH||{};
      if(!client) client=cfg.getClient?cfg.getClient():window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      const {data:{session}}=await client.auth.getSession();
      if(!session?.access_token||session.user?.id!==OWNER_ID) throw new Error("Owner sign-in required. Please sign in to ConfigKit again.");
      const selected=$("repoSelect")?.value||"huynhw19/huynhw19.github.io";
      const [owner,repo]=selected.split("/");
      const response=await fetch(FN,{method:"POST",headers:{Authorization:"Bearer "+session.access_token,apikey:cfg.supabaseAnonKey,"Content-Type":"application/json"},body:JSON.stringify({action:feature.action,owner,repo,...feature.params})});
      const data=await response.json().catch(()=>({error:"Invalid server response"}));
      if(!response.ok||data.error) throw new Error(data.error||"The request failed.");
      const result=data.result;
      let summary=result;
      if(Array.isArray(result)) summary={count:result.length,items:result.slice(0,100)};
      else if(result&&Array.isArray(result.repositories)) summary={count:result.repositories.length,repositories:result.repositories};
      $("powerOutputLabel").textContent="Completed: "+feature.name+" · "+feature.category;
      out.textContent=JSON.stringify(summary,null,2);
    } catch(error) {
      $("powerOutputLabel").textContent="Could not complete: "+feature.name;
      out.textContent=error.message||"Tool failed.";
    }
  }
  function start() {
    if(!document.querySelector(".tabs")) return;
    inject();
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();
  setTimeout(start,700);
})();