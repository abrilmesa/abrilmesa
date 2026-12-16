# Session 6 · Block 5 (optional) — Go or no-go?

![scorecard](scorecard.png)

| Layer | Will it hold? | Is it safe? |
|---|---|---|
| Data | **AMBER** — D1 pass · D2 pass · D3 FAIL Medium [#7](https://github.com/abrilmesa/abrilmesa/issues/7) | **AMBER** — D4 pass · D5 pass · D6 FAIL Medium [#8](https://github.com/abrilmesa/abrilmesa/issues/8) |
| Software | **AMBER** — S1 pass · S2 pass · S3 partial (LCP 1 of 4 runs > 2.5 s) Medium [#7](https://github.com/abrilmesa/abrilmesa/issues/7) | **AMBER** — S4 pass · S5 Critical [#2](https://github.com/abrilmesa/abrilmesa/issues/2) fixed in 465c0ec and verified · S6 pass · [#10](https://github.com/abrilmesa/abrilmesa/issues/10) Medium |
| AI | **RED** — AI1 pass (12/12 twice) · AI2 pass · AI3 FAIL High [#6](https://github.com/abrilmesa/abrilmesa/issues/6), Medium [#11](https://github.com/abrilmesa/abrilmesa/issues/11) | **AMBER** — AI4 pass · AI5 FAIL Medium [#12](https://github.com/abrilmesa/abrilmesa/issues/12) · AI6 pass |
| Agents | **RED** — AG1 pass · AG2 FAIL High [#4](https://github.com/abrilmesa/abrilmesa/issues/4) · AG3 FAIL Medium [#9](https://github.com/abrilmesa/abrilmesa/issues/9) | **RED** — AG4 FAIL High [#5](https://github.com/abrilmesa/abrilmesa/issues/5) · AG5 FAIL High [#3](https://github.com/abrilmesa/abrilmesa/issues/3) · AG6 partial (Medium) |

## Decision
**No-go.** There is no open critical issue (the only critical, #2, was fixed and verified on production today), but three boxes are red because of open high-severity failures in the AI quota and the n8n agent.

## Three priority fixes
1. [#6](https://github.com/abrilmesa/abrilmesa/issues/6) — shared rate limit and daily Groq quota on the public AI routes (today anyone can exhaust the free plan and the AI stops for every user).
2. [#3](https://github.com/abrilmesa/abrilmesa/issues/3) — least-privilege Supabase key for the n8n write (today it is the service-role secret that can read/write every table).
3. [#5](https://github.com/abrilmesa/abrilmesa/issues/5) — deterministic rule check in the n8n *Validate agent result* node, so a manipulated "ready" can never be saved as final.

## Full test sheet
- Data D1–D6: [https://github.com/abrilmesa/abrilmesa/tree/main/fashion-returns/evidence/session6-block01](https://github.com/abrilmesa/abrilmesa/tree/main/fashion-returns/evidence/session6-block01)
- Software S1–S6: [https://github.com/abrilmesa/abrilmesa/tree/main/fashion-returns/evidence/session6-block02](https://github.com/abrilmesa/abrilmesa/tree/main/fashion-returns/evidence/session6-block02)
- AI AI1–AI6: [https://github.com/abrilmesa/abrilmesa/tree/main/fashion-returns/evidence/session6-block03](https://github.com/abrilmesa/abrilmesa/tree/main/fashion-returns/evidence/session6-block03)
- Agents AG1–AG6: [https://github.com/abrilmesa/abrilmesa/tree/main/fashion-returns/evidence/session6-block04](https://github.com/abrilmesa/abrilmesa/tree/main/fashion-returns/evidence/session6-block04)

Classmate attack swap: not done (optional, needs a partner's agreement).
