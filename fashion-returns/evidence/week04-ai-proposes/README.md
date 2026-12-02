# Week 4 · AI proposes, you approve

App: https://abrilmesa-fashion-returns.vercel.app → Overview → **✦ AI suggestions** card (top).

- **KPI and rule (deterministic, checked on every dashboard load, server-side):** a category's unit return rate in the last month of the selected period is more than **15% above** its pooled rate for the previous three months.
- **Proposal (probabilistic):** only when the rule is met, the server sends what happened (with numbers and top reasons) and the Session 3 action list (task, email, issue, numeric change) to Groq (`openai/gpt-oss-20b`). Groq picks ONE action and writes a draft. Every number in the draft is checked against the figures. The proposal is HMAC-signed, so it can't be edited before approval.
- **Approval (human):** **Approve and run** needs the approver's name and the lab phrase, and runs the existing Session 3 code (Trello `create`, Resend `send` or GitHub `create`, idempotent by request ID). **Reject** runs nothing. Numeric changes are never run from a suggestion. A proposal can be decided only once.
- **Log:** `public.ai_action_log` in Supabase (RLS on, no anon or authenticated grants, no delete). It records who, when, decision, action, scope, result state and link.

**Live test (2026-12-01):**
- Sep 2026 (latest data): rule not met (Trousers −2.1%, Dresses −1.8%, Tops −19.8%), so the AI was not called.
- May 2026: rule met for Trousers, 36.87% (66/179) vs 25.39% (130/512), +45.2%. Groq proposed a Trello task (14/14 numbers matched). **Approved** by Abril Mesa at 2026-12-02 00:32:09 UTC → card https://trello.com/c/6hIqpbu7 created with the approval footer and request marker.
- July 2026: rule met for Tops, 19.75% (48/243) vs 14.31% (91/636), +38.1%. Groq proposed a Trello task (15/15 numbers matched). **Rejected** by Abril Mesa at 00:34:55 UTC → `not_run`, nothing created.

Log rows (SQL, read-only): approved/task/Trousers/2026-05/card_created/6hIqpbu7 and rejected/task/Tops/2026-07/not_run.
Tests: `../../tests/ai-suggest.local.mjs` (10/10, mocks only).
