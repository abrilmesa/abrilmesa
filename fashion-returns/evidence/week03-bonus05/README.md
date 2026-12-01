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
