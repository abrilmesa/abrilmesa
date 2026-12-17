// Session 6 · #10: moved out of index.html so the page works under a strict Content-Security-Policy (script-src 'self').
// Part 1 · Test connection (app → n8n → app)
window.lab={phrase:'',headers(){return{'Content-Type':'application/json',Authorization:'Bearer '+this.phrase};}};
const f=document.getElementById('f'),go=document.getElementById('go'),out=document.getElementById('out'),log=document.getElementById('log');const rows=[];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function addRow(r){rows.unshift(r);log.innerHTML=rows.map(x=>`<tr><td>${esc(x.time)}</td><td>${esc(x.project)}</td><td>${x.ok?'✓ '+esc(x.message):'✕ '+esc(x.message)}</td><td class="id">${esc(x.request_id||'—')}</td></tr>`).join('');}
f.addEventListener('submit',async e=>{e.preventDefault();const project=f.project.value.trim();if(!project)return;go.disabled=true;go.textContent='Calling n8n…';out.className='';out.innerHTML='<span class="muted">Waiting for n8n…</span>';
const time=new Date().toLocaleTimeString('en-US',{hour12:false});
try{const r=await fetch('/api/fashion-n8n',{method:'POST',headers:lab.headers(),body:JSON.stringify({project})});const d=await r.json().catch(()=>({ok:false,message:'Unexpected response from the server.'}));
if(d.ok){out.className='ok';out.innerHTML=`<p class="msg">${esc(d.message)}</p><div class="muted">Project sent: <b>${esc(d.project)}</b> · request_id <code>${esc(d.request_id)}</code> · returned by n8n: ${d.echoed_request_id===d.request_id?'✓ same ID':'not echoed'} · ${d.ms} ms</div>`;}
else{out.className='err';out.innerHTML=`<p class="msg">Connection failed</p><div>${esc(d.message)}</div>${d.request_id?`<div class="muted">request_id <code>${esc(d.request_id)}</code></div>`:''}`;}
addRow({time,project,ok:!!d.ok,message:d.message,request_id:d.request_id});}
catch{out.className='err';out.innerHTML='<p class="msg">Connection failed</p><div>The app server could not be reached.</div>';addRow({time,project,ok:false,message:'Server unreachable'});}
finally{go.disabled=false;go.textContent='Test connection';}});

