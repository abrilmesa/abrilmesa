// Session 5 · Block 03: send the selected return record to the n8n agent. The agent reads /agents/guide.md,
// returns ready or needs_info, a Switch routes it, n8n saves the row in Supabase and answers with the saved row ID.
// The app then reads that row separately through /api/fashion-results. Webhook URL and secret stay in server env vars.
const crypto = require('node:crypto');
const { labGuard, badOrigin } = require('../server-lib/lab-auth.js');
const RECORDS = require('../agents/records.json');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)); };

  const secret = process.env.N8N_HELLO_SECRET;
  const url = process.env.N8N_CHECK_URL || (process.env.N8N_HELLO_URL || '').replace(/fashion-hello\/?$/, 'fashion-check');
  if (req.method === 'GET') return reply(200, { configured: Boolean(url && secret) });
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return reply(405, { ok: false, message: 'Use POST.' }); }
  if (badOrigin(req)) return reply(403, { ok: false, message: 'Origin not allowed.' });
  const denied = labGuard(req); if (denied) return reply(denied.status, denied.body);
  if (!url || !secret) return reply(503, { ok: false, message: 'n8n is not configured on the server.' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return reply(400, { ok: false, message: 'Invalid JSON.' }); } }
  const record = RECORDS.find(r => r.return_id === String(body?.return_id ?? ''));
  if (!record) return reply(400, { ok: false, message: 'Choose one of the listed return records.' });

  // Issue #9: a retry after a timeout reuses the same request_id, so the database returns the row n8n already saved.
  const request_id = UUID.test(String(body?.request_id ?? '')) ? String(body.request_id).toLowerCase() : crypto.randomUUID();
  const selection = {
    return_id: record.return_id, sale_line_id: record.sale_line_id, return_date: record.return_date,
    returned_units: record.returned_units, refund_usd: record.refund_usd, reason_code: record.reason_code,
    product: `${record.product_name} · size ${record.size}`,
  };
  const started = Date.now();
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Fashion-Key': secret },
      body: JSON.stringify({ request_id, selection, sent_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(55000),
    });
    const text = await r.text();
    let data; try { data = JSON.parse(text); } catch { data = null; }
    const ms = Date.now() - started;
    if (r.status === 401 || r.status === 403) return reply(502, { ok: false, request_id, message: 'n8n rejected the request: the header secret does not match.' });
    if (r.status === 404) return reply(502, { ok: false, request_id, message: 'n8n webhook not found: check that the workflow is published.' });
    if (r.status === 422) return reply(502, { ok: false, request_id, message: `n8n did not save anything: ${String(data?.error || 'invalid agent result').slice(0, 300)}` });
    if (!r.ok) return reply(502, { ok: false, request_id, message: `n8n returned HTTP ${r.status}${data?.error ? `: ${String(data.error).slice(0, 300)}` : '.'}` });
    if (!UUID.test(String(data?.saved_id || ''))) return reply(502, { ok: false, request_id, message: `n8n answered without a saved row ID${data?.error ? `: ${String(data.error).slice(0, 300)}` : '.'}` });
    return reply(200, { ok: true, request_id, echoed_request_id: data.request_id ?? null, saved_id: data.saved_id, branch: data.branch ?? null, duplicate: data.duplicate === true, ms });
  } catch (e) {
    return reply(504, { ok: false, request_id, message: e?.name === 'TimeoutError' ? 'n8n did not answer within 55 s.' : 'Could not reach n8n.' });
  }
};
