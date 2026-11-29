// LOCAL EDGE-CASE TEST (Week 3 Exercise 2, optional Checkpoint 6). Reads the public aggregate RPC once,
// then modifies an IN-MEMORY copy only. Never writes to Supabase. Run: node tests/edge-cases.local.mjs
import {validate, analyze, MONTHS} from '../model.js';
const pct = v => v === null ? 'N/A' : `${v.toFixed(2)}%`; // same display rule as app.js
const live = await (await fetch('https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/fashion_dashboard_v1',
  {method: 'POST', headers: {apikey: 'sb_publishable_FDezMvcf32vE4d5qP3-cow_rQkbv-c3', 'Content-Type': 'application/json'}, body: '{}'})).json();
const copy = () => structuredClone(live);
const all = {start: MONTHS[0], end: MONTHS.at(-1), category: '', product: '', size: ''};
const check = (label, fn) => { try { console.log('PASS', label, '→', fn()); } catch (e) { console.log('FAIL', label, '→', e.message); process.exitCode = 1; } };
const rejects = (d) => { try { validate(d); } catch (e) { return `rejected: "${e.message}"`; } throw Error('accepted invalid data'); };

check('1. Zero denominator: a period/selection with no sold units shows N/A, not 0% or Infinity', () => {
  const d = copy(); d.cohorts = d.cohorts.filter(r => !(r.product_id === 'P012' && r.size === 'XS' && r.month === '2025-12'));
  const t = analyze(d, {...all, start: '2025-12', end: '2025-12', product: 'P012', size: 'XS'}).totals;
  if (t.sold !== 0 || t.rate !== null) throw Error(`sold=${t.sold} rate=${t.rate}`);
  return `sold=${t.sold}, rate=${t.rate}, displayed "${pct(t.rate)}"`;
});
check('2. Returned > sold in a cohort (what units_sold below linked returns would cause) is rejected', () => {
  const d = copy(); const c = d.cohorts.find(r => r.product_id === 'P012' && r.size === 'XS' && r.month === '2025-12');
  c.sold = Number(c.returned) - 1; return rejects(d);
});
check('3. Negative sold units are rejected', () => { const d = copy(); d.cohorts[0].sold = -1; return rejects(d); });
check('4. Fractional units are rejected', () => { const d = copy(); d.cohorts[0].sold = Number(d.cohorts[0].sold) + 0.5; return rejects(d); });
check('5. Unaudited drift (sold changed with no practice edit logged) is rejected', () => {
  const d = copy(); d.cohorts[0].sold = Number(d.cohorts[0].sold) + 1; return rejects(d);
});
check('6. Audited delta without any logged edit is rejected', () => {
  const d = copy(); d.practice_edits = {...d.practice_edits, edit_count: 0}; return rejects(d);
});
check('7. Live data (1 audited edit, −1 sold) is accepted', () => { validate(copy()); const t = analyze(live, all).totals; return `${t.returned}/${t.sold} = ${pct(t.rate)}`; });
