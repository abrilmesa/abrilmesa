// Session 6 · S5 fix: the n8n routes (fashion-check, fashion-n8n, fashion-results) now need the lab access phrase,
// sent as "Authorization: Bearer <phrase>", like the Session 3 routes. Compared in constant time; never logged.
const { timingSafeEqual, createHmac } = require('node:crypto');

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

// Issue #8: the identity the server can actually verify. The app has one shared lab phrase (no personal logins), so the
// verified actor is "holder of the lab phrase" plus a short pseudonymous client id (HMAC of the caller's IP; the IP itself
// is never stored). Sent to Supabase as the x-app-actor header and saved by the database next to every change.
// ASCII only, because it travels in an HTTP header.
function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
}
function actorFor(req) {
  const key = process.env.SUPABASE_SECRET_KEY || 'no-key';
  return `lab-phrase holder | client ${createHmac('sha256', `actor:${key}`).update(clientIp(req)).digest('hex').slice(0, 8)}`;
}

module.exports = { labGuard, badOrigin, clientIp, actorFor };
