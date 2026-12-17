// ISSUE #1 TESTS · per-cohort reconciliation. Reads the public aggregate RPC once, then modifies IN-MEMORY copies only.
// Never writes to Supabase. Run from fashion-returns/: node tests/issue1-per-cohort.local.mjs
import {validate, analyze, MONTHS, foundationFingerprint, FOUNDATION_V11_FINGERPRINT} from '../model.js';
const live = await (await fetch('https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/fashion_dashboard_v1',
  {method: 'POST', headers: {apikey: 'sb_publishable_FDezMvcf32vE4d5qP3-cow_rQkbv-c3', 'Content-Type': 'application/json'}, body: '{}'})).json();
const copy = () => structuredClone(live);
const all = {start: MONTHS[0], end: MONTHS.at(-1), category: '', product: '', size: ''};
const rate = (d, f = {}) => { const t = analyze(d, {...all, ...f}).totals; return `${t.returned}/${t.sold} = ${t.rate.toFixed(2)}%`; };
let pass = 0, n = 0;
const check = (label, fn) => { n++; try { console.log('PASS', label, '→', fn()); pass++; } catch (e) { console.log('FAIL', label, '→', e.message); process.exitCode = 1; } };
const rejects = (d) => { try { validate(d); } catch (e) { return `rejected: "${e.message}"`; } throw Error('accepted invalid data'); };
const key = r => [r.month, r.product_id, r.size].join('|');
const pe = live.practice_edits, edited = pe.by_cohort[0];
const editedCohort = d => d.cohorts.find(r => key(r) === key(edited));
const other = d => d.cohorts.find(r => r.product_id !== 'P012' && Number(r.sold) > Number(r.returned) + 1);
console.log('Live practice_edits:', JSON.stringify(pe));

check('1. Live response (1 audited edit in its own cohort) is accepted; values unchanged', () => {
  validate(copy());
  const v = [rate(live), rate(live, {product: 'P012', size: 'XS'}), rate(live, {product: 'P012', size: 'XL'})];
  if (!(v[0].endsWith('22.88%') && v[1].endsWith('32.56%') && v[2].endsWith('46.67%'))) throw Error(v.join(' · '));
  return `overall ${v[0]} · Cropped Trousers XS ${v[1]} · XL ${v[2]}`;
});
check('2. Issue #1 reproducer: -1 Cropped Trousers XL, +1 another cohort, no audit → rejected', () => {
  const d = copy(); const a = d.cohorts.find(r => r.product_id === 'P012' && r.size === 'XL' && Number(r.sold) > Number(r.returned)); const b = other(d);
  a.sold = Number(a.sold) - 1; b.sold = Number(b.sold) + 1; return rejects(d);
});
check('3. Audited delta moved to the wrong cohort (same total) → rejected', () => {
  const d = copy(); const a = editedCohort(d), b = other(d); a.sold = Number(a.sold) + 1; b.sold = Number(b.sold) - 1; return rejects(d);
});
check('4. Database reports unexplained_lines = 1 (direct UPDATE) → rejected', () => { const d = copy(); d.practice_edits.unexplained_lines = 1; return rejects(d); });
check('5. unexplained_lines missing (older RPC) → rejected', () => { const d = copy(); delete d.practice_edits.unexplained_lines; return rejects(d); });
check('6. by_cohort missing → rejected', () => { const d = copy(); delete d.practice_edits.by_cohort; return rejects(d); });
check('7. by_cohort with an unknown cohort key → rejected', () => { const d = copy(); d.practice_edits.by_cohort = [{...edited, month: '2024-01'}]; return rejects(d); });
check('8. by_cohort with a non-integer delta → rejected', () => { const d = copy(); d.practice_edits.by_cohort = [{...edited, delta: -0.5}]; return rejects(d); });
check('9. by_cohort sum ≠ eligible_units_delta → rejected', () => { const d = copy(); d.practice_edits.by_cohort = [{...edited, delta: -2}]; return rejects(d); });
check('10. Duplicate by_cohort key → rejected', () => { const d = copy(); d.practice_edits.by_cohort = [edited, edited]; return rejects(d); });
check('11. Offsetting change inside the reasons (returns moved between cohorts) → rejected', () => {
  const d = copy(); const r1 = d.reasons.find(r => Number(r.returned) > 1); const r2 = d.reasons.find(r => key(r) !== key(r1) && r.reason_group === r1.reason_group);
  r1.returned = Number(r1.returned) - 1; r2.returned = Number(r2.returned) + 1;
  const c1 = d.cohorts.find(r => key(r) === key(r1)), c2 = d.cohorts.find(r => key(r) === key(r2));
  c1.returned = Number(c1.returned) - 1; c2.returned = Number(c2.returned) + 1;
  if (r1.reason_group === 'Fit') { c1.fit = Number(c1.fit) - 1; c2.fit = Number(c2.fit) + 1; }
  return rejects(d);
});
check('12. A legitimate new audited edit (simulated: +1 sold in another cohort, reported in by_cohort) → accepted', () => {
  const d = copy(); const b = other(d); b.sold = Number(b.sold) + 1;
  d.practice_edits = {...d.practice_edits, edit_count: 2, edited_lines: 2, eligible_units_delta: Number(pe.eligible_units_delta) + 1,
    by_cohort: [...pe.by_cohort, {month: b.month, product_id: b.product_id, size: b.size, delta: 1}]};
  validate(d); return `accepted · overall ${rate(d)}`;
});
check('13. Fingerprint of (live − audited deltas) equals the frozen v1.1 constant', () => {
  const fp = foundationFingerprint(live, new Map(pe.by_cohort.map(x => [key(x), x.delta])));
  if (fp !== FOUNDATION_V11_FINGERPRINT) throw Error(fp); return fp;
});
console.log(`\n${pass}/${n} passed`);
