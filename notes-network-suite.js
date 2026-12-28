(()=>{'use strict';
if(document.getElementById('notes-network-suite'))return;
const editor=document.getElementById('note-content'),title=document.getElementById('note-title'),out=document.getElementById('notes-2-output');
if(!editor||!title||!out)return;
const tools=[
['Network Inventory','Record network name, router model, access point locations and responsible contact.'],
['Device Register','Track device name, owner, purpose and whether it is still authorised. Do not record private identifiers unnecessarily.'],
['Network Map','Sketch the router, switches, access points and connected areas. Keep sensitive diagrams private.'],
['Wi-Fi Security Checklist','Review WPA2/WPA3 availability, strong encryption and whether obsolete security modes are disabled.'],
['Guest Network Checklist','Document guest-network availability, isolation and who is allowed to use it.'],
['Router Update Log','Record firmware version, update date and vendor advisory links.'],
['Patch Reminder','Create a reminder to check vendor security updates and apply approved updates.'],
['Admin Access Review','Record who is authorised to administer the router. Never write passwords or recovery codes in notes.'],
['DNS Configuration Notes','Document approved DNS settings and the reason for any changes.'],
['IP Address Planner','Record intended local address assignments and avoid publishing public-facing details.'],
['Outage Journal','Log when connectivity issues begin and end, affected devices and observed symptoms.'],
['Maintenance Schedule','Plan routine checks, update windows and the person responsible.'],
['Security Incident Log','Record suspicious events, dates, impact and safe remediation steps. Do not include secrets.'],
['Backup & Recovery Plan','Document where configuration backups are stored securely and how an authorised owner can restore them.'],
['Privacy Review','Check guest access, data collection, logging retention and unnecessary sharing.'],
['Connected Device Review','Manually review the router’s authorised device list and flag unfamiliar entries for the network owner.'],
['Phishing Awareness Notes','Collect examples of suspicious messages and safe reporting steps. Never open suspicious attachments.'],
['Network Change Record','Document approved changes, who authorised them and how to roll them back.'],
['Safe Troubleshooting Record','Record symptoms, browser/device, error messages and steps already tried.'],
['Owner Contact Sheet','Record the router owner, ISP support channel and escalation date. Avoid storing account credentials.']
];
const panel=document.createElement('section');panel.id='notes-network-suite';panel.style.cssText='margin:22px 0;padding:20px;border:1px solid rgba(120,130,180,.35);border-radius:18px;background:linear-gradient(135deg,rgba(95,75,180,.09),rgba(30,180,170,.08))';
panel.innerHTML='<h2>🌐 Network Studio</h2><p>20 practical network documentation and defensive-security tools. These tools create private notes; they do not scan networks, change router settings or store passwords.</p><div id="notes-network-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px"></div>';
const grid=panel.querySelector('#notes-network-grid');
tools.forEach((item,i)=>{const card=document.createElement('article');card.style.cssText='padding:14px;border:1px solid rgba(120,130,180,.25);border-radius:13px;background:rgba(255,255,255,.65)';const h=document.createElement('h3');h.textContent=(i+1)+'. '+item[0];const p=document.createElement('p');p.textContent=item[1];p.style.fontSize='0.92em';const b=document.createElement('button');b.type='button';b.textContent='Create note template';b.addEventListener('click',()=>{title.value=item[0];editor.value='# '+item[0]+'\n\n'+item[1]+'\n\n## Details\n- Date: '+new Date().toLocaleDateString()+'\n- Notes:\n\n## Follow-up\n- [ ] Review\n';editor.dispatchEvent(new Event('input',{bubbles:true}));editor.focus();out.textContent=item[0]+' template inserted. Save your note to keep it.';});card.append(h,p,b);grid.append(card)});
const anchor=document.getElementById('notes-2-workspace')||out.parentElement;
anchor.insertAdjacentElement('afterend',panel);
})();