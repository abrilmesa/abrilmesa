// End-to-end product test over CDP (headless Chrome). Usage: node e2e.mjs <baseUrl> <outDir>
import {spawn} from 'node:child_process';
import {writeFileSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const [base, outDir] = process.argv.slice(2);
const port = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'e2e-'))}`, 'about:blank'], {stdio: 'ignore'});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets; for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch {} await sleep(200); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); const handlers = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) handlers.forEach(h => h(m)); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({id: i, method, params})); });
const log = []; let pass = 0, fail = 0;
const check = (name, ok, detail) => { log.push(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail}`); ok ? pass++ : fail++; };
const size = async (w, h) => send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 2, mobile: w < 600});
const ev = async js => { const r = await send('Runtime.evaluate', {expression: `(async()=>{const w=async(f,n=80)=>{for(let i=0;i<n&&!f();i++)await new Promise(r=>setTimeout(r,250));return !!f();};const $$=s=>document.querySelector(s);${js}})()`, awaitPromise: true, returnByValue: true}); if (r.result?.exceptionDetails) return {error: r.result.exceptionDetails.exception?.description || 'error'}; return r.result?.result?.value; };
const go = async (hash) => { await send('Page.navigate', {url: `${base}/${hash}`}); await sleep(300); await send('Page.reload', {ignoreCache: true}); await sleep(2200); await ev(`await w(()=>$$('.kpi')||$$('.rec-strip')||$$('.card'));`); };
const shot = async name => { const s = await send('Page.captureScreenshot', {format: 'png'}); writeFileSync(join(outDir, name), Buffer.from(s.result.data, 'base64')); };
const key = async (k, code, vk) => { await send('Input.dispatchKeyEvent', {type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, ...(k === 'Enter' ? {text: '\r'} : {})}); await send('Input.dispatchKeyEvent', {type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk}); };
await send('Page.enable'); await send('Runtime.enable'); await size(1440, 1000);

// 1. Route A: overview -> products -> cell -> records -> back -> overview -> reset
await go('#view=overview&start=2025-10&end=2026-09&category=Trousers');
let r = await ev(`const k0=$$('.kpi .kpi-value').innerText.replace(/\\W+$/,''); $$('[data-view=products]').click(); await w(()=>$$('[data-product-select=P012][data-size-select=XL]')); $$('[data-product-select=P012][data-size-select=XL]').click(); await w(()=>$$('[data-explore=products]')); $$('[data-explore=products]').click(); await w(()=>$$('.rec-table')); const strip=$$('.rec-strip').innerText; $$('[data-explore-back]').click(); await w(()=>$$('[data-product-select=P012][data-size-select=XL]')); const back=location.hash; $$('[data-return-overview]').click(); await w(()=>location.hash.includes('view=overview')); await new Promise(r=>setTimeout(r,500)); const k1=$$('.kpi .kpi-value').innerText.replace(/\\W+$/,''); return {k0,strip,back,k1,hash:location.hash};`);
check('Route A: overview → Products → XL cell → records', /40 sales lines.*21 \/ 45.*✓/.test(r.strip), r.strip);
check('Route A: Back keeps product/size selection', /product=P012/.test(r.back) && /size=XL/.test(r.back), r.back);
check('Route A: Back to overview restores starting KPI', r.k0 === r.k1 && !/product=/.test(r.hash), `${r.k0} → ${r.k1}`);
r = await ev(`[...document.querySelectorAll('button')].find(b=>/Reset all filters/.test(b.textContent)).click(); await new Promise(r=>setTimeout(r,700)); return {hash:location.hash,kpi:$$('.kpi .kpi-value').innerText.replace(/\\W+$/,'')};`);
check('Reset all filters → full cohort', !/category=/.test(r.hash) && /^22\.88/.test(r.kpi), `${r.kpi} ${r.hash}`);

// 2. Route B: reasons -> evidence -> records -> back (evidence kept)
await go('#view=reasons&start=2025-10&end=2026-09&category=Trousers&evidenceMonth=2026-04&evidenceGroup=Fit');
r = await ev(`await w(()=>$$('[data-explore=reasons]')); $$('[data-explore=reasons]').click(); await w(()=>$$('.rec-table')); const strip=$$('.rec-strip').innerText; $$('[data-explore-back]').click(); await w(()=>location.hash.includes('view=reasons')); await new Promise(r=>setTimeout(r,500)); return {strip,hash:location.hash,local:document.querySelector('.local-context')?.innerText||''};`);
check('Route B: Return reasons → April/Fit → return records', /26 return records.*26 ✓/.test(r.strip), r.strip);
check('Route B: Back restores the local evidence selection', /evidenceMonth=2026-04/.test(r.hash) && /evidenceGroup=Fit/.test(r.hash), r.local.replace(/\n/g, ' ').slice(0, 90));

// 3. Price view and its back link
await go('#view=price&start=2025-10&end=2026-09&category=Trousers');
r = await ev(`await w(()=>$$('.price-table')); const s=[...document.querySelectorAll('.chart-summary')].map(x=>x.innerText).join(' '); return s;`);
check('Price & discount reconciles to overview', /688 returned \/ 2,434 sold.*✓/.test(r), r.slice(0, 120));

