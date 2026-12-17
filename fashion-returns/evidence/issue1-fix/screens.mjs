// Issue #1 · production screenshots over CDP (headless Chrome). Read-only: the reproducer edits an in-memory copy only.
// Usage (from fashion-returns/): node evidence/issue1-fix/screens.mjs https://abrilmesa-fashion-returns.vercel.app evidence/issue1-fix
import {spawn} from 'node:child_process';
import {writeFileSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const [base, out] = process.argv.slice(2);
const port = 9800 + Math.floor(Math.random() * 100);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'i1-'))}`, 'about:blank'], {stdio: 'ignore'});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets; for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch {} await sleep(200); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({id: i, method, params})); });
const ev = async js => (await send('Runtime.evaluate', {expression: `(async()=>{${js}})()`, awaitPromise: true, returnByValue: true})).result?.result?.value;
const shot = async name => { const r = await send('Page.captureScreenshot', {format: 'png'}); writeFileSync(join(out, name), Buffer.from(r.result.data, 'base64')); };
await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', {width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false});
const ready = `for(let i=0;i<80&&!/Connected to Supabase/.test(document.getElementById('source-status')?.textContent||'');i++)await new Promise(r=>setTimeout(r,250));`;
const log = [];

// 1. Production loads (validate() accepted the live response) · Cropped Trousers XL unchanged at 46.67%
await send('Page.navigate', {url: `${base}/#view=products&start=2025-10&end=2026-09&category=&product=P012&size=XL`}); await sleep(1500);
await ev(ready + `await new Promise(r=>setTimeout(r,800));`);
log.push('1 ' + JSON.stringify(await ev(`return {status:document.getElementById('source-status').textContent, freshness:document.getElementById('freshness').textContent, context:document.getElementById('context').textContent};`)));
await shot('1-production-loads-xl-46.67.png');

// 2. Same production page: the issue #1 reproducer run in the page against the deployed model.js (in-memory copy, no write)
const res = await ev(`const m=await import('/model.js');
 const live=await (await fetch('https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/fashion_dashboard_v1',{method:'POST',headers:{apikey:'sb_publishable_FDezMvcf32vE4d5qP3-cow_rQkbv-c3','Content-Type':'application/json'},body:'{}'})).json();
 const t=d=>{try{m.validate(d);return 'ACCEPTED'}catch(e){return 'rejected: '+e.message}};
 const c=structuredClone(live);const a=c.cohorts.find(r=>r.product_id==='P012'&&r.size==='XL'&&+r.sold>+r.returned);const b=c.cohorts.find(r=>r.product_id!=='P012'&&+r.sold>+r.returned+1);a.sold=+a.sold-1;b.sold=+b.sold+1;
 const u=structuredClone(live);u.practice_edits.unexplained_lines=1;
 const r={live:t(structuredClone(live)), reproducer:a.month+' '+a.product_id+' '+a.size+' -1 / '+b.month+' '+b.product_id+' '+b.size+' +1 → '+t(c), unexplained:t(u), pe:JSON.stringify(live.practice_edits), fp:m.FOUNDATION_V11_FINGERPRINT};
 const box=document.createElement('div');box.setAttribute('style','position:fixed;left:24px;right:24px;bottom:24px;z-index:9999;background:#111;color:#fff;font:14px/1.5 ui-monospace,Menlo,monospace;padding:16px 20px;border-radius:8px;border:3px solid #9274aa;white-space:pre-wrap');
 box.textContent='TEST OVERLAY (issue #1) · deployed /model.js · in-memory copies of the live RPC response, nothing written\\n'+
  '1. Live response → '+r.live+'\\n2. Reproducer: '+r.reproducer+'\\n3. Live response with unexplained_lines = 1 → '+r.unexplained+'\\n'+
  'practice_edits: '+r.pe+'\\nFOUNDATION_V11_FINGERPRINT = '+r.fp+' · '+new Date().toISOString();
 document.body.appendChild(box); return r;`);
log.push('2 ' + JSON.stringify(res)); await sleep(300);
await shot('2-production-reproducer-rejected.png');
writeFileSync(join(out, 'production-check.txt'), `Production check ${new Date().toISOString()} · ${base}\n` + log.join('\n') + '\n');
console.log(log.join('\n')); ws.close(); chrome.kill();