// Part 2 · Check a return record, saved results, and (AG6) human review of needs_info drafts
(async()=>{const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const $=id=>document.getElementById(id);
const recs=await fetch('/agents/records.json').then(r=>r.json());const rec=$('rec'),sel=$('sel'),cf=$('cf'),cgo=$('cgo'),chk=$('chk'),body=$('chkbody'),clog=$('clog');
rec.innerHTML=recs.map(r=>`<option value="${esc(r.return_id)}">${esc(r.return_id)} · ${esc(r.product_name)} · size ${esc(r.size)} · reason ${esc(r.reason_label)}</option>`).join('');
const show=()=>{const r=recs.find(x=>x.return_id===rec.value);sel.innerHTML=[['return_id',r.return_id],['sale_line_id',r.sale_line_id],['product',r.product_name+' · size '+r.size],['return_date',r.return_date],['returned_units',r.returned_units],['refund_usd',r.refund_usd],['reason_code',r.reason_code+' ('+r.reason_label+')']].map(([k,v])=>`<dt>${k}</dt><dd${k==='reason_code'&&r.reason_code==='UNK'?' class="miss"':''}>${esc(v)}</dd>`).join('');};
rec.onchange=show;
const when=t=>new Date(t).toISOString().replace('T',' ').slice(0,19);
async function list(){try{if(!lab.phrase){clog.innerHTML='<tr><td colspan="6" class="muted">Enter the lab access phrase above to read saved results.</td></tr>';return;}const d=await fetch('/api/fashion-results',{headers:lab.headers()}).then(r=>r.json());if(!d.ok){clog.innerHTML=`<tr><td colspan="6" class="muted">${esc(d.message||'Could not read saved results.')}</td></tr>`;return;}clog.innerHTML=d.rows.length?d.rows.map(x=>`<tr><td>${esc(when(x.created_at))}</td><td>${esc(x.source_record_id)}</td><td><span class="st ${esc(x.status)}">${esc(x.status)}</span>${x.review_status&&x.review_status!=='not_needed'?`<br><span class="rv ${esc(x.review_status)}">review: ${esc(x.review_status)}</span>`:''}</td><td>${esc(x.rule_id)}</td><td>${esc(x.question||'—')}</td><td><a class="rid" href="?result=${esc(x.id)}" data-open="${esc(x.id)}">${esc(x.id)}</a></td></tr>`).join(''):'<tr><td colspan="6" class="muted">No saved results yet.</td></tr>';}catch{clog.innerHTML='<tr><td colspan="6" class="muted">Could not read saved results.</td></tr>';}}
async function openResult(id,{push=true,via=''}={}){chk.className='box';body.innerHTML='<span class="muted">Reading the saved row from Supabase…</span>';
try{const r=await fetch('/api/fashion-results?id='+encodeURIComponent(id),{headers:lab.headers()});const d=await r.json();if(!d.ok){chk.className='box err';body.innerHTML=`<p class="res" style="margin:0 0 6px">Result not found</p><div>${esc(d.message)}</div>`;return;}
const x=d.row;chk.className='box '+(x.status==='ready'?'ok':'warn');
body.innerHTML=`<p style="margin:0 0 8px"><span class="st ${esc(x.status)}" style="font-size:15px">${esc(x.status)}</span> <span class="rule" style="margin-left:6px">${esc(x.rule_id)}</span> <span class="muted">${x.record_kind==='final'?'final record':'draft'}</span></p>
<p style="margin:0 0 8px"><b>Reason:</b> ${esc(x.reason)}</p>${x.question?`<p style="margin:0 0 8px"><b>Follow-up question:</b> ${esc(x.question)}</p>`:''}
<div class="muted">Record <b>${esc(x.source_record_id)}</b> · guide ${esc(x.guide_version||'—')} · saved ${esc(when(x.created_at))} UTC<br>Row ID <code>${esc(x.id)}</code>${via}</div>${reviewBlock(x)}`;
wireReview(x);
if(rec.value!==x.source_record_id&&recs.some(q=>q.return_id===x.source_record_id)){rec.value=x.source_record_id;show();}
if(push)history.pushState(null,'','?result='+x.id);}catch{chk.className='box err';body.innerHTML='<p class="res">Could not read the saved result.</p>';}}
// AG6 · a needs_info draft carries a follow-up question. A person must approve or reject it before it may be used;
// nothing is sent automatically. The decision, the typed name and the server-verified identity are stored on the row.
function reviewBlock(x){if(x.record_kind!=='draft')return '<p class="muted" style="margin:8px 0 0">Final record: no human review needed.</p>';
if(x.review_status!=='pending')return `<div class="review done"><b>Review: ${esc(x.review_status)}</b> by ${esc(x.reviewed_by)} · ${esc(when(x.reviewed_at))} UTC</div>`;
return `<form class="review" id="rvf"><b>Review needed before this question is used.</b> Nothing is sent automatically.<label for="rvname">Your name</label><input id="rvname" maxlength="60" minlength="2" required autocomplete="name"><button type="submit" data-d="approved">Approve question</button><button type="submit" data-d="rejected" class="rej">Reject</button><div id="rvmsg" class="muted" role="status" aria-live="polite"></div></form>`;}
function wireReview(x){const fm=$('rvf');if(!fm)return;fm.addEventListener('submit',async e=>{e.preventDefault();const decision=(e.submitter&&e.submitter.dataset.d)||'approved';const msg=$('rvmsg');
fm.querySelectorAll('button').forEach(b=>b.disabled=true);msg.textContent='Saving the review…';
try{const r=await fetch('/api/fashion-results',{method:'POST',headers:lab.headers(),body:JSON.stringify({operation:'review',id:x.id,decision,reviewer:$('rvname').value})});const d=await r.json().catch(()=>({ok:false,message:'Unexpected response.'}));
if(d.ok){await openResult(x.id,{push:false,via:` · review saved: <b>${esc(d.review_status)}</b>`});await list();}else{msg.textContent=d.message||'Review not saved.';fm.querySelectorAll('button').forEach(b=>b.disabled=false);}}
catch{msg.textContent='Could not reach the server. Nothing was changed.';fm.querySelectorAll('button').forEach(b=>b.disabled=false);}});}
clog.addEventListener('click',e=>{const a=e.target.closest('[data-open]');if(!a)return;e.preventDefault();openResult(a.dataset.open);});
$('refresh').onclick=list;window.addEventListener('popstate',()=>{const id=new URLSearchParams(location.search).get('result');if(id)openResult(id,{push:false});});
cf.addEventListener('submit',async e=>{e.preventDefault();cgo.disabled=true;cgo.textContent='Agent deciding…';chk.className='box';body.innerHTML='<span class="muted">n8n agent reading the guide, routing and saving…</span>';
const retry=window.lastTimeout&&window.lastTimeout.return_id===rec.value?window.lastTimeout.request_id:null;
try{const r=await fetch('/api/fashion-check',{method:'POST',headers:lab.headers(),body:JSON.stringify(retry?{return_id:rec.value,request_id:retry}:{return_id:rec.value})});const d=await r.json().catch(()=>({ok:false,message:'Unexpected response from the server.'}));
window.lastTimeout=!d.ok&&r.status===504?{return_id:rec.value,request_id:d.request_id}:null;
if(d.ok){await openResult(d.saved_id,{via:` · n8n branch <b>${esc(d.branch||'?')}</b> · request_id <code>${esc(d.request_id)}</code> ${d.echoed_request_id===d.request_id?'✓':''}${d.duplicate?' · <b>already saved</b> (same request_id, no new row)':''} · ${d.ms} ms`});await list();}
else{chk.className='box err';body.innerHTML=`<p class="res" style="margin:0 0 6px">Nothing saved</p><div>${esc(d.message)}</div>${window.lastTimeout?'<div>n8n may still finish. Press <b>Check &amp; save</b> again: it reuses the same request_id, so no second row is created.</div>':''}`;}}
catch{chk.className='box err';body.innerHTML='<p class="res">Nothing saved</p><div>The app server could not be reached.</div>';}
finally{cgo.disabled=false;cgo.textContent='Check & save';}});
const start=new URLSearchParams(location.search).get('result');show();list();
$('kf').addEventListener('submit',async e=>{e.preventDefault();const p=$('phrase').value;$('phrase').value='';lab.phrase=p;
const r=await fetch('/api/fashion-results?id=00000000-0000-0000-0000-000000000000',{headers:lab.headers()}).catch(()=>null);
if(!r||r.status===401||r.status===503){lab.phrase='';$('kst').textContent=r&&r.status===401?'Wrong phrase. Still locked.':'Could not check the phrase. Still locked.';list();return;}
$('kst').textContent='Unlocked for this page. Reloading the page locks it again.';await list();if(start)openResult(start,{push:false,via:' · reopened from the URL after reload'});});})();