// 4. Empty states
await go('#view=records&start=2025-10&end=2025-10&category=Dresses&product=P002&size=XS&from=products');
r = await ev(`await w(()=>$$('.empty')||$$('.rec-strip')); return (document.querySelector('.empty')?.innerText||document.querySelector('.rec-strip')?.innerText||'').replace(/\\n/g,' ');`);
check('Empty: record scope with no sales', /No records in this scope/.test(r), r.slice(0, 100));
await shot('3-empty-records.png');
await go('#view=overview&start=2025-10&end=2025-10&category=Dresses&product=P002&size=XS');
r = await ev(`return (document.querySelector('.empty')?.innerText||'none').replace(/\\n/g,' ');`);
check('Empty: overview with no sales shows guidance, not 0%', /No sales match/.test(r), r.slice(0, 90));

// 5. Error -> retry on the record request (simulated with CDP request interception, first call fails)
await go('#view=records&start=2025-10&end=2026-09&category=Trousers&product=P012&size=XL&from=products');
await send('Fetch.enable', {patterns: [{urlPattern: '*fashion_explore_lines_v1*', requestStage: 'Request'}]});
let failed = 0;
handlers.push(async m => { if (m.method === 'Fetch.requestPaused') {  if (failed === 0 && m.params.request.method === 'POST') { failed++; await send('Fetch.failRequest', {requestId: m.params.requestId, errorReason: 'InternetDisconnected'}); } else await send('Fetch.continueRequest', {requestId: m.params.requestId}); } });
await send('Page.reload', {ignoreCache: true}); await sleep(2500);
r = await ev(`await w(()=>$$('[data-rec-retry]')); return document.querySelector('#content .card [role=status]')?.innerText||'';`);
check('Error: failed record request shows message + Try again', /Could not read the records/.test(r), r.slice(0, 100));
await ev(`document.querySelector('.breadcrumb').scrollIntoView();`); await shot('4-error-state.png');
r = await ev(`$$('[data-rec-retry]').click(); await w(()=>$$('.rec-table')); return $$('.rec-strip').innerText;`);
check('Retry: second request succeeds, table and reconciliation return', /40 sales lines.*✓/.test(r), r);
await shot('5-after-retry.png');
await send('Fetch.disable');

// 6. Keyboard: Tab to a record ID, Enter opens panel, focus visible
r = await ev(`$$('#rec-q').focus(); return document.activeElement.id;`);
// Tab until a record ID is focused (max 12). Was a fixed 6×Tab; the records toolbar later gained 'Copy share link' and a focusable table region.
let tabs = 0; for (; tabs < 12; tabs++) { await key('Tab', 'Tab', 9); if ((await ev(`return document.activeElement.className;`)) === 'rec-id') { tabs++; break; } }
r = await ev(`let tries=0; while(!document.activeElement.matches('[data-rec-open]')&&tries<15){document.activeElement.blur?.(); tries++; break;} return {tag:document.activeElement.tagName, cls:document.activeElement.className, text:document.activeElement.textContent.slice(0,20), outline:getComputedStyle(document.activeElement).outlineStyle+' '+getComputedStyle(document.activeElement).outlineWidth};`);
const focusedId = r.cls === 'rec-id';
if (!focusedId) { await ev(`document.querySelector('[data-rec-open]').focus();`); }
await key('Enter', 'Enter', 13); await sleep(2000);
const k = await ev(`return {panel:$$('#rec-panel').innerText.slice(0,40), focus:document.activeElement.id||document.activeElement.className, outline:(()=>{const b=document.querySelector('[data-rec-open]');b.focus();const s=getComputedStyle(b);return s.outlineStyle+' '+s.outlineWidth+' '+s.outlineColor;})()};`);
check('Keyboard: Tab reaches a record ID button', focusedId, `after ${tabs}×Tab from search: ${r.tag}.${r.cls} "${r.text}"`);
check('Keyboard: Enter opens the record panel', /^S\d{6}/.test(k.panel), k.panel.replace(/\n/g, ' '));
check('Keyboard: visible focus on record ID', !/none/.test(k.outline), k.outline);

// 7. Narrow screen 390px: no page-level horizontal overflow on every level
await size(390, 844);
for (const [name, hash] of [['overview', '#view=overview&start=2025-10&end=2026-09&category=Trousers'], ['products', '#view=products&start=2025-10&end=2026-09&category=Trousers&product=P012&size=XL'], ['reasons', '#view=reasons&start=2025-10&end=2026-09&category=Trousers'], ['price', '#view=price&start=2025-10&end=2026-09'], ['records', '#view=records&start=2025-10&end=2026-09&category=Trousers&product=P012&size=XL&from=products&id=S000330']]) {
  await go(hash); await sleep(name === 'price' || name === 'records' ? 1500 : 300);
  r = await ev(`await w(()=>!/Reading|Loading/.test(document.getElementById('content').innerText.slice(0,400))); const de=document.documentElement; const wide=[...document.querySelectorAll('#content *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.table-scroll,.heatmap-scroll,.mix-scroll')).slice(0,3).map(e=>e.tagName+'.'+(e.className||'').toString().slice(0,25)); return {sw:de.scrollWidth,w:innerWidth,wide};`);
  check(`Narrow 390px: ${name} has no page-level horizontal scroll`, r.sw <= r.w + 1 && !r.wide.length, `scrollWidth ${r.sw} vs ${r.w}${r.wide.length ? ' · overflowing: ' + r.wide.join(', ') : ''}`);
  if (name === 'records') { await ev(`document.querySelector('.rec-strip').scrollIntoView();`); await shot('2-narrow-records.png'); }
}
await size(1440, 1000);
writeFileSync(join(outDir, 'test-log.txt'), log.join('\n') + `\n\n${pass} passed, ${fail} failed`);
console.log(log.join('\n')); console.log(`${pass} passed, ${fail} failed`);
ws.close(); chrome.kill();
