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
