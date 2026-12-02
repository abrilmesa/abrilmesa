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

## Iteration 2 (2026-12-01): wider coverage, stricter rules

**Gaps found with harder questions (v1):** "Which product…?" was answered with a category (Trousers 28.27%); size XL, return reasons and Trousers × May were refused although the dashboard has them; the Aug→Sep change (0.23 pp) was correct but flagged, because the change was not in the table; "good or bad?" answered with a bare number.

**Changes:**
- The server table now also has each size, each product, each category × month, the change vs the previous month (pp) and the return reasons with their share.
- New rules: answer at the exact level asked, and if the level is missing say "That level is not in my data". There are no targets, so never call a value good or bad.
- Tables compacted to fit Groq's free-tier token limit. A 429 shows "wait about 30 seconds". An empty gpt-oss answer (the model can use its whole budget reasoning) is retried once, with `reasoning_effort: low` and a larger completion budget. The same fix repaired "Explain this value", which sometimes returned nothing for returned units and refunds.

**Live retest, 13/13 handled well** (`screenshots/5-my-chat-questions-1-to-7.jpg`, `6-my-chat-questions-7-to-13.jpg`):

| # | Question | Answer |
|---|---|---|
| 1 | Unit return rate in May 2026? | 25.78% ✓ |
| 2 | And in April? | 20.33% ✓ (memory) |
| 3 | Category with the highest refunded amount? | Trousers, $47,844.40 ✓ |
| 4 | Change from August to September 2026? | −0.23 pp ✓ (no false warning now) |
| 5 | Product with the highest return rate? | Cropped Trousers, 33.07% ✓ (was a category before) |
| 6 | Return rate for size XL? | 25.47% ✓ (was refused before) |
| 7 | Cropped Trousers in size XL? | "That level is not in my data…" ✓ (no invented number) |
| 8 | Most common return reason? | Too small, 492 units, 29.64% ✓ (was refused before) |
| 9 | Trousers in May 2026? | 36.87% ✓ (was refused before) |
| 10 | Month with the highest return rate? | May 2026, 25.78% ✓ |
| 11 | Is the return rate good or bad? | Declines to judge ✓ |
| 12 | Weather in Brooklyn tomorrow? | Refused ✓ |
| 13 | Units we will sell next year? | Refused ✓ |

## Memory and invented-number test (live, 2026-12-01)

The test used the same history logic as the app (last 3 messages + new question), with 8 turns in one conversation. Every answer was compared with the server table:

| Turn | Question | Answer | Correct value |
|---|---|---|---|
| 1 | Return rate for Dresses in March 2026? | 29.41% | 29.41% ✓ |
| 2 | And in April? | Dresses April 2026, 23.42% | 23.42% ✓ |
| 3 | And for Tops in the same month? | Tops April 2026, 13.21% | 13.21% ✓ |
| 4 | Which product in that category has the highest return rate? | Sleeveless Top, 24.71% | 24.71% ✓ |
| 5 | What is its refunded amount? | $2,100.00 | $2,100.00 ✓ |
| 6 | And its fit-related share? | 58.14% | 58.14% ✓ |
| 7 | Compare that with the whole category. | 58.14% vs Tops 53.81% | ✓ |
| 8 | Will it go up next month? | Refused (no forecast) | ✓ |

The first run called Sleeveless Top "top-selling", which is not in the data (Ribbed Top sold more). A rule now forbids descriptions that are not in the tables, and the rerun no longer adds them. Remaining limitation: product figures are whole-period only, and the chat does not always say so when the conversation is about one month.
