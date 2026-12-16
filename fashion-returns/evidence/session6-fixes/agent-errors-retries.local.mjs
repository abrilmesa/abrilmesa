// Issues #4 and #9 — offline checks of the n8n export and of api/fashion-check.js with a simulated n8n (no network).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const out = []; const ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  — ' + x : ''}`);

// Export structure
const wf = JSON.parse(readFileSync(new URL('../../n8n/record-decision.nodes.json', import.meta.url)));
const node = n => wf.nodes.find(x => x.name === n), names = new Set(wf.nodes.map(n => n.name));
const ag = node('AI Agent');
ok('E1 AI Agent maxIterations = 3 (#9)', ag.parameters.options.maxIterations === 3);
ok('E2 AI Agent retries once, then uses the error output (#4)', ag.retryOnFail === true && ag.maxTries === 2 && ag.onError === 'continueErrorOutput');
ok('E3 error output -> "Respond error (agent failed)" 502', wf.connections['AI Agent'].main[1]?.[0]?.node === 'Respond error (agent failed)' && node('Respond error (agent failed)').parameters.options.responseCode === 502);
ok('E4 Save nodes retry and continue into "Saved by database?"', ['Save final (Supabase RPC)', 'Save draft (Supabase RPC)'].every(n => node(n).retryOnFail && node(n).onError === 'continueRegularOutput' && wf.connections[n].main[0][0].node === 'Saved by database?'));
ok('E5 every path ends in a Respond node', ['Respond with saved ID', 'Respond error (nothing saved)', 'Respond error (agent failed)'].every(n => names.has(n)) && wf.connections['Saved by database?'].main.length === 2);
const dangling = Object.entries(wf.connections).flatMap(([k, v]) => [k, ...Object.values(v).flat(2).map(c => c.node)]).filter(n => !names.has(n));
ok('E6 no dangling connections', dangling.length === 0, dangling.join(','));
ok('E7 no service-role or secret key in the export', !/sb_secret|service_role|eyJ/.test(JSON.stringify(wf)));

// api/fashion-check.js with a simulated n8n
process.env.N8N_HELLO_SECRET = 'x'.repeat(40); process.env.N8N_CHECK_URL = 'https://n8n.invalid/webhook/fashion-check'; process.env.LAB_ACCESS_KEY = 'p'.repeat(40);
const handler = require('../../api/fashion-check.js');
const call = async (body, n8n) => { let sent; globalThis.fetch = async (u, o) => { sent = JSON.parse(o.body); return n8n(sent); };
  const res = { headers: {}, setHeader() {}, end(t) { this.body = JSON.parse(t); } };
  await handler({ method: 'POST', headers: { authorization: 'Bearer ' + 'p'.repeat(40), host: 'x' }, body }, res); return { status: res.statusCode, body: res.body, sent }; };
const resp = (status, j) => ({ status, ok: status < 300, text: async () => JSON.stringify(j) });
const RID = '0a1b2c3d-1111-4222-8333-444455556666', ROW = '9f8e7d6c-1111-4222-8333-444455556666';

const a = await call({ return_id: 'R000001' }, () => resp(502, { saved: false, stage: 'agent', error: 'The AI agent or Groq failed: Request failed with status code 429. Nothing was saved.' }));
ok('A1 Groq/agent failure -> app shows the reason (#4)', a.status === 502 && /Groq failed: Request failed with status code 429/.test(a.body.message), a.body.message);
const b = await call({ return_id: 'R000001' }, () => { const e = new Error('t'); e.name = 'TimeoutError'; throw e; });
ok('B1 timeout -> 504 and returns the request_id to retry with', b.status === 504 && /^[0-9a-f-]{36}$/.test(b.body.request_id));
const c = await call({ return_id: 'R000001', request_id: RID }, s => resp(200, { saved_id: ROW, status: 'ready', branch: 'ready → final record', request_id: s.request_id, duplicate: true }));
ok('C1 retry sends the SAME request_id to n8n (#9)', c.sent.request_id === RID);
ok('C2 database answer "duplicate" reaches the page', c.status === 200 && c.body.saved_id === ROW && c.body.duplicate === true);
const d = await call({ return_id: 'R000001', request_id: 'not-a-uuid' }, s => resp(200, { saved_id: ROW, request_id: s.request_id }));
ok('D1 invalid request_id ignored, new UUID used', d.sent.request_id !== 'not-a-uuid' && /^[0-9a-f-]{36}$/.test(d.sent.request_id));

console.log(out.join('\n')); console.log(`\n${out.filter(x => x.startsWith('PASS')).length}/${out.length} passed`);
