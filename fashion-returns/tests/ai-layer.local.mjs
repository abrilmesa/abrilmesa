// LABELED LOCAL TEST (Week 4 "Explain with AI"): reads the PUBLIC dashboard RPC for real, MOCKS Groq (fake key, no AI call).
// Run from fashion-returns/: node tests/ai-layer.local.mjs
import {createAiService, checkNumbers, CHANGE_INSTRUCTION} from '../server-lib/fashion-ai.mjs';
const env = {GROQ_API_KEY: 'gsk_test_fake'};
const all = {start: '2025-10', end: '2026-09', category: '', product: '', size: ''};
const mock = reply => {
  const calls = [];
  const fetchImpl = async (url, opt = {}) => {
    if (url.includes('supabase.co')) return fetch(url, opt); // real public aggregate
    calls.push(JSON.parse(opt.body));
    if (reply === 'HTTP500') return {ok: false, status: 500, json: async () => ({})};
    return {ok: true, status: 200, json: async () => ({model: 'openai/gpt-oss-20b', choices: [{message: {content: reply}}]})};
  };
  return {svc: createAiService({env, fetchImpl}), calls};
};
let fails = 0; const t = (label, ok, detail) => { console.log(ok ? 'PASS' : 'FAIL', label, '→', detail); if (!ok) fails++; };

{ const m = mock('The unit return rate fell from 20.89% in August 2026 to 20.66% in September 2026 (-0.23 percentage points). Hypothesis: fewer fit problems. Check the fit-related returns for September 2026.');
  const r = await m.svc.explain({operation: 'explain', task: 'change', filters: all}, 'ip1');
  t('1. All products: server recomputes figures', r.status === 200 && r.body.facts.some(f => f.value.includes('20.66%')), r.body.facts.slice(2, 5).map(f => f.value).join(' | '));
  t('   Groq gets the exact teacher instruction + model openai/gpt-oss-20b', m.calls[0].messages[0].content === CHANGE_INSTRUCTION && m.calls[0].model === 'openai/gpt-oss-20b', m.calls[0].model);
  t('   Number check passes for a faithful answer', r.body.check.allMatch, `${r.body.check.numbersUsed} numbers`); }
{ const m = mock('ok'); const r = await m.svc.explain({operation: 'explain', task: 'change', filters: {...all, category: 'Trousers'}}, 'ip2');
  t('2. Different filter (category Trousers) → different figures', r.status === 200 && r.body.facts[1].value.includes('Trousers'), r.body.facts.slice(2, 5).map(f => f.value).join(' | ')); }
{ const r = await mock('Returns rose to about 25%.').svc.explain({operation: 'explain', task: 'change', filters: all}, 'ip3');
  t('3. Invented number → flagged', !r.body.check.allMatch, `unknown=[${r.body.check.unknown}]`); }
{ const r = await mock('HTTP500').svc.explain({operation: 'explain', task: 'change', filters: all}, 'ip4');
  t('4. Groq error → provider_failed', r.status === 502 && r.body.state === 'provider_failed', `${r.status}`); }
{ const m = mock('x'); const r = await m.svc.explain({operation: 'explain', task: 'change', filters: {...all, product: "P012'; drop"}}, 'ip5');
  t('5. Unknown filter value → 400, no AI call', r.status === 400 && m.calls.length === 0, `${r.status}`); }
{ const r = await mock('x').svc.explain({operation: 'explain', task: 'change', filters: {...all, start: '2025-10', end: '2025-10'}}, 'ip6');
  t('6. First month (no previous month) → 422, no AI call', r.status === 422, `${r.status} ${r.body.state}`); }
{ const r = await createAiService({env: {}}).explain({operation: 'explain', task: 'change', filters: all});
  t('7. No GROQ_API_KEY → not_configured', r.status === 503, `${r.status}`); }
{ const m = mock('ok'); let last; for (let i = 0; i < 11; i++) last = await m.svc.explain({operation: 'explain', task: 'change', filters: all}, 'same-ip');
  t('8. 11th request in a minute from one IP → 429', last.status === 429, `${last.status}`); }
t('9. checkNumbers: 1,660 = 1660; -0.23 = 0.23', checkNumbers('1660 fell 0.23', [{label: 'a', value: '1,660 · -0.23'}]).allMatch, 'ok');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED (Groq mocked: no real AI call)'); process.exitCode = fails ? 1 : 0;
