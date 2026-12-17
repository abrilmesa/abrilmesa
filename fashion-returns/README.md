# Fashion Returns Analytics

An analytics app that explains **why a fictional fashion brand's products are returned**. You can trace a return rate from the headline KPI down to individual sales lines and return records. Around the dashboard are AI explanations, a chat over the data, actions (email, Trello, GitHub) and an n8n agent.

Built for the IE NYC Data Visualization Lab (Sessions 1–6). **All data is synthetic** (frozen foundation v1.1, seed 20261110).

**Live app:** https://abrilmesa-fashion-returns.vercel.app

| Page | What it shows |
|---|---|
| [`/`](https://abrilmesa-fashion-returns.vercel.app) | Dashboard: Overview → Products & sizes → Return reasons → Price & discount → Return records |
| [`/quality/`](https://abrilmesa-fashion-returns.vercel.app/quality/) | Session 1: RAW → SILVER → GOLD data quality dashboard |
| [`/agents/`](https://abrilmesa-fashion-returns.vercel.app/agents/) | Session 5: n8n agent that checks a return record, decides, saves it to Supabase and reads it back (needs the lab access phrase) |

## Headline numbers (Oct 2025 – Sep 2026 sales cohorts)

| KPI | Value |
|---|---|
| Unit return rate | **22.88%** (1,660 / 7,256 sold units) |
| Returned units | 1,660 |
| Refunded amount | $110,852.40 (product refunds, not profit loss) |
| Fit-related share | 50.84% (844 / 1,660) |
| Reconciliation example | Cropped Trousers XL: 21 / 45 = 46.67%. Dashboard and all 40 underlying sales lines agree. |

The sold-unit denominator is 7,256, not 7,257, because of one audited practice edit from Session 3 (−1 sold unit). It is logged and shown on screen.

## What it does, by session

| Session | Built | Evidence |
|---|---|---|
| 1 · Data preparation | RAW import (8 tables, 2,702 rows) → SILVER corrections → GOLD views and contract checks C1–C8 → `/quality/` dashboard | `evidence/session1-*` |
| 2 · Visualization | Three-level app: overview, product/size and reason diagnosis, price bands, record explorer, findings, what-if, share link and export | `evidence/block02-*` … `block05-*`, `design/` |
| 3 · Dashboards to action | Email (Resend), a justified numeric change saved to Supabase, Trello card, GitHub issue | `evidence/week03-*` |
| 4 · Embedding AI | "Explain this value", "Ask your data" chat (Groq) with number checking, and AI suggestions that you approve | `evidence/week04-*` |
| 5 · Agents | n8n hello-world, agent with a reference file (`agents/guide.md`), decision routing, Supabase write and read-back | `evidence/session5-*`, `n8n/` |
| 6 · Production | Audit of data, API, AI and agents → NO-GO → fixes → GO. Issues #1–#13 are closed. | `evidence/session6-*`, `evidence/issue1-fix` |
| Design | Editorial redesign "The Analytics Edit", favicon and share card | `evidence/redesign-editorial` |

The full list of evidence folders is in [`evidence/README.md`](evidence/README.md).

## Architecture

```
Browser (static HTML/CSS/JS, strict CSP)
  ├─ Supabase RPC (publishable key, read-only functions; base tables protected by RLS)
  └─ /api/* Vercel functions ── Groq (AI) · Resend (email) · Trello · GitHub · n8n · Supabase (secret key)
                                 rate limits + daily AI token budget, lab access phrase on agent routes
```

- **Frontend:** `index.html`, `app.js` (views and SVG charts), `model.js` (metrics and validation), `styles.css`. No build step and no framework.
- **Validation:** returns are aggregated per sales line before joining to sales, so multi-return lines can't inflate sold units. Ratios are always recomputed from numerators and denominators. On load, `model.js` checks every cohort against the frozen v1.1 fingerprint, and any unaudited change is rejected (issue #1).
- **Server:** `api/` (thin handlers) and `server-lib/` (logic). Secrets live only in Vercel environment variables, never in the repo or the browser.
- **Database:** SQL migrations in `supabase/` (05 read API → 12 per-cohort validation).
- **Security headers:** `vercel.json` sets a strict CSP and security headers, and returns 404 for `/server-lib`, `/supabase`, `/n8n`, `/tests`, `/tools` and `/evidence` on the website.

### Environment variables (names only; values live in Vercel)

| Area | Variables |
|---|---|
| Supabase | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` |
| AI | `GROQ_API_KEY`, `GROQ_MODEL`, `AI_DAILY_TOKENS`, `AI_PER_MINUTE`, `AI_PER_DAY_CLIENT` |
| Actions | `RESEND_API_KEY`, `LAB_EMAIL_TO`, `TRELLO_API_KEY`, `TRELLO_TOKEN`, `TRELLO_LIST_ID`, `GITHUB_TOKEN`, `GITHUB_REPO` |
| Agents | `N8N_HELLO_URL`, `N8N_HELLO_SECRET`, `N8N_CHECK_URL`, `LAB_ACCESS_KEY` |

## Run locally

```bash
cd fashion-returns && node tools/local-dev.mjs
```

This serves the app on port 4320 (or `PORT`) and routes `/api/fashion-ai` locally. For the static pages only, `python3 -m http.server 4318` is enough. Without `/api`, AI suggestions show "The rule check failed."

## Tests

| Test | Command | Result |
|---|---|---|
| End-to-end browser test | `node evidence/block04-ex04/e2e-test.mjs <baseUrl> <outDir>` | 19/19 in production. Covers routes, back/reset, reconciliation, empty/error/retry states, keyboard and focus, no horizontal scroll at 390px. |
| Unit tests with mocked services | `node tests/<name>.local.mjs` | `ai-layer`, `ai-suggest`, `edge-cases`, `issue1-per-cohort` (13/13), `offsetting-change`, `trello-uncertain` |

## Repository map

```
fashion-returns/
├─ index.html · app.js · model.js · styles.css · theme-pages.css · config.js
├─ agents/      Session 5 agent page + reference guide
├─ quality/     Session 1 data quality dashboard (static GOLD snapshot)
├─ api/         Vercel functions        server-lib/  server logic
├─ supabase/    SQL migrations          n8n/         workflow exports
├─ tests/       offline unit tests      tools/       local dev server
├─ fonts/       self-hosted Inter + Instrument Serif (OFL)
├─ design/      wireframes and redesign options
└─ evidence/    one folder per exercise (see evidence/README.md)
```
