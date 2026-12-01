# Week 4 · Explain with AI (Groq)

App: https://abrilmesa-fashion-returns.vercel.app → Overview → "Latest month vs prior month" → **✦ Explain with AI**.

- The browser sends only the current filters. The server (`api/fashion-ai.js`, `server-lib/fashion-ai.mjs`) re-reads the public aggregate and recomputes this month, the previous month and the change with the same `model.js` as the dashboard (deterministic).
- It sends those figures to Groq (`openai/gpt-oss-20b`, `GROQ_API_KEY` only in Vercel) with the course instruction, and shows the answer in a small card (probabilistic).
- Hybrid check: every number in the AI text must appear in the figures ("✓ All N numbers match"); otherwise it is flagged. Errors show a short message; a limit of 10 requests per minute per IP applies.
- Extras: "✦ Explain this value" on each KPI and an "AI insight" card on Products & sizes (same server path).

**Live test (2026-12-01):**

| Filter | This month | Previous | Change | Number check |
|---|---|---|---|---|
| All products | Sep 2026 20.66% (107/518) | Aug 2026 20.89% (113/541) | −0.23 pp | ✓ 9/9 |
| Category Trousers | Sep 2026 26.29% (46/175) | Aug 2026 25.00% (41/164) | +1.29 pp | ✓ 9/9 |

Both match the dashboard's own comparison block. Tests: `../../tests/ai-layer.local.mjs` (Groq mocked, 11/11 PASS). Local fallback without Groq: `node tools/local-dev.mjs` uses the Claude Code CLI (`screenshots/ai-insight-local-claude.jpg`).
