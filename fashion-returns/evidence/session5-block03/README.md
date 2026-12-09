# Session 5 · Block 03 — Route a decision and read it back from Supabase

Synthetic data, fictional brand. Verified on 8 Dec 2026 (New York time) = 9 Dec 2026 UTC.

## Flow

App (`/agents/`) → server route `POST /api/fashion-check` → n8n webhook (header auth) →
AI Agent (reads the guide with the `read_project_guide` tool and returns `status`, `rule_id`, `reason`, `question`) →
**Validate agent result** (Code: tool used? valid JSON? status in ready/needs_info? rule_id, reason present? question present for needs_info?) →
**Route by status** (Switch):

| Output | Builds | Saves to `public.agent_results` |
|---|---|---|
| `ready` | final record (`record_kind = final`, no question) | Save final (Supabase) |
| `needs_info` | draft with one follow-up question (`record_kind = draft`) | Save draft (Supabase) |
| `error` (fallback, or failed validation) | — | nothing: responds 422 `saved:false` |

Both save nodes POST to Supabase REST with `Prefer: return=representation` and use a credential stored in n8n
("Supabase agent_results key", header auth, domain-restricted). **Respond with saved ID** returns the generated row `id`.

## The two tests

| Record | Status | Rule | Kind | Question | Supabase row ID | n8n execution |
|---|---|---|---|---|---|---|
| R000001 | ready | R1 | final | — | `27edc2a3-a333-4d96-8535-6feb664e6742` | #15 (4.254 s) |
| R000045 | needs_info | R2 | draft | What is the reason_code for return_id R000045? | `9d1eccec-669c-452c-8956-2471ffd12ddd` | #16 (1.878 s) |

**Criterion that split them:** guide v3, R1 item 6 — `reason_code` must be a reported reason; `UNK` ("Not reported") counts as missing.
R000001 has `SMALL` (Too small) → R1 met → ready. R000045 has `UNK` → R2 reports `reason_code` as the first missing field → needs_info.

## Error branch test (tool failure)

To prove the third output, I took the guide offline for about a minute: I renamed `agents/guide.md` so it returned 404, then restored it in the next commit.
Then I ran R000049 from the app.
- n8n execution **#17**: `read_project_guide` failed (red), and the agent answered `{"status":"unavailable"}`. **Validate agent result** rejected it, and **Route by status** sent it to the `error` output. **Respond error (nothing saved)** returned 422. Neither Build nor Save node ran.
- App: "Nothing saved · n8n did not save anything: Invalid status "unavailable" (guide unavailable or bad output)."
- Supabase afterwards: still **2 rows**, with no row for R000049.

The guide is back online (v3, HTTP 200).

## How the app reads a saved result

The app does **not** display what n8n returned. It takes only `saved_id` and then makes a separate request,
`GET /api/fashion-results?id=<uuid>`. That server-side route reads `agent_results` from Supabase with the secret key
(kept in Vercel env vars, never sent to the browser) and renders status, rule, reason and question.
The URL keeps `?result=<id>`, so a reload reopens the same row (screenshots 04–05 show "reopened from the URL after reload").
The table has RLS on and is revoked from `anon`/`authenticated`; a direct request with the publishable key returns 401.

## Table

`supabase/09-agent-results.sql`: `id uuid default gen_random_uuid()`, `source_record_id`, `status` (ready|needs_info),
`record_kind` (final|draft), `rule_id`, `reason`, `question` (nullable), `guide_version`, `request_id`, `created_at default now()`.
A check constraint enforces the branch shape (ready ⇒ final, no question; needs_info ⇒ draft with question).

## Files

- `01-n8n-exec15-ready-branch.png`: execution #15, ready path green through Build final record → Save final → Respond with saved ID
- `02-n8n-exec16-needs-info-branch.png`: execution #16, needs_info path green through Build draft with question → Save draft
- `03-supabase-agent-results-rows.png`: both rows, read back from the live project (`verify.sql`)
- `04-app-after-reload-needs-info.png`, `05-app-after-reload-ready.png`: app opened fresh at `?result=<id>`; values match the rows
- `06-n8n-exec17-error-branch-nothing-saved.png`: execution #17, read tool failed → error output → Respond error, no save nodes ran
- `07-app-error-nothing-saved.png`: the app shows "Nothing saved" and the list still has only the two rows
- Workflow nodes (no secrets): `../../n8n/record-decision.nodes.json` · App routes: `../../api/fashion-check.js`, `../../api/fashion-results.js`

## Limits

- Single-owner lab app with no user sign-in. The read route only returns rows by ID or the 10 most recent rows. It is not phrase-protected.
- The test clicks were run in an automated browser against the deployed app. The n8n executions and Supabase rows are the real ones.
- The Block 02 UI on `/agents/` was replaced by this flow. The Block 02 evidence is still in `../session5-block02/`.
