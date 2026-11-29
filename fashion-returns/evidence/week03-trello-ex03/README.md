# Week 3 · Exercise 3 — Turn a finding into a task (Trello)

App: https://abrilmesa-fashion-returns.vercel.app (Vercel project `abrilmesa-fashion-returns`).
Entry point: Products & sizes → Cropped Trousers · XL → **Create follow-up task →**
Direct view: https://abrilmesa-fashion-returns.vercel.app/#view=products&product=P012&size=XL

All data is synthetic (Fashion Returns foundation v1.1 + 1 audited practice edit from Exercise 2). No keys, tokens or the lab phrase appear in this repository.

## Checkpoint 1 · Connect and choose the task context

**Selected finding:** Cropped Trousers (P012) · size **XL**, Oct 2025–Sep 2026: unit return rate **46.67%** (21 returned / 45 sold, 40 sales lines). That is the highest size of the product (all sizes 33.07%), about double the overall rate (22.88%). Its fit-related share is *lower* (38.10%, 8 / 21) than the product's 45.67%, so the cause isn't obvious, which makes it worth investigating. It's a small group, so one or two returns move the rate noticeably; the card says so.

**Destination (own practice account):** board **Fashion Returns Lab** → list **Investigate** (list ID `6afcf64f6028d8d6aecb1d04`; IDs are not secrets). The destination is the *list*, fixed on the server; the board is its container; no card exists yet.

**Server-side access:**
- Trello app "Fashion Returns Lab" (no Power-Up capabilities; REST API only). API key + user token generated with `expiration=30days&scope=read,write`. The API secret is not used or stored.
- Vercel Production env: `TRELLO_API_KEY`, `TRELLO_TOKEN`, `TRELLO_LIST_ID` (+ existing `LAB_ACCESS_KEY`). Credentials are sent to Trello in an `Authorization: OAuth …` header from `/api/fashion-trello`, never to the browser.
- The browser sends only the lab phrase (timing-safe check; wrong/missing phrase → 401, no Trello call). The server rejects a create request whose `expected_list_id` differs from `TRELLO_LIST_ID`.

**Read-only connection check (live, 2026-11-29 02:14:21 UTC), "Check destination · no card created":**
"Trello accepted read-only requests for the token and the destination list. No card was created."

| Board | Destination list | List ID | Token expires | Token permissions |
|---|---|---|---|---|
| Fashion Returns Lab | Investigate | 6afcf64f6028d8d6aecb1d04 | 2026-12-29 02:00:29 UTC (30 days) | Board: read+write · Organization: read+write |

**Permission review:** the `read,write` scope covers what's needed (read the list, create one card), but Trello applies it to boards *and* workspaces (organization). The app only calls `GET /tokens/{token}`, `GET /lists/{id}` (+ board name), `GET /members/me/boards` (list discovery) and, later, `POST /cards` to the fixed list. It never edits workspaces. The token expires in 30 days; it can be revoked earlier in Trello → Settings → Applications.

**Setup issue fixed:** the first `TRELLO_LIST_ID` value contained a pasted leading tab, so the format check failed. The server now trims whitespace from Trello env values (commit `7db6ff2`).

Code: `api/fashion-trello.js`, `server-lib/fashion-trello.mjs` (commits `2052f06`, `7db6ff2`).

## Checkpoint 2 (optional) · Refine the follow-up task

**Source context** (verified in Supabase and in the app's generated draft, 2026-11-29): Cropped Trousers · XL, original sales Oct 2025–Sep 2026, eligible deliveries with a complete 30-day window: **46.67%** (21 / 45, 40 sales lines) vs 33.07% for the product (127 / 384) and 22.88% overall (1,660 / 7,256).

Reported reason groups, XL vs the other sizes of the same product:

| Group | XL | Other sizes |
|---|---|---|
| Fit | 38.1% (8/21) | 47.2% (50/106) |
| Preference | 28.6% (6/21) | 19.8% (21/106) |
| Quality | 28.6% (6/21) | 17.9% (19/106) |
| Expectations | 4.8% (1/21) | 13.2% (14/106) |
| Unknown | 0% (0/21) | 1.9% (2/106) |

**Not inferred:** no cause is claimed. Reasons are customer-selected clues; 45 sold units is a small group where one or two returns move the rate by several points. The higher Quality and Preference shares only decide *what to check first*.

**Bounded task:** for Cropped Trousers XL only, in this period, review the 21 returned units' reason details/comments, XL size-chart measurements vs other sizes, the product page and photos, and supplier/warehouse damage notes. Decide whether a specific issue explains the gap or it is small-sample variation.
**Suggested owner (role):** Trousers category / merchandising lead, with QA for the quality-related returns.
**Useful response (within 10 working days):** what was checked; finding (specific issue with evidence, or "no clear cause / small-sample variation"); recommended action with owner and target date.

The app now generates this draft automatically from the selected product × size, still editable before review.
