// Session 5 · Block 03: read saved agent results back from Supabase (separate from the n8n call).
// Server-only: uses the existing SUPABASE_SECRET_KEY in Vercel. Read-only, one table, fixed columns.
// GET ?id=<uuid> → one row · GET (no id) → the 10 most recent rows.
const { labGuard } = require('../server-lib/lab-auth.js');
const DEFAULT_URL = 'https://ssrrxhwxgjrpminymyvs.supabase.co';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLS = 'id,source_record_id,status,record_kind,rule_id,reason,question,guide_version,request_id,created_at';

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)); };
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return reply(405, { ok: false, message: 'Use GET.' }); }
  const denied = labGuard(req); if (denied) return reply(denied.status, denied.body);
  const base = process.env.SUPABASE_URL || DEFAULT_URL, key = process.env.SUPABASE_SECRET_KEY;
  if (!key || !/^sb_secret_/.test(key)) return reply(503, { ok: false, message: 'Supabase is not configured on the server.' });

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
