// Session 5 · Block 02: send the selected return record to an n8n AI Agent that reads /agents/guide.md with a tool
// and returns the rule ID, result and supporting field. Reuses the Block 01 secret; the URL lives in server env vars only.
const crypto = require('node:crypto');
const RECORDS = require('../agents/records.json');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)); };

  const secret = process.env.N8N_HELLO_SECRET;
  const url = process.env.N8N_CHECK_URL || (process.env.N8N_HELLO_URL || '').replace(/fashion-hello\/?$/, 'fashion-check');
  if (req.method === 'GET') return reply(200, { configured: Boolean(url && secret) });
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return reply(405, { ok: false, message: 'Use POST.' }); }
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return reply(403, { ok: false, message: 'Origin not allowed.' });
  if (!url || !secret) return reply(503, { ok: false, message: 'n8n is not configured on the server.' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return reply(400, { ok: false, message: 'Invalid JSON.' }); } }
  const record = RECORDS.find(r => r.return_id === String(body?.return_id ?? ''));
  if (!record) return reply(400, { ok: false, message: 'Choose one of the listed return records.' });

  const request_id = crypto.randomUUID();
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
    if (!r.ok) return reply(502, { ok: false, request_id, message: `n8n returned HTTP ${r.status}.` });
    const raw = typeof data?.output === 'string' ? data.output.trim() : '';
    if (!raw) return reply(502, { ok: false, request_id, message: 'n8n answered without an "output" field.' });
    let a = null;
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) { try { a = JSON.parse(m[0]); } catch { a = null; } }
    const pick = k => (a && a[k] != null ? String(a[k]).slice(0, 400) : null);
    return reply(200, {
      ok: true, request_id, echoed_request_id: data.request_id ?? null, ms, selection,
      rule_id: pick('rule_id'), result: pick('result'), evidence: pick('evidence'), guide_version: pick('guide_version'),
      raw: a ? null : raw.slice(0, 800),
    });
  } catch (e) {
    return reply(504, { ok: false, request_id, message: e?.name === 'TimeoutError' ? 'n8n did not answer within 55 s.' : 'Could not reach n8n.' });
  }
};
