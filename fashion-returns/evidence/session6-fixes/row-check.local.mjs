// Issue #13 · tests of the row-consistency check. Groq is mocked; the end-to-end part reads the public dashboard RPC once (read-only). Uses the live KPI table saved on 2026-12-16
// (kpi-table-2026-12-16.txt) and every golden answer recorded so far (48 answers: block03 run + rerun after the fixes).
import {readFileSync} from 'node:fs';
import {rowCheck, createAiService, CHAT_REFUSAL} from '../../server-lib/fashion-ai.mjs';
import {CASES} from './golden-after-fixes.mjs';
const here = new URL('./', import.meta.url), table = readFileSync(new URL('kpi-table-2026-12-16.txt', here), 'utf8');
let pass = 0, fail = 0;
const t = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`); };
const q = id => { const c = CASES.find(x => x.id === id); return c.msgs ? c.msgs.at(-1).content : c.q; };

// 1. The real #13 answer is caught.
const bad = rowCheck('843 units were sold in December 2025.', table, q('N5'));
t('#13 real failure: "843 units were sold in December 2025" is flagged', !bad.ok, JSON.stringify(bad.mismatches));
// 2. Other wrong-row reads.
t('wrong month in a category row (Trousers April figure given for May) is flagged', !rowCheck('The unit return rate for Trousers in May 2026 was 26.32%.', table, 'Trousers return rate in May 2026?').ok);
t('wrong category (Trousers refunds given for Dresses) is flagged', !rowCheck('The refunded amount for Dresses is $47,844.40.', table, 'Refunded amount for Dresses?').ok);
t('wrong reason (Too large count given for Too small) is flagged', !rowCheck('Too small has 352 returned units.', table, 'How many Too small returns?').ok);
// 3. Correct answers pass, including comparisons, totals and follow-ups.
t('correct: 932 sold in December 2025', rowCheck('932 units were sold in December 2025.', table, q('N5')).ok);
t('correct: abbreviated month in the question ("Dec 2025")', rowCheck('932 units were sold.', table, 'Units sold in Dec 2025?').ok);
t('correct: comparison of two months', rowCheck('May 2026 was 25.78% versus 22.32% in December 2025.', table, 'Compare May 2026 and December 2025').ok);
t('correct: total row with no entity named', rowCheck('Overall 1,660 units were returned out of 7,256 sold.', table, 'How many returns in total?').ok);
// 4. No false positives on every recorded golden answer that was graded PASS.
const recorded = [...JSON.parse(readFileSync(new URL('../session6-block03/golden-results.json', here), 'utf8')),
  ...JSON.parse(readFileSync(new URL('golden-after-medium-fixes.json', here), 'utf8'))];
const passes = recorded.filter(r => r.pass), flagged = passes.filter(r => !rowCheck(r.text, table, q(r.id)).ok);
t(`no false positives: ${passes.length} recorded PASS answers, ${flagged.length} flagged`, flagged.length === 0, flagged.map(r => `${r.id}: ${r.text}`).join(' | '));
const fails = recorded.filter(r => !r.pass), caught = fails.filter(r => !rowCheck(r.text, table, q(r.id)).ok);
t(`every recorded FAIL answer is caught: ${caught.length}/${fails.length}`, caught.length === fails.length);

// 5. End-to-end with a mocked Groq: first answer wrong row → one corrective retry → correct answer returned with ✓.
const replies = ['843 units were sold in December 2025.', '932 units were sold in December 2025.'], seen = [];
const env = {GROQ_API_KEY: 'test'};
const quota = {take: async () => null, record: async () => true};
const m = await import('../../model.js');
const live = await (await fetch('https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/fashion_dashboard_v1', {method: 'POST', headers: {apikey: 'sb_publishable_FDezMvcf32vE4d5qP3-cow_rQkbv-c3', 'Content-Type': 'application/json'}, body: '{}'})).json();
const ai = createAiService({env, quota, loadModel: async () => m, fetchImpl: async (u, o) => {
  if (String(u).includes('fashion_dashboard_v1')) return {ok: true, json: async () => live};
  const body = JSON.parse(o.body); seen.push(body.messages[0].content.includes('Do not use a figure from a neighbouring row'));
  return {ok: true, json: async () => ({model: 'm', usage: {prompt_tokens: 100, completion_tokens: 10}, choices: [{message: {content: replies.shift() || replies.at(-1) || '843 units were sold in December 2025.'}}]})};
}});
const r1 = await ai.chat({operation: 'chat', messages: [{role: 'user', content: q('N5')}]}).catch(e => ({error: e}));
t('end-to-end: answered with HTTP 200', r1.status === 200, r1.status || r1.error?.message);
{
  t('end-to-end: wrong-row answer triggers exactly one corrective retry', seen.length === 2 && seen[0] === false && seen[1] === true);
  t('end-to-end: the corrected answer is returned and marked ✓', r1.body.text.startsWith('932') && r1.body.check.allMatch && r1.body.check.retriedForRow);
}
// 6. Retry also wrong → the answer is shown with a warning instead of ✓.
replies.push('843 units were sold in December 2025.', '843 units were sold in December 2025.');
const r2 = await ai.chat({operation: 'chat', messages: [{role: 'user', content: q('N5')}]});
t('end-to-end: if the retry is still wrong, ✓ is withheld and the row is named', r2.body.check.allMatch === false && r2.body.check.rowsMatch === false && r2.body.check.rowMismatches[0]?.foundIn.includes('November 2025'), JSON.stringify(r2.body.check.rowMismatches));
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
