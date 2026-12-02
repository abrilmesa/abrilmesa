// LABELED LOCAL TEST (Week 4 "AI proposes, you approve"): real public RPC; Groq, Supabase log and the Trello action are MOCKED.
// Nothing real is created, sent or logged. Run from fashion-returns/: node tests/ai-suggest.local.mjs
import {createSuggestService} from '../server-lib/fashion-suggest.mjs';
const PHRASE = 'local-test-phrase-'.padEnd(40, 'x'), AUTH = `Bearer ${PHRASE}`;
const env = {GROQ_API_KEY: 'gsk_fake', LAB_ACCESS_KEY: PHRASE, SUPABASE_SECRET_KEY: 'sb_secret_fake', TRELLO_LIST_ID: 'a'.repeat(24)};
const logRows = [], trelloCalls = [], groqCalls = [];
const fetchImpl = async (url, opt = {}) => {
  if (url.includes('/rpc/fashion_dashboard_v1')) return fetch(url, opt);
  if (url.includes('groq.com')) { groqCalls.push(JSON.parse(opt.body)); return {ok: true, status: 200, json: async () => ({choices: [{message: {content: JSON.stringify({action: 'task', reason: 'Business follow-up for the team.', title: 'Investigate Trousers returns in May 2026', draft: 'Trousers rose to 36.87% (66 returned / 179 sold) vs 25.39% before. Hypothesis: fit. Check the Too small returns.'})}}]})}; }
  if (url.includes('/rest/v1/ai_action_log')) {
    if (opt.method === 'POST') { const row = JSON.parse(opt.body); if (logRows.some(r => r.proposal_id === row.proposal_id)) return {ok: false, status: 409, json: async () => ({})}; row.decided_at = new Date().toISOString(); logRows.push(row); return {ok: true, status: 201, json: async () => [row]}; }
    if (opt.method === 'PATCH') { const id = url.split('eq.')[1]; Object.assign(logRows.find(r => r.proposal_id === id), JSON.parse(opt.body)); return {ok: true, status: 204, json: async () => ({})}; }
    return {ok: true, status: 200, json: async () => logRows};
  }
  throw Error('unexpected ' + url);
};
const services = {trello: () => ({create: async (b, auth) => { trelloCalls.push(b); return {status: 201, body: {state: 'card_created', card: {url: 'https://trello.test/c/x'}}}; }})};
const svc = createSuggestService({env, fetchImpl, services});
let fails = 0; const t = (l, ok, d) => { console.log(ok ? 'PASS' : 'FAIL', l, '→', d); if (!ok) fails++; };

const quiet = await svc.check({operation: 'check', end: '2026-09', category: ''});
t('1. Sep 2026: rule not met → no AI call, no proposal', quiet.body.rule.state === 'ok' && groqCalls.length === 0, quiet.body.rule.checks.map(c => `${c.category} ${c.relChange.toFixed(1)}%`).join(', '));
const hit = await svc.check({operation: 'check', end: '2026-05', category: ''});
t('2. May 2026: rule met for Trousers → Groq proposes one action', hit.body.rule.hit.category === 'Trousers' && hit.body.proposal.action === 'task', `${hit.body.rule.hit.rate.toFixed(2)}% vs ${hit.body.rule.hit.baseRate.toFixed(2)}% (+${hit.body.rule.hit.relChange.toFixed(1)}%)`);
t('   Draft numbers checked against the figures', hit.body.proposal.check.allMatch, JSON.stringify(hit.body.proposal.check));
t('   Proposal alone runs nothing', trelloCalls.length === 0 && logRows.length === 0, 'no action, no log');
const {proposal, signature} = hit.body;
let r = await svc.decide({operation: 'decide', decision: 'approve', approver: 'Abril', proposal: {...proposal, title: 'changed'}, signature}, AUTH);
t('3. Changed proposal → rejected, nothing run', r.status === 400 && trelloCalls.length === 0, r.status);
r = await svc.decide({operation: 'decide', decision: 'approve', approver: 'Abril', proposal, signature}, 'Bearer wrong');
t('4. Wrong lab phrase → 401, nothing run or logged', r.status === 401 && trelloCalls.length === 0 && logRows.length === 0, r.status);
r = await svc.decide({operation: 'decide', decision: 'approve', approver: 'Abril', proposal, signature}, AUTH);
t('5. Approve → runs the existing Trello action once, logs who/when/result', r.body.state === 'approved_and_run' && trelloCalls.length === 1 && trelloCalls[0].request_id === `fr-task-${proposal.id}` && logRows[0].approver === 'Abril' && logRows[0].result_state === 'card_created', `${r.body.state}, log=${logRows[0].decision}/${logRows[0].approver}`);
r = await svc.decide({operation: 'decide', decision: 'approve', approver: 'Abril', proposal, signature}, AUTH);
t('6. Approving the same proposal again → 409, not run twice', r.status === 409 && trelloCalls.length === 1, r.status);
const hit2 = await createSuggestService({env, fetchImpl, services}).check({operation: 'check', end: '2026-05', category: ''});
r = await svc.decide({operation: 'decide', decision: 'reject', approver: 'Abril', proposal: hit2.body.proposal, signature: hit2.body.signature}, AUTH);
t('7. Reject → nothing run, decision logged', r.body.state === 'rejected' && trelloCalls.length === 1 && logRows[1].decision === 'rejected', `${r.body.state}, trello calls=${trelloCalls.length}`);
const num = {...hit2.body.proposal, id: '00000000-0000-4000-8000-000000000000', action: 'numeric_change'};
r = await createSuggestService({env, fetchImpl, services}).decide({operation: 'decide', decision: 'approve', approver: 'Abril', proposal: num, signature: 'x'.repeat(64)}, AUTH);
t('8. Unsigned numeric change → rejected', r.status === 400, r.status);
console.log(fails ? `${fails} FAILED` : 'ALL PASSED (mocks only: nothing real created, sent or logged)'); process.exitCode = fails ? 1 : 0;
