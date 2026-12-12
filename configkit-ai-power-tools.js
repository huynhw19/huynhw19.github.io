/* ConfigKit AI Power Tools: 30 opt-in prompt workflows and conversation utilities. */
(() => {
'use strict';
function boot(){
 const chat=document.querySelector('.chat'),composer=document.querySelector('.composer'),messages=document.getElementById('messages'),question=document.getElementById('question');
 if(!chat||!composer||!messages||!question||document.getElementById('ai-power-tools'))return;
 const tools=[
 ['Explain simply','Explain this in beginner-friendly language. Define unfamiliar words and use a small example.'],
 ['Go deeper','Give me a more detailed explanation, including background, limitations and examples.'],
 ['Step-by-step','Break this into clear numbered steps. Explain each step and how to check the result.'],
 ['Give an example','Show me a practical example, then explain why it works.'],
 ['Use an analogy','Explain this with an everyday analogy and note where the analogy stops being accurate.'],
 ['Make a quiz','Create 5 original practice questions about this topic. Ask one at a time and wait for my answer.'],
 ['Make flashcards','Create 8 concise question-and-answer flashcards for revision.'],
 ['Study plan','Create a realistic study plan with short sessions, breaks and a progress checklist.'],
 ['Create checklist','Turn this into an actionable checklist grouped by preparation, doing and checking.'],
 ['Summarise','Summarise the key points and list the most important takeaway.'],
 ['Key terms','List important terms and explain each in one or two simple sentences.'],
 ['Pros and cons','Compare advantages, disadvantages and trade-offs without assuming one option is best.'],
 ['Compare options','Create a clear comparison of options, including similarities and when each fits.'],
 ['Brainstorm ideas','Generate 10 distinct practical ideas, group similar ones and identify easy starting points.'],
 ['Create an outline','Create a logical outline with headings, subheadings and key points.'],
 ['Improve writing','Rewrite the text for clarity and flow while preserving its meaning and voice.'],
 ['Proofread','Check grammar, spelling and punctuation. Show a corrected version and explain meaningful edits.'],
 ['Translate','Ask which language I want, then translate the supplied text while preserving meaning and tone.'],
 ['Draft an email','Help write a clear, polite email from the details I provide. Do not invent recipients or facts.'],
 ['Presentation plan','Create a slide-by-slide outline with titles, concise points, an opening and conclusion.'],
 ['Project planner','Turn this idea into milestones, dependencies, realistic tasks and completion checks.'],
 ['Troubleshoot','Diagnose this issue methodically. Start with safe checks and ask for missing details if needed.'],
 ['Explain code','Explain the supplied code in sections, describe inputs and outputs, and identify potential issues.'],
 ['Review formula','Explain the spreadsheet formula piece by piece and provide a small worked example.'],
 ['Mobileconfig guide','Explain relevant Apple configuration-profile concepts and safe review steps. Never ask for secrets.'],
 ['Find a ConfigKit tool','Identify the best existing ConfigKit workspace. Distinguish live features from planned features.'],
 ['Privacy review','Review this workflow for privacy risks, unnecessary data and safer alternatives.'],
 ['Safety review','Review these steps for practical safety and suggest safer, non-destructive alternatives.'],
 ['Next actions','Turn this discussion into the next 3 manageable actions with completion checks.'],
 ['Ask me questions','Ask one useful clarifying question at a time before proposing a solution.']
 ];
 const style=document.createElement('style');
 style.textContent='#ai-power-tools{border:1px solid #dce8df;background:linear-gradient(145deg,#f8fcf9,#f0f7f2);border-radius:14px;padding:14px;margin:0 0 14px}#ai-power-tools h2{margin:0;font-size:1.05rem;color:#174b39}#ai-power-tools .ai-tools-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}#ai-power-tools .ai-tools-sub{font-size:.85rem;color:#66736d;margin:5px 0 10px}#ai-power-tools .ai-tools-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:7px}#ai-power-tools button{font-size:.82rem;padding:8px 9px;min-height:38px}#ai-power-tools .ai-tool-count{font-size:.78rem;color:#66736d}#ai-power-tools .ai-tools-utils{display:flex;gap:7px;flex-wrap:wrap;margin-top:11px;padding-top:10px;border-top:1px solid #dce8df}#ai-power-tools input{width:100%;padding:9px;border:1px solid #cbd6cf;border-radius:9px;font:inherit;margin:8px 0}#ai-power-tools button:focus-visible,#ai-power-tools input:focus-visible{outline:3px solid #7bb99a;outline-offset:2px}';
 document.head.append(style);
 const panel=document.createElement('section');panel.id='ai-power-tools';panel.setAttribute('aria-labelledby','ai-power-tools-title');
 panel.innerHTML='<div class="ai-tools-head"><h2 id="ai-power-tools-title">✨ AI Power Tools</h2><span class="ai-tool-count">30 ready-to-use workflows</span></div><p class="ai-tools-sub">Choose a tool to prepare a prompt. Review it and press Send when ready.</p><input id="ai-chat-search" type="search" placeholder="Find a tool…" aria-label="Find an AI power tool"><div class="ai-tools-grid" id="ai-tools-grid"></div><div class="ai-tools-utils"><button type="button" class="secondary" id="ai-copy-last">Copy latest answer</button><button type="button" class="secondary" id="ai-export-chat">Export chat (.txt)</button><button type="button" class="secondary" id="ai-search-chat">Find in conversation</button><button type="button" class="secondary" id="ai-focus-chat">Focus chat</button></div><p id="ai-tools-status" class="ai-tools-sub" role="status" aria-live="polite"></p>';
 composer.parentNode.insertBefore(panel,composer);
 const grid=panel.querySelector('#ai-tools-grid'),status=panel.querySelector('#ai-tools-status');
 function render(filter){
  grid.replaceChildren();
  tools.forEach(([label,prompt])=>{
   if(!label.toLowerCase().includes((filter||'').toLowerCase()))return;
   const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;
   b.addEventListener('click',()=>{const current=question.value.trim();question.value=current?current+'\n\n'+prompt:prompt+'\n\nTopic or text:\n[Add your details here]';question.focus();status.textContent=label+' prompt added. Add your details and press Send.';});
   grid.append(b);
  });
  if(!grid.children.length){const p=document.createElement('p');p.className='ai-tools-sub';p.textContent='No matching tools. Try another search.';grid.append(p);}
 }
 render('');
 panel.querySelector('#ai-chat-search').addEventListener('input',e=>render(e.target.value));
 const assistantMessages=()=>[...messages.querySelectorAll('.bubble.assistant')].map(e=>e.textContent.trim()).filter(Boolean);
 panel.querySelector('#ai-copy-last').addEventListener('click',async()=>{
  const a=assistantMessages();if(!a.length){status.textContent='There is no assistant answer to copy yet.';return;}
  try{await navigator.clipboard.writeText(a[a.length-1]);status.textContent='Latest answer copied.';}catch{status.textContent='Clipboard access was blocked by your browser.';}
 });
 panel.querySelector('#ai-export-chat').addEventListener('click',()=>{
  const lines=[...messages.querySelectorAll('.bubble')].map(e=>(e.classList.contains('user')?'You':'ConfigKit AI')+':\n'+e.textContent.trim());
  if(!lines.length){status.textContent='There is no conversation to export yet.';return;}
  const url=URL.createObjectURL(new Blob([lines.join('\n\n')+'\n'],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
  a.href=url;a.download='configkit-ai-conversation.txt';document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);status.textContent='Conversation text file prepared on this device.';
 });
 panel.querySelector('#ai-search-chat').addEventListener('click',()=>{
  const term=window.prompt('Find a word or phrase in this conversation:');if(!term)return;
  const match=[...messages.querySelectorAll('.bubble')].find(e=>e.textContent.toLowerCase().includes(term.toLowerCase()));
  if(match){match.scrollIntoView({behavior:'smooth',block:'center'});status.textContent='Found a matching message.';}else status.textContent='No matching message found.';
 });
 panel.querySelector('#ai-focus-chat').addEventListener('click',()=>{
  panel.hidden=true;question.focus();const toggle=document.createElement('button');toggle.type='button';toggle.className='secondary';toggle.textContent='✨ Show AI Power Tools';toggle.style.margin='0 0 12px';
  toggle.addEventListener('click',()=>{panel.hidden=false;toggle.remove();});composer.parentNode.insertBefore(toggle,composer);status.textContent='Focus mode on. Use the button above the message box to reopen Power Tools.';
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();