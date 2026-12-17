import {createQuota} from './ai-quota.mjs';
// Week 4 · "AI proposes, you approve". Server-only.
// 1) RULE (deterministic, every dashboard load): for the last month of the selected period, a category's unit return rate is
//    more than 15% above its average for the previous three months (returned ÷ sold, pooled).
// 2) PROPOSAL (probabilistic): if the rule is met, Groq (openai/gpt-oss-20b) picks ONE action from the Session 3 list and drafts it.
//    The proposal is signed (HMAC) so the browser cannot change it before approval.
// 3) APPROVAL (human): only "Approve" with the lab phrase runs the existing Session 3 code (Trello card, email or GitHub issue).
//    Every decision (approve or reject) is logged in Supabase public.ai_action_log: who, when, which action, result.
import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';
import {checkNumbers, addUsage} from './fashion-ai.mjs';
if (typeof window !== 'undefined') throw new Error('Server only.');

const GROQ = 'https://api.groq.com/openai/v1/chat/completions';
const RPC = 'https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/fashion_dashboard_v1';
const SUPABASE = 'https://ssrrxhwxgjrpminymyvs.supabase.co';
const PUBLISHABLE = 'sb_publishable_FDezMvcf32vE4d5qP3-cow_rQkbv-c3';
export const THRESHOLD = 15; // % above the previous three months
export const ACTIONS = {
  task: 'Create a Trello task card for the merchandising team to investigate (existing Session 3 Trello action).',
  email: 'Send a short email to the store/category manager inbox (existing Session 3 Resend action; fixed lab recipient).',
  issue: 'Open a GitHub issue for developers. Only for a data or app problem, never for a business change.',
  numeric_change: 'Change one numeric sales record. Only if a specific record is proven wrong; never to make a chart look normal.',
};
const pct = v => `${v.toFixed(2)}%`, num = v => Number(v).toLocaleString('en-US');
const monthName = m => new Date(`${m}-01T00:00:00Z`).toLocaleString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'});

export function evaluateRule(m, data, end, category = '') {
  const i = m.MONTHS.indexOf(end);
  if (i < 3) return {state: 'not_enough_history', message: 'The rule needs three earlier months; choose a later end month.'};
  const cats = [...new Set(data.cohorts.map(r => r.category))].filter(c => !category || c === category).sort();
  const checks = cats.map(c => {
    const mm = m.analyze(data, {start: m.MONTHS[0], end: m.MONTHS.at(-1), category: c, product: '', size: ''}).monthly;
    const cur = mm[i], prev = mm.slice(i - 3, i), ps = prev.reduce((s, x) => s + x.sold, 0), pr = prev.reduce((s, x) => s + x.returned, 0);
    const base = 100 * pr / ps, rel = 100 * (cur.rate - base) / base;
    const reasons = m.analyze(data, {start: end, end, category: c, product: '', size: ''}).reasons.slice(0, 3);
    return {category: c, month: end, rate: cur.rate, returned: cur.returned, sold: cur.sold, baseRate: base, baseReturned: pr, baseSold: ps,
      prevMonths: [m.MONTHS[i - 3], m.MONTHS[i - 1]], relChange: rel, ppChange: cur.rate - base, triggered: rel > THRESHOLD, reasons};
  });
  const hit = checks.filter(x => x.triggered).sort((a, b) => b.relChange - a.relChange)[0] || null;
  return {state: hit ? 'triggered' : 'ok', threshold: THRESHOLD, month: end, checks, hit};
}

