# Week 4 · Ask your data (Groq chat)

App: https://abrilmesa-fashion-returns.vercel.app → **💬 Ask your data** (bottom right, every view).

The browser sends only the question and the last three messages. The server (`api/fashion-ai.js` → `chat`) adds the context, the instructions and a KPI table that it computes from the live data with `model.js`: all months, each month from Oct 2025 to Sep 2026, and each category. It then calls Groq (`openai/gpt-oss-20b`, `GROQ_API_KEY` stored only in Vercel). Every number in the answer is checked against the table; refusals are labelled.

**Live test (2026-12-01), 5/5 handled well:**

| # | Question | Answer | Check |
|---|---|---|---|
| 1 | What was the unit return rate in May 2026? | 25.78% | ✓ matches dashboard monthly value |
| 2 | And in April? (follow-up) | April 2026: 20.33% | ✓ memory worked |
| 3 | Which category had the highest refunded amount? | Trousers, $47,844.40 | ✓ |
| 4 | What will the weather be in Brooklyn tomorrow? | refusal sentence | ✓ refused |
| 5 | How many units will we sell next year? | refusal sentence | ✓ refused (no forecast) |

Tests: `../../tests/ai-layer.local.mjs` (Groq mocked; includes chat context/table, follow-up history, refusal and role-injection rejection).
