// REPRODUCER for GitHub issue #1 (Week 3 Exercise 4, optional Checkpoint 5). Reads the public aggregate RPC once,
// edits an IN-MEMORY copy only (never writes to Supabase). Run from fashion-returns/: node tests/offsetting-change.local.mjs
// Before the fix (2026-11-30 → 2026-12-02): "ACCEPTED (gap reproduced)". Since the issue #1 fix (2026-12-16): "rejected".
import {validate, analyze, MONTHS} from '../model.js';
const live = await (await fetch('https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/fashion_dashboard_v1',
  {method: 'POST', headers: {apikey: 'sb_publishable_FDezMvcf32vE4d5qP3-cow_rQkbv-c3', 'Content-Type': 'application/json'}, body: '{}'})).json();
validate(structuredClone(live)); console.log('1. Live response: accepted · practice_edits', JSON.stringify(live.practice_edits));
const all = {start: MONTHS[0], end: MONTHS.at(-1), category: '', product: '', size: ''};
const rate = (d, f) => { const t = analyze(d, {...all, ...f}).totals; return `${t.returned}/${t.sold} = ${t.rate.toFixed(2)}%`; };
const c = structuredClone(live);
const a = c.cohorts.find(r => r.product_id === 'P012' && r.size === 'XL' && Number(r.sold) > Number(r.returned));
const b = c.cohorts.find(r => r.product_id !== 'P012' && Number(r.sold) > Number(r.returned) + 1);
a.sold = Number(a.sold) - 1; b.sold = Number(b.sold) + 1; // offsetting change, no audit entry
let result; try { validate(c); result = 'ACCEPTED (gap reproduced)'; } catch (e) { result = `rejected: ${e.message}`; }
console.log(`2. Unaudited -1 on ${a.month} ${a.product_id} ${a.size}, +1 on ${b.month} ${b.product_id} ${b.size}: ${result}`);
console.log(`3. Overall: ${rate(live, {})} -> ${rate(c, {})}`);
console.log(`4. Cropped Trousers XL: ${rate(live, {product: 'P012', size: 'XL'})} -> ${rate(c, {product: 'P012', size: 'XL'})}`);
