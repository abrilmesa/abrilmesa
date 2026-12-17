// Session 5 · Block 03: read saved agent results back from Supabase (separate from the n8n call).
// Server-only: uses the existing SUPABASE_SECRET_KEY in Vercel. Read-only, one table, fixed columns.
// GET ?id=<uuid> → one row · GET (no id) → the 10 most recent rows.
// POST {operation:'review', id, decision:'approved'|'rejected', reviewer} → Session 6 AG6: a person approves or rejects a
// needs_info draft before its follow-up question may be used. Nothing is sent anywhere; the decision is stored on the row
// (review_status, reviewed_by = typed name + the identity the server verified, reviewed_at) by review_agent_result_v1.
const { labGuard, badOrigin, actorFor } = require('../server-lib/lab-auth.js');
const DEFAULT_URL = 'https://ssrrxhwxgjrpminymyvs.supabase.co';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = 'id,source_record_id,status,record_kind,rule_id,reason,question,guide_version,request_id,created_at,review_status,reviewed_by,reviewed_at';

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)); };
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return reply(405, { ok: false, message: 'Use GET or POST.' }); }
  if (req.method === 'POST' && badOrigin(req)) return reply(403, { ok: false, message: 'Origin not allowed.' });
  const denied = labGuard(req); if (denied) return reply(denied.status, denied.body);
  const base = process.env.SUPABASE_URL || DEFAULT_URL, key = process.env.SUPABASE_SECRET_KEY;
  if (!key || !/^sb_secret_/.test(key)) return reply(503, { ok: false, message: 'Supabase is not configured on the server.' });

  if (req.method === 'POST') {
    if (!(req.headers['content-type'] || '').startsWith('application/json')) return reply(415, { ok: false, message: 'Use application/json.' });
    let raw; if (req.body !== undefined) raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    else { const chunks = []; let n = 0; for await (const c of req) { n += c.length; if (n > 2048) return reply(413, { ok: false, message: 'Request too large.' }); chunks.push(c); } raw = Buffer.concat(chunks).toString('utf8'); }
    let b; try { b = JSON.parse(raw); } catch { return reply(400, { ok: false, message: 'Invalid JSON.' }); }
    const valid = b && Object.keys(b).sort().join() === 'decision,id,operation,reviewer' && b.operation === 'review' && UUID.test(String(b.id)) &&
      ['approved', 'rejected'].includes(b.decision) && typeof b.reviewer === 'string';
    if (!valid) return reply(400, { ok: false, message: 'Invalid review request. Nothing was changed.' });
    try {
      const r = await fetch(`${base}/rest/v1/rpc/review_agent_result_v1`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { apikey: key, 'Content-Type': 'application/json', Accept: 'application/json', 'x-app-actor': actorFor(req) },
        body: JSON.stringify({ p_id: b.id, p_decision: b.decision, p_reviewer: b.reviewer }) });
      if (!r.ok) return reply(502, { ok: false, message: `Supabase returned HTTP ${r.status}. Nothing was changed.` });
      const d = await r.json();
      return reply(d.ok ? 200 : 409, d.ok ? d : { ok: false, message: d.error || 'Review not saved.' });
    } catch { return reply(504, { ok: false, message: 'Could not reach Supabase. Nothing was changed.' }); }
  }

  const id = new URL(req.url, 'http://local').searchParams.get('id');
  if (id !== null && !UUID.test(id)) return reply(400, { ok: false, message: 'Invalid result ID.' });
  const q = id ? `id=eq.${id}&limit=1` : 'order=created_at.desc&limit=10';
  try {
    const r = await fetch(`${base}/rest/v1/agent_results?select=${COLS}&${q}`, {
      headers: { apikey: key, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return reply(502, { ok: false, message: `Supabase returned HTTP ${r.status}.` });
    const rows = await r.json();
    if (id) return rows.length ? reply(200, { ok: true, row: rows[0] }) : reply(404, { ok: false, message: 'No saved result with this ID.' });
    return reply(200, { ok: true, rows });
  } catch { return reply(504, { ok: false, message: 'Could not reach Supabase.' }); }
};
