// Issue #6 — local mock tests for server-lib/ai-quota.mjs and its wiring. No network, no Groq, no Supabase.
import {createQuota} from '../../server-lib/ai-quota.mjs';
import {createAiService} from '../../server-lib/fashion-ai.mjs';
const out = []; const ok = (name, cond, extra = '') => out.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
const FAKE = 'sb_secret_' + 'x'.repeat(30);

// Q1 no secret key -> in-memory limit (10 per minute per IP)
{ const q = createQuota({env: {}}); let last; for (let i = 0; i < 11; i++) last = await q.take('1.2.3.4');
  ok('Q1 no DB key: 11th call in a minute is 429', !q.shared && last?.status === 429, last?.body.message); }
// Q2 shared: sends HMAC client id, never the raw IP, and the configured limits
{ let sent; const q = createQuota({env: {SUPABASE_SECRET_KEY: FAKE, AI_DAILY_LIMIT: '150'}, fetchImpl: async (url, o) => { sent = {url, o}; return {ok: true, json: async () => ({allowed: true})}; }});
  const r = await q.take('203.0.113.5'); const b = JSON.parse(sent.o.body);
  ok('Q2 shared: allowed -> null', r === null);
  ok('Q2 raw IP not sent', !sent.o.body.includes('203.0.113.5') && /^[0-9a-f]{32}$/.test(b.p_client), `p_client=${b.p_client.slice(0, 8)}…`);
  ok('Q2 limits sent 10/60/150', b.p_per_minute === 10 && b.p_per_day_client === 60 && b.p_per_day_global === 150);
  ok('Q2 calls ai_rate_take_v2 (v1 limits + daily token budget, issue #11)', sent.url.endsWith('/rpc/ai_rate_take_v2')); }
// Q3 each blocked scope -> 429 with its own message
for (const scope of ['minute', 'client_day', 'global_day']) {
  const q = createQuota({env: {SUPABASE_SECRET_KEY: FAKE}, fetchImpl: async () => ({ok: true, json: async () => ({allowed: false, scope})})});
  const r = await q.take('ip'); ok(`Q3 DB says ${scope} -> 429`, r?.status === 429 && r.body.scope === scope, r?.body.message); }
// Q4 DB down -> falls back to the in-memory limit (not open forever)
{ const q = createQuota({env: {SUPABASE_SECRET_KEY: FAKE}, fetchImpl: async () => { throw new Error('down'); }}); let first, last;
  for (let i = 0; i < 11; i++) { const r = await q.take('ip'); if (i === 0) first = r; last = r; }
  ok('Q4 DB unreachable: first allowed, 11th 429', first === null && last?.status === 429); }

// W1-W3 chat wiring: invalid requests do not use quota; a blocked caller never reaches Groq
{ let takes = 0, groq = 0; const quota = {take: async () => (++takes > 1 ? {status: 429, body: {state: 'rate_limited', scope: 'global_day', message: 'limit'}} : null)};
  const fetchImpl = async url => { if (String(url).includes('groq')) groq++; throw Object.assign(new Error('x'), {stage: 'data'}); };
  const s = createAiService({env: {GROQ_API_KEY: 'test'}, fetchImpl, quota, loadModel: async () => { throw Object.assign(new Error('x'), {stage: 'data'}); }});
  const bad = await s.chat({operation: 'chat', messages: [{role: 'user', content: ''}]}, 'ip');
  ok('W1 invalid question -> 400, quota untouched', bad.status === 400 && takes === 0);
  const first = await s.chat({operation: 'chat', messages: [{role: 'user', content: 'Return rate in May 2026?'}]}, 'ip');
  ok('W2 valid question uses 1 quota slot', takes === 1 && first.status !== 429);
  const second = await s.chat({operation: 'chat', messages: [{role: 'user', content: 'And June?'}]}, 'ip');
  ok('W3 over the limit -> 429, Groq not called', second.status === 429 && groq === 0, second.body.message); }

console.log(out.join('\n')); console.log(`\n${out.filter(x => x.startsWith('PASS')).length}/${out.length} passed`);
