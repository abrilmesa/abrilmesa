// Issue #6: one limit for every Vercel instance, kept in Supabase (ai_rate_take_v1, service role only).
// Counted only for valid requests that are about to call Groq. The caller's IP is sent as an HMAC,
// never in clear. If the database cannot be reached, an in-memory per-instance limit still applies.
import {createHmac} from 'node:crypto';

// Issue #11: v2 also enforces a daily TOKEN budget (sum of Groq usage logged by record()).
const RPC = 'https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/ai_rate_take_v2';
const USAGE_RPC = 'https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/ai_usage_add_v1';
const MESSAGES = {
  minute: 'Too many AI requests from you. Wait a minute and try again.',
  client_day: 'You reached today\'s AI limit for this demo. Try again tomorrow.',
  global_day: 'The demo reached today\'s shared AI limit. Try again tomorrow; the dashboard figures still work.',
  token_budget: 'The demo used today\'s AI token budget. Try again tomorrow; the dashboard figures still work.',
  bad_client: 'Too many AI requests. Wait a minute and try again.'
};
const int = (v, d, max) => { const n = Number.parseInt(v, 10); return Number.isFinite(n) && n > 0 && n <= max ? n : d; };

export function createQuota({env = process.env, fetchImpl = fetch} = {}) {
  const key = typeof env.SUPABASE_SECRET_KEY === 'string' ? env.SUPABASE_SECRET_KEY.trim() : '';
  const shared = key.startsWith('sb_secret_');
  const perMinute = int(env.AI_PER_MINUTE, 10, 100), perClientDay = int(env.AI_PER_DAY_CLIENT, 60, 10000), perDay = int(env.AI_DAILY_LIMIT, 200, 100000),
    dailyTokens = int(env.AI_DAILY_TOKENS, 150000, 10000000);
  const local = new Map();
  const limited = scope => ({status: 429, body: {state: 'rate_limited', scope, message: MESSAGES[scope] || MESSAGES.minute}});

  function takeLocal(ip) {
    const now = Date.now(), h = (local.get(ip) || []).filter(x => now - x < 60000);
    if (h.length >= perMinute) return limited('minute');
    local.set(ip, [...h, now]);
    if (local.size > 5000) local.clear();
    return null;
  }

  return {
    shared,
    limits: {perMinute, perClientDay, perDay, dailyTokens},
    // Returns null when allowed, or a {status: 429, body} reply.
    async take(ip = 'anon') {
      if (!shared) return takeLocal(ip);
      const client = createHmac('sha256', key).update(String(ip)).digest('hex').slice(0, 32);
      try {
        const r = await fetchImpl(RPC, {method: 'POST', signal: AbortSignal.timeout(3000),
          headers: {apikey: key, 'Content-Type': 'application/json'},
          body: JSON.stringify({p_client: client, p_per_minute: perMinute, p_per_day_client: perClientDay, p_per_day_global: perDay, p_daily_tokens: dailyTokens})});
        if (!r.ok) return takeLocal(ip);
        const j = await r.json();
        return j && j.allowed === true ? null : limited(j?.scope);
      } catch { return takeLocal(ip); }
    },
    // Adds one Groq call's token usage to today's total (public.ai_usage). Best effort: a failed write never blocks an answer.
    async record(route, usage) {
      if (!shared || !usage || !(usage.calls > 0)) return false;
      try {
        const r = await fetchImpl(USAGE_RPC, {method: 'POST', signal: AbortSignal.timeout(3000), headers: {apikey: key, 'Content-Type': 'application/json'},
          body: JSON.stringify({p_route: route, p_prompt: Math.max(0, usage.prompt_tokens | 0), p_completion: Math.max(0, usage.completion_tokens | 0)})});
        return r.ok;
      } catch { return false; }
    }
  };
}