export function alertFacts(h) {
  return [
    {label: 'Rule', value: `unit return rate of a category in the last month is more than ${THRESHOLD}% above its previous three months`},
    {label: 'Category and month', value: `${h.category}, ${monthName(h.month)}`},
    {label: 'This month', value: `${pct(h.rate)} (${num(h.returned)} returned / ${num(h.sold)} sold)`},
    {label: 'Previous three months', value: `${monthName(h.prevMonths[0])}–${monthName(h.prevMonths[1])}: ${pct(h.baseRate)} (${num(h.baseReturned)} returned / ${num(h.baseSold)} sold)`},
    {label: 'Change', value: `${h.relChange > 0 ? '+' : ''}${h.relChange.toFixed(1)}% relative, ${h.ppChange > 0 ? '+' : ''}${h.ppChange.toFixed(2)} percentage points`},
    {label: 'Top return reasons this month', value: h.reasons.map(r => `${r.name} ${num(r.returned)}`).join(', ')},
    {label: 'Data', value: 'synthetic training data; observation cutoff 9 November 2026'},
  ];
}

export function createSuggestService({env = process.env, fetchImpl = fetch, loadModel = () => import('../model.js'), services = {}, quota = createQuota({env, fetchImpl})} = {}) {
  const clean = v => typeof v === 'string' ? v.trim() : v;
  const groqKey = clean(env.GROQ_API_KEY), model = clean(env.GROQ_MODEL) || 'openai/gpt-oss-20b', phrase = env.LAB_ACCESS_KEY, sbKey = clean(env.SUPABASE_SECRET_KEY);
  const sign = p => createHmac('sha256', `ai-suggest:${phrase}`).update(JSON.stringify(p)).digest('hex');
  const authorized = h => { const s = typeof h === 'string' && h.startsWith('Bearer ') ? h.slice(7) : '';
    return typeof phrase === 'string' && phrase.length >= 32 && Buffer.byteLength(s) === Buffer.byteLength(phrase) && timingSafeEqual(Buffer.from(s), Buffer.from(phrase)); };
  let cache = null; const proposals = new Map();
  async function data(m) {
    if (cache && Date.now() - cache.at < 60000) return cache.data;
    const r = await fetchImpl(RPC, {method: 'POST', headers: {apikey: PUBLISHABLE, 'Content-Type': 'application/json'}, body: '{}', signal: AbortSignal.timeout(15000)});
    if (!r.ok) throw Object.assign(Error('data'), {stage: 'data'});
    cache = {at: Date.now(), data: m.validate(await r.json())}; return cache.data;
  }
  async function propose(h) {
    const facts = alertFacts(h);
    const system = `You are an assistant inside a returns dashboard. Something needs attention. Choose exactly ONE action from this list and write a short draft for it.
Actions:\n${Object.entries(ACTIONS).map(([k, v]) => `- ${k}: ${v}`).join('\n')}
Use only the figures provided and copy numbers exactly. Do not claim a cause: any explanation must be labelled "Hypothesis:". Do not change or invent data.
Reply with JSON only: {"action": one of ${Object.keys(ACTIONS).map(k => `"${k}"`).join(', ')}, "reason": one sentence on why this action, "title": one line of at most 120 characters, "draft": the message or task text, at most 900 characters, ending with one thing to check}.`;
    const user = `What happened:\n${facts.map(f => `- ${f.label}: ${f.value}`).join('\n')}`;
    const usage = {calls: 0, prompt_tokens: 0, completion_tokens: 0};
    try { return await tryPropose(); } finally { await quota.record('suggest', usage); }
    async function tryPropose() {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetchImpl(GROQ, {method: 'POST', signal: AbortSignal.timeout(30000), headers: {Authorization: `Bearer ${groqKey}`, 'Content-Type': 'application/json'},
        body: JSON.stringify({model, temperature: 0.2, max_completion_tokens: 2000, reasoning_effort: 'low', response_format: {type: 'json_object'}, messages: [{role: 'system', content: system}, {role: 'user', content: user}]})});
      if (!r.ok) throw Object.assign(Error('groq'), {stage: 'ai', providerStatus: r.status});
      const j = await r.json(); addUsage(usage, j.usage);
      let p; try { p = JSON.parse(j.choices?.[0]?.message?.content || ''); } catch { continue; }
      if (!ACTIONS[p.action] || typeof p.title !== 'string' || typeof p.draft !== 'string' || !p.title.trim() || !p.draft.trim()) continue;
      const proposal = {id: randomUUID(), createdAt: new Date().toISOString(), category: h.category, month: h.month, facts, action: p.action,
        reason: String(p.reason || '').slice(0, 300), title: p.title.replace(/[\r\n]+/g, ' ').trim().slice(0, 120), draft: p.draft.trim().slice(0, 900), model};
      proposal.check = checkNumbers(`${proposal.title} ${proposal.draft} ${proposal.reason}`, facts);
      proposal.usage = {...usage, total_tokens: usage.prompt_tokens + usage.completion_tokens};
      return proposal;
    }
    throw Object.assign(Error('bad json'), {stage: 'ai', providerStatus: null});
    }
  }
  async function log(row, actor) {
    const r = await fetchImpl(`${SUPABASE}/rest/v1/ai_action_log`, {method: 'POST', headers: {apikey: sbKey, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(actor ? {'x-app-actor': actor} : {})}, body: JSON.stringify(row), signal: AbortSignal.timeout(10000)});
    if (r.status === 409) return {conflict: true};
    if (!r.ok) throw Object.assign(Error('log'), {stage: 'log', providerStatus: r.status});
    return (await r.json())[0];
  }
  async function patch(id, fields) {
    await fetchImpl(`${SUPABASE}/rest/v1/ai_action_log?proposal_id=eq.${id}`, {method: 'PATCH', headers: {apikey: sbKey, 'Content-Type': 'application/json'}, body: JSON.stringify(fields), signal: AbortSignal.timeout(10000)});
  }
  async function run(p, approver, auth) {
    const footer = `\n\n---\nProposed by AI (Groq ${p.model}) from the rule "${p.facts[0].value}". Approved by ${approver} on ${new Date().toISOString()}. Proposal ${p.id}.`;
    if (p.action === 'task') { const r = await services.trello().create({operation: 'create_card', expected_list_id: clean(env.TRELLO_LIST_ID), request_id: `fr-task-${p.id}`, title: p.title, description: p.draft + footer}, auth);
      return {ok: r.status < 300, state: r.body.state, url: r.body.card?.url || null, message: r.body.message}; }
    if (p.action === 'email') { const r = await services.email().send({operation: 'send', request_id: `fr-email-${p.id}`, record_id: `fashion-returns:ai-suggestion:${p.month}:${p.category}`, title: p.title, body: p.draft + footer}, auth);
      return {ok: r.status < 300, state: r.body.state, url: null, emailId: r.body.emailId || r.body.id || null, message: r.body.message}; }
    if (p.action === 'issue') { const r = await services.github().create({operation: 'create_issue', expected_repo: clean(env.GITHUB_REPO), request_id: `fr-issue-${p.id}`, title: p.title, body: p.draft + footer}, auth);
      return {ok: r.status < 300, state: r.body.state, url: r.body.issue?.url || null, message: r.body.message}; }
    return {ok: false, state: 'not_runnable', url: null, message: 'Numeric changes are never run from a suggestion. Open record detail and review the record yourself.'};
  }

  return {
    async check(body, ip = 'anon') {
      const m = await loadModel();
      if (!body || Object.keys(body).some(k => !['operation', 'end', 'category'].includes(k)) || !m.MONTHS.includes(body.end) || typeof (body.category ?? '') !== 'string')
        return {status: 400, body: {state: 'rejected', message: 'Invalid request.'}};
      const d = await data(m);
      if (body.category && !d.cohorts.some(r => r.category === body.category)) return {status: 400, body: {state: 'rejected', message: 'Unknown category.'}};
      const rule = evaluateRule(m, d, body.end, body.category || '');
      if (rule.state !== 'triggered') return {status: 200, body: {rule}};
      if (!groqKey) return {status: 200, body: {rule, proposalError: 'AI not configured (GROQ_API_KEY missing).'}};
      const key = `${rule.hit.month}|${rule.hit.category}`, cached = proposals.get(key);
      let proposal = cached && Date.now() - cached.at < 10 * 60000 ? cached.p : null;
      if (!proposal) { const limited = await quota.take(ip); if (limited) return {status: 200, body: {rule, proposalError: limited.body.message}}; }
      try { if (!proposal) { proposal = await propose(rule.hit); proposals.set(key, {at: Date.now(), p: proposal}); } }
      catch (e) { return {status: 200, body: {rule, proposalError: e.providerStatus === 429 ? 'The free Groq plan is busy. Reload in about 30 seconds.' : 'The AI could not write a proposal. Nothing was run.'}}; }
      return {status: 200, body: {rule, proposal, signature: sign(proposal)}};
    },
    async decide(body, auth, actor = 'lab-phrase holder | client unknown') {
      if (!authorized(auth)) return {status: 401, body: {state: 'unauthorized', message: 'Enter the correct lab access phrase. Nothing was run or logged.'}};
      const p = body?.proposal, ok = body && Object.keys(body).sort().join() === 'approver,decision,operation,proposal,signature' && ['approve', 'reject'].includes(body.decision) &&
        typeof body.approver === 'string' && body.approver.trim().length >= 2 && body.approver.length <= 60 && p && typeof body.signature === 'string' &&
        body.signature.length === 64 && timingSafeEqual(Buffer.from(body.signature), Buffer.from(sign(p))) && Date.now() - Date.parse(p.createdAt) < 30 * 60000;
      if (!ok) return {status: 400, body: {state: 'rejected', message: 'Invalid, changed or expired proposal. Reload the dashboard for a fresh one. Nothing was run.'}};
      if (body.decision === 'approve' && p.action === 'numeric_change') return {status: 422, body: {state: 'not_runnable', message: 'Numeric changes are never run from a suggestion. Nothing was run.'}};
      const approver = body.approver.trim(), decided = body.decision === 'approve' ? 'approved' : 'rejected';
      const row = await log({proposal_id: p.id, category: p.category, month: p.month, action: p.action, title: p.title, decision: decided, approver, result_state: decided === 'approved' ? 'running' : 'not_run', facts: p.facts,
        // #8: "approver" is the name the person typed; approver_verified is what the server could check (lab phrase + client id).
        approver_verified: actor}, actor);
      if (row.conflict) return {status: 409, body: {state: 'already_decided', message: 'This proposal was already approved or rejected. Nothing was run again.'}};
      if (decided === 'rejected') return {status: 200, body: {state: 'rejected', log: row, message: 'Rejected. Nothing was sent or created. The decision was logged.'}};
      let result; try { result = await run(p, approver, auth); } catch { result = {ok: false, state: 'failed', url: null, message: 'The action failed. Check the destination before trying again.'}; }
      await patch(p.id, {result_state: result.state, result_url: result.url});
      return {status: result.ok ? 200 : 502, body: {state: result.ok ? 'approved_and_run' : 'approved_but_failed', result, log: {...row, result_state: result.state, result_url: result.url}}};
    },
    async history(auth) {
      if (!authorized(auth)) return {status: 401, body: {state: 'unauthorized', message: 'Enter the lab access phrase to see the approval log.'}};
      const r = await fetchImpl(`${SUPABASE}/rest/v1/ai_action_log?select=decided_at,approver,approver_verified,decision,action,category,month,title,result_state,result_url,proposal_id&order=decided_at.desc&limit=10`, {headers: {apikey: sbKey}, signal: AbortSignal.timeout(10000)});
      if (!r.ok) return {status: 502, body: {state: 'log_failed', message: 'Could not read the approval log.'}};
      return {status: 200, body: {rows: await r.json()}};
    }
  };
}
