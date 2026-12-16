// Session 6 · S5 fix: the n8n routes (fashion-check, fashion-n8n, fashion-results) now need the lab access phrase,
// sent as "Authorization: Bearer <phrase>", like the Session 3 routes. Compared in constant time; never logged.
const { timingSafeEqual } = require('node:crypto');

function labGuard(req) {
  const phrase = process.env.LAB_ACCESS_KEY;
  if (typeof phrase !== 'string' || phrase.length < 32 || phrase.length > 256)
    return { status: 503, body: { ok: false, state: 'not_configured', message: 'The lab access phrase is not configured on the server. Nothing was run.' } };
  const h = req.headers.authorization;
  const supplied = typeof h === 'string' && h.startsWith('Bearer ') ? h.slice(7) : '';
  const a = Buffer.from(supplied), b = Buffer.from(phrase);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return { status: 401, body: { ok: false, state: 'unauthorized', message: 'Enter the correct lab access phrase. Nothing was run or saved.' } };
  return null;
}

// "Origin: null" or a malformed Origin must be refused with 403, not crash the route.
function badOrigin(req) {
  if (!req.headers.origin) return false;
  try { return new URL(req.headers.origin).host !== req.headers.host; } catch { return true; }
}

module.exports = { labGuard, badOrigin };
