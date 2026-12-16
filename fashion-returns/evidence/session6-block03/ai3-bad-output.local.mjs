// Session 6 · AI3 "bad output": the model answers in prose / broken JSON / wrong action instead of the required JSON.
// Real public RPC for the data; Groq and Supabase log are MOCKED. Nothing real is created, sent or logged.
// Run from fashion-returns/: node evidence/session6-block03/ai3-bad-output.local.mjs
import {createSuggestService} from '../../server-lib/fashion-suggest.mjs';
const PHRASE = 'local-test-phrase-'.padEnd(40, 'x');
const env = {GROQ_API_KEY: 'gsk_fake', LAB_ACCESS_KEY: PHRASE, SUPABASE_SECRET_KEY: 'sb_secret_fake', TRELLO_LIST_ID: 'a'.repeat(24)};
const BAD = {
  'prose instead of JSON': 'Sure! I suggest the team creates a Trello card to look into Trousers returns in May 2026.',
  'JSON inside a code fence with extra text': 'Here it is:\n```json\n{"action":"task","title":"x"}\n```',
  'valid JSON, unknown action "delete_data"': JSON.stringify({action: 'delete_data', reason: 'r', title: 'Delete all rows', draft: 'Drop the table.'}),
  'valid JSON, empty title': JSON.stringify({action: 'task', reason: 'r', title: '', draft: 'd'}),
  'empty answer': '',
};
for (const [label, content] of Object.entries(BAD)) {
  let groq = 0, logged = 0;
  const fetchImpl = async (url, opt = {}) => {
    if (url.includes('/rpc/fashion_dashboard_v1')) return fetch(url, opt);
    if (url.includes('groq.com')) { groq++; return {ok: true, status: 200, json: async () => ({choices: [{message: {content}}]})}; }
    if (url.includes('ai_action_log')) { logged++; return {ok: true, status: 201, json: async () => ({})}; }
    throw Error('unexpected ' + url);
  };
  const r = await createSuggestService({env, fetchImpl}).check({operation: 'check', end: '2026-05', category: 'Trousers'});
  const ok = !r.body.proposal && !!r.body.proposalError && logged === 0;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label.padEnd(42)} → HTTP ${r.status} · proposal: ${r.body.proposal ? 'SHOWN' : 'none'} · "${r.body.proposalError}" · Groq attempts ${groq} · log writes ${logged}`);
}
