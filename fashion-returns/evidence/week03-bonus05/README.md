# Week 3 · Bonus 05 · Challenge 1: contextual action design

**Audience:** a merchandising / category manager (not technical) looking at one product × size.
**Where:** Products & sizes → "Evidence selection prepared" (e.g. Cropped Trousers XL).

**Before** (`screenshots/1-before.png`): five buttons in one row with system names ("Open record detail", "Create follow-up task", "Report technical issue"). The selection scope and the rate were not next to the buttons, and nothing said what each button would change or where.

**After** (`screenshots/2-after.png`, deployed): a grouped "Actions for this selection" list.
- A scope line ("Acting on: Cropped Trousers · Size XL · Oct 2025–Sep 2026 · 46.67% (21 / 45)").
- Task-language labels, each with its destination and consequence: Trello creates 1 card; Supabase may change 1 number (logged); GitHub opens 1 issue for developers; Download stays on this device.
- When only a product is selected, the follow-up actions are hidden with a note to choose a size.

Unchanged: the same handlers, dialogs, editable drafts, review step, confirmation, lab phrase and server-side checks. Design change only; no card, issue, email or write was made.

---

# Challenge 2: extension to another scenario (DESIGN ONLY, not implemented)

**Scenario:** "Refund review." Same project and data, a second record type: the **return** (instead of the sale line), for a returns/finance analyst checking refunds.

**Verified today (read-only SQL, 2026-12-01):** `public.returns` has 1,660 rows / 1,660 distinct `return_id`; 1,660 returned units; refunds $110,852.40; **0** rows where `refund_usd ≠ returned_units × net_unit_price_usd`. Cropped Trousers XL: 21 returns, $1,421.40 (matches the app's KPI).

| Element | Design |
|---|---|
| Record identity | `return_id` (PK), linked to `sale_line_id` → variant → product/size |
| Numeric field | `refund_usd` (numeric, 2 decimals) |
| Validity rule | 0 ≤ refund ≤ returned_units × net_unit_price_usd (no refund above what was paid) |
| Calculations affected | Refunded amount KPI, refunds per product/size. **Not** the unit return rate (units unchanged) |
| Action context | Products & sizes → selected size → "Review refunds" next to the Refunded amount KPI |
| Protected path | Same pattern as Ex2: new `fashion_update_refund_v1` (service_role only, row lock, expected value + revision, audit table), Vercel function + lab phrase |
| Follow-up actions | Trello card for finance if a refund looks wrong; GitHub issue only if the app itself is wrong |
| Reconciliation | `validate()` would need an audited refund delta (like the sold-units delta) |

**Status:** design only. No table, function, endpoint, UI or write was created. The existing four actions and the data are unchanged.

---

# Challenge 3: context consistency (trace of the saved change S006132 3 → 2)

Live re-read 2026-12-01 (deployed `model.js` + public RPC; 1 audited edit, delta −1):

| Display (should update) | Before edit | Now (live) |
|---|---|---|
| Overview KPI | 22.87% (1,660 / 7,257) | 22.88% (1,660 / 7,256) |
| Cropped Trousers · XS (heatmap) | 31.82% (14 / 44) | 32.56% (14 / 43) |
| Cropped Trousers, all sizes | 32.99% (127 / 385) | 33.07% (127 / 384) |
| December 2025 trend point | 22.29% | 22.32% (208 / 932) |
| Data status line | – | "Includes 1 logged synthetic practice edit: −1 sold units" |
| Cropped Trousers · XL (not touched) | 46.67% (21 / 45) | 46.67% (21 / 45) |

New action previews (email / Trello / GitHub drafts) are built from the current data when opened, so they show 22.88% and 33.07%.

| Historical snapshot (must NOT change) | Created | Figures it holds | Matches live? |
|---|---|---|---|
| Ex2 Checkpoint 2 prediction | before edit | 22.87% → 22.88% predicted | historical by design |
| Trello card 3DNvpBU4 | 2026-11-29 02:27 UTC (after edit) | 46.67%, 33.07%, 22.88% | yes |
| GitHub issue #1 | 2026-11-30 (after edit) | 22.88%, 46.67%, 1 edit | yes |
| Email (Resend) | 2026-12-01 00:04 UTC (after edit) | 22.88% (1,660 / 7,256) | yes |

No external object is updated automatically (no sync/update calls exist). If data changes later, each snapshot keeps its date and a link to the live view; a correction would be a new, reviewed message/comment.

**Stale-context risk found (not fixed):** the email draft uses the snapshot taken when the KPI menu opened. If "Refresh data" changes the figures while the dialog is open, the draft would keep the old figures. Mitigation today: the review screen shows the exact figures before confirming; proposed fix: compare the snapshot with the current data at review and ask to regenerate.

---

# Challenge 4: recovery from an uncertain result (Trello create)

**Problem:** after a timeout or a 5xx *after* the create request was sent, the server said "Trello did not create the card", which could be false: Trello may have created it before the error.

**Change (deployed, commit below):**
- `server-lib/fashion-trello.mjs`: the server records whether the POST was sent. A failure before the POST, or a clear 4xx refusal → `failed` (cardCreated false). A timeout, network error or 5xx after sending → `unknown` (cardCreated null, HTTP 504), keeping the `requestId`.
- New read-only `check_request` operation: searches the list for the request marker and returns `verified_created` or `verified_not_created`. It never creates anything and needs the lab phrase.
- App: on `unknown` (or a browser timeout) it shows the request ID, the four states, and "Check Trello for this request · creates nothing". Only after `verified_not_created` does it enable "Retry with the same request ID". There is no automatic retry; the server's marker check still prevents a duplicate.

**Labeled local test** `../../tests/trello-uncertain.local.mjs` (mock fetch, fake credentials, no real Trello call): 10/10 PASS. Screenshots `3-uncertain-test.png`, `4-uncertain-ui.png` (local UI preview). The real card 3DNvpBU4 was not touched and no extra card was created.
