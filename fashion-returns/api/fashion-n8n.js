// Session 5 · Block 01: "Test connection" → n8n Hello World and back.
// The webhook URL and header secret live only in Vercel server env vars (N8N_HELLO_URL, N8N_HELLO_SECRET).
const crypto = require('node:crypto');
const { labGuard, badOrigin } = require('../server-lib/lab-auth.js');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)); };

  const url = process.env.N8N_HELLO_URL, secret = process.env.N8N_HELLO_SECRET;
  if (req.method === 'GET') return reply(200, { configured: Boolean(url && secret) });
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return reply(405, { ok: false, message: 'Use POST.' }); }
  if (badOrigin(req)) return reply(403, { ok: false, message: 'Origin not allowed.' });
  const denied = labGuard(req); if (denied) return reply(denied.status, denied.body);
  if (!url || !secret) return reply(503, { ok: false, message: 'n8n is not configured on the server (missing N8N_HELLO_URL or N8N_HELLO_SECRET).' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return reply(400, { ok: false, message: 'Invalid JSON.' }); } }
  const project = String(body?.project ?? '').replace(/\s+/g, ' ').trim();
  if (!project || project.length > 60) return reply(400, { ok: false, message: 'Enter a project name (1–60 characters).' });

  const request_id = crypto.randomUUID();
  const started = Date.now();
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Fashion-Key': secret },
      body: JSON.stringify({ project, request_id, sent_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(25000),
    });
    const text = await r.text();
    let data; try { data = JSON.parse(text); } catch { data = null; }
    const ms = Date.now() - started;
    if (r.status === 401 || r.status === 403) return reply(502, { ok: false, request_id, message: 'n8n rejected the request: the header secret does not match.' });
    if (r.status === 404) return reply(502, { ok: false, request_id, message: 'n8n webhook not found: check the production URL and that the workflow is published (active).' });
    if (!r.ok) return reply(502, { ok: false, request_id, message: `n8n returned HTTP ${r.status}.` });
    const message = typeof data?.message === 'string' ? data.message.trim() : '';
    if (!message) return reply(502, { ok: false, request_id, message: 'n8n answered but without a "message" field.' });
    return reply(200, { ok: true, project, request_id, echoed_request_id: data.request_id ?? null, message: message.slice(0, 500), ms });
  } catch (e) {
    const timeout = e?.name === 'TimeoutError';
    return reply(504, { ok: false, request_id, message: timeout ? 'n8n did not answer within 25 s.' : 'Could not reach n8n.' });
  }
};
