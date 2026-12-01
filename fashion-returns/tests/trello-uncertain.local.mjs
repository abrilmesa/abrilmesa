// LABELED LOCAL TEST (Week 3 Bonus 05, Challenge 4): simulated Trello failures with a MOCK fetch.
// Fake credentials only; no network call, no real card. Run from fashion-returns/: node tests/trello-uncertain.local.mjs
import {createTrelloService} from '../server-lib/fashion-trello.mjs';
const LIST = 'a'.repeat(24), PHRASE = 'local-test-phrase-'.padEnd(40, 'x'), AUTH = `Bearer ${PHRASE}`;
const env = {TRELLO_API_KEY: 'b'.repeat(32), TRELLO_TOKEN: 'c'.repeat(64), TRELLO_LIST_ID: LIST, LAB_ACCESS_KEY: PHRASE};
const id = 'fr-task-11111111-2222-3333-4444-555555555555';
const req = {operation: 'create_card', expected_list_id: LIST, request_id: id, title: 'Test card', description: 'Local test only'};
// Mock Trello: `mode` decides what happens on POST /cards. Cards live only in this array.
function mockTrello(mode) {
  const cards = []; let posts = 0;
  const json = (status, body) => ({ok: status < 300, status, json: async () => body});
  const fetchImpl = async (url, opt = {}) => {
    if (url.includes('/lists/') && url.includes('/cards')) return json(200, cards);
    if (url.includes('/lists/')) return mode === 'list-down' ? json(503, {}) : json(200, {id: LIST, name: 'Investigate', closed: false, idBoard: 'x', board: {name: 'Lab', closed: false}});
    if (url.endsWith('/cards') && opt.method === 'POST') {
      posts++; const b = JSON.parse(opt.body), card = {id: `card${posts}`, shortLink: 's', shortUrl: 'https://trello.test/c/s', name: b.name, desc: b.desc, idList: LIST};
      if (mode === 'created-then-timeout') { cards.push(card); throw new Error('timeout'); }
      if (mode === 'timeout-not-created') { mode = 'ok'; throw new Error('timeout'); } // fails once, then works
      if (mode === 'http500') return json(500, {});
      if (mode === 'http400') return json(400, {});
      cards.push(card); return json(200, card);
    }
    throw Error('unexpected ' + url);
  };
  return {svc: createTrelloService({env, fetchImpl}), cards, posts: () => posts};
}
let fails = 0; const t = (label, ok, detail) => { console.log(ok ? 'PASS' : 'FAIL', label, '→', detail); if (!ok) fails++; };

{ const m = mockTrello('created-then-timeout'); const r = await m.svc.create(req, AUTH);
  t('1. Timeout AFTER Trello created the card → unknown (not "failed")', r.body.state === 'unknown' && r.body.cardCreated === null && r.body.requestId === id, `${r.status} ${r.body.state}, requestId kept`);
  const c = await m.svc.check({operation: 'check_request', request_id: id}, AUTH);
  t('   Check by request ID → verified_created, creates nothing', c.body.state === 'verified_created' && m.posts() === 1, `${c.body.state}, POSTs=${m.posts()}`);
  const again = await m.svc.create(req, AUTH);
  t('   Accidental retry with same ID → already_created, still 1 card', again.body.state === 'already_created' && m.cards.length === 1, `${again.body.state}, cards=${m.cards.length}`); }
{ const m = mockTrello('timeout-not-created'); const r = await m.svc.create(req, AUTH);
  t('2. Timeout and Trello did NOT create → unknown', r.body.state === 'unknown', `${r.status} ${r.body.state}`);
  const c = await m.svc.check({operation: 'check_request', request_id: id}, AUTH);
  t('   Check → verified_not_created', c.body.state === 'verified_not_created' && m.cards.length === 0, c.body.state);
  const again = await m.svc.create(req, AUTH);
  t('   Manual retry with SAME ID → card_created, exactly 1 card', again.body.state === 'card_created' && m.cards.length === 1, `${again.body.state}, cards=${m.cards.length}`); }
{ const m = mockTrello('http500'); const r = await m.svc.create(req, AUTH);
  t('3. Trello 500 after sending → unknown', r.body.state === 'unknown' && m.posts() === 1, `${r.status} ${r.body.state}, POSTs=${m.posts()} (no automatic retry)`); }
{ const m = mockTrello('http400'); const r = await m.svc.create(req, AUTH);
  t('4. Trello 400 (clear refusal) → failed, nothing created', r.body.state === 'failed' && r.body.cardCreated === false && m.cards.length === 0, `${r.status} ${r.body.state}`); }
{ const m = mockTrello('list-down'); const r = await m.svc.create(req, AUTH);
  t('5. Failure BEFORE the create request → failed, no POST sent', r.body.state === 'failed' && m.posts() === 0, `${r.status} ${r.body.state}, POSTs=${m.posts()}`); }
{ const m = mockTrello('ok'); const c = await m.svc.check({operation: 'check_request', request_id: id}, 'Bearer wrong');
  t('6. Check without the lab phrase → 401, nothing read', c.status === 401, `${c.status} ${c.body.state}`); }
console.log(fails ? `${fails} FAILED` : 'ALL PASSED (mock only: no real Trello call, no real card)'); process.exitCode = fails ? 1 : 0;
