# Session 6 — fixes after the NO-GO audit

Fixes for the three priority issues in the Session 6 scorecard, plus #9, which the same migration fixes.
All data is synthetic lab data. No keys, tokens or webhook URLs appear in this folder.

| Issue | Problem found in the audit | Fix | Where |
|---|---|---|---|
| #6 (high) | The AI routes had only an in-memory limit for each Vercel instance, and no daily cap on Groq use. | Shared limits in Supabase: 10 per minute per caller, 60 per day per caller, and 200 per day for the whole demo. All three can be changed with `AI_PER_MINUTE`, `AI_PER_DAY_CLIENT` and `AI_DAILY_LIMIT`. Only valid requests that are about to call Groq are counted. The caller's IP is sent only as an HMAC. If Supabase cannot be reached, the old per-instance limit still applies. | `supabase/10-session6-fixes.sql` (`ai_rate_take_v1`), `server-lib/ai-quota.mjs`, `fashion-ai.mjs` (chat and explain), `fashion-suggest.mjs` (check, only before a Groq proposal) |
| #3 (high) | n8n saved rows with the Supabase **service-role** key, which has full database access. | n8n now calls `insert_agent_result_v1` with the public publishable key and a separate **agent writer token**. The token can only make this one insert: it cannot read, change or delete any table. Only its SHA-256 hash is stored. | migration, `n8n/record-decision.nodes.json` |
| #5 (high) | The Validate node checked only the shape of the answer, so `ready/R1` on an `UNK` record passed. | The decision is checked twice, and both checks must pass. (1) The n8n Validate node recomputes guide v3 R1/R2 from the record. (2) The database recomputes it again from `public.returns` before inserting. | Validate node, `insert_agent_result_v1` |
| #9 (medium) | A retry could save duplicate rows, and the agent had no iteration limit. | `UNIQUE (request_id)`: sending the same request again returns the row that already exists (`duplicate: true`). After a 55 s timeout the app retries with the **same** request_id. AI Agent `maxIterations` = 3. | migration, `api/fashion-check.js`, `agents/index.html`, n8n export |
| #4 (high) | n8n had no error branch: a Groq or Supabase failure ended in a generic HTTP 500. | The AI Agent retries once, then its error output answers **502 with the reason** (nothing saved). The Save nodes retry (safe, because the insert is idempotent) and continue into a **"Saved by database?"** check → *Respond error (nothing saved)*. The app shows n8n's reason. | n8n export, `api/fashion-check.js` |

## Tests

| File | What it shows | Result |
|---|---|---|
| `db-tests.txt` | Token, rule check, duplicates, permissions and rate limits, run in one transaction that is rolled back on purpose | 20/20 + 4 re-run checks as expected; nothing was kept |
| `quota-tests.txt` (`quota.local.mjs`) | Quota module and chat wiring, with mocks and no network | 12/12 |
| `validate-node-tests.txt` (`validate-node.local.mjs`) | The exact code of the updated n8n Validate node on the real records | 8/8 |
| `agent-errors-retries-tests.txt` (`agent-errors-retries.local.mjs`) | #4/#9: export settings and wiring, plus `fashion-check` with a simulated n8n (failure reason, timeout, retry with the same request_id) | 12/12 |
| `live-check.txt` | The deployed app: shared quota counts valid questions only, and the daily cap returns 429 without calling Groq | L1–L8 pass (L5–L6 with screenshots `live-R000001-ready-final.png`, `live-R000045-needs-info-draft.png`) |

## Steps only the owner can do (secrets are never in chat or in the repo)

1. **Supabase SQL editor.** Choose your own random phrase of 32 or more characters, then run:
   `select public.set_agent_writer_token('<your phrase>');`
2. **n8n → Credentials → New → Header Auth.** Name it `Agent writer token`, set the header name to `x-agent-token`, and set the value to the same phrase.
3. **n8n workflow "v3 Decision tree + Supabase save".** Import `n8n/record-decision.nodes.json` (or copy the changed nodes into the workflow):
   - In both *Save … (Supabase RPC)* nodes, select the `Agent writer token` credential.
   - Publish the workflow.
   - Delete the old "Supabase agent_results key" credential.
   - Because n8n held the old secret key, replace it:
     1. Create a new secret key in Supabase → API Keys.
     2. Put the new key in Vercel `SUPABASE_SECRET_KEY` and redeploy.
     3. Delete the old key.
4. **Check it.** In `/agents/`, enter the lab phrase and run R000001 (expected: ready → final) and R000045 (expected: needs_info → draft).
