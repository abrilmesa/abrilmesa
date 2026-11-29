# Week 3 · Exercise 2 — Save a justified numeric change (Supabase)

App: https://abrilmesa-fashion-returns.vercel.app (Vercel project `abrilmesa-fashion-returns`, root directory `fashion-returns/`).
Entry point: Products & sizes → Cropped Trousers · XS → **Open record detail →**
Direct view: https://abrilmesa-fashion-returns.vercel.app/#view=products&product=P012&size=XS

All data is synthetic (Fashion Returns foundation v1.1). No keys, tokens or the lab phrase appear in this repository.

## Checkpoint 1 · Connect and select a numeric field

- **Field:** `public.sales.units_sold` (integer, `CHECK units_sold > 0`). **Record identity:** primary key `sale_line_id`.
- **Record:** `S006132`, Cropped Trousers (P012), size XS, order O03931 line 2, sold 2025-12-20, delivered 2025-12-22, $62.10 net unit price, 1 linked return.
- **Why it matters:** `units_sold` is the denominator of the headline KPI (unit return rate = returned ÷ sold × 100). It feeds the overview KPI, the monthly trend, the product ranking and the product × size heatmap. `sales_amount_usd = units_sold × net_unit_price_usd` held for all 6,229 lines, so the write updates both.
- **Protected path** (migration `practice_units_sold_writeback_v1`, SQL in `../../supabase/06-practice-writeback.sql`):
  - Audit table `practice_edits` (RLS on, no grants to `anon`/`authenticated`).
  - `fashion_sale_lines_v1`, `fashion_sale_line_v1`, `fashion_update_units_sold_v1`: `SECURITY DEFINER`, executable **only by `service_role`**. Verified: the publishable/anon key cannot read or write through them.
  - Browser → Vercel function `/api/fashion-record` (checks `LAB_ACCESS_KEY`, timing-safe) → Supabase REST with `SUPABASE_SECRET_KEY` (Vercel Production only). Without the phrase the endpoint returns 401 and makes no database call.
  - The existing public aggregate RPC `fashion_dashboard_v1` stays read-only.
- **Authorized read (live, 2026-11-17):** 37 sale lines for Cropped Trousers XS; S006132 `units_sold = 3`, revision 0.

## Checkpoint 2 · Explain the change and expected effect

- **Proposed:** 3 → 2.
- **Reason — clearly labeled synthetic practice scenario, not a real correction:** "Synthetic practice adjustment: order O03931 line 2 treated as double-scanned at packing (3 recorded, 2 shipped). Not a real correction; tests audited writeback." The unusual return rate is not the justification.
- **Validity:** new value is an integer ≥ max(1, linked returns), so returned units can't exceed sold units.

| Scope | Sold before → predicted | Rate before → predicted |
|---|---|---|
| Overview, all products | 7,257 → 7,256 | 22.87% → 22.88% |
| Trousers category | 2,435 → 2,434 | 28.25% → 28.27% |
| Cropped Trousers, all sizes | 385 → 384 | 32.99% → 33.07% |
| Cropped Trousers · XS | 44 → 43 | 31.82% → 32.56% |
| December 2025 monthly point | 933 → 932 | 22.29% → 22.32% |
| S006132 sales amount | $186.30 → $124.20 | – |

**Predicted unchanged:** returned units 1,660 · refunds $110,852.40 · fit share 50.84% · reason mix · 6,229 sales lines · all other products, sizes and months.

## Checkpoint 3 · Review and save

- Reviewed in the app before confirming: record `public.sales · S006132`, field `units_sold` (+ derived `sales_amount_usd`), 3 → 2, expected revision 0, reason, predicted-effect table. Cancel was available; **one** write was confirmed.
- **Validation:** integer from max(1, linked returns) to 20, must differ from current value; reason 10–500 characters.
- **Stale-edit guard:** the database function locks the row (`FOR UPDATE`) and saves only if `units_sold` is still the value read **and** the revision (count of logged edits) is unchanged. Otherwise it returns `conflict` with the latest record; nothing is overwritten and the app does not retry. Conflict and invalid paths were tested without writing (2026-11-17).
- **Saved result:** "Saved and dashboard re-read from Supabase. S006132: units_sold 3 → 2, revision 1."
  - `practice_edits.edit_id = 1`, old 3, new 2, label `synthetic practice adjustment`, `edited_at = 2026-11-29 01:31:09 UTC` (2026-11-28 20:31 New York).
  - `sales.S006132`: 2 units, `sales_amount_usd` $124.20.
- **Reconciliation:** `fashion_dashboard_v1` now also returns `practice_edits {edit_count, eligible_units_delta, …}`. `model.js validate()` still rejects any drift from foundation v1.1 **except** sold units equal to 7,257 + the audited delta (here −1, with `edit_count = 1`). Without this, the dashboard would have refused to load after the save.

## Checkpoint 4 · Verify persistence and affected calculations (no new write)

- **Fresh app read (after reload):** record dialog shows S006132 `units_sold = 2`, revision 1, "Last saved change: 3 → 2 … synthetic practice adjustment". The data-status line shows "Includes 1 logged synthetic practice edit: -1 sold units vs foundation v1.1". Heatmap Cropped Trousers · XS = 32.56% (14 / 43); overview KPI = 22.88% (1,660 / 7,256).
- **Independent read (Supabase SQL Editor, read-only, 2026-11-29 01:36 UTC):** `public.sales` S006132 → `units_sold = 2`, `sales_amount_usd = 124.20`; joined `practice_edits` → `edit_id 1`, old 3, new 2, label `synthetic practice adjustment`, `edited_at 2026-11-29 01:31:09.823835+00`. Total edits in the table: **1** (no repeated write). Eligible sold units: 7,256.
- **App and database match** on value (2), version (revision 1 = one logged edit) and time (01:31:09 UTC).
- **Same source scope:** eligible original-sale cohort, Oct 2025–Sep 2026, all filters as listed. Recomputed with the deployed `model.js` against the live RPC (`verification-checkpoint4.json`, 2026-11-29 01:43 UTC): overview 22.88%, Trousers 28.27%, Cropped Trousers 33.07%, Cropped Trousers · XS 32.56%, December 2025 22.32%; all match the Checkpoint 2 predictions.
- **Unchanged as predicted:** returned units 1,660; refunds $110,852.40; fit share 50.84%; 6,229 sales lines; Cropped Trousers XL 21 / 45 = 46.67%.

## Checkpoint 5 (optional) · Stale-edit conflict test

Labeled tests, 2026-11-29 01:47 UTC, calling the same guarded function the app uses (`fashion_update_units_sold_v1`). Each passes outdated expectations, so by design **none can write**:

| Test (labeled "STALE-EDIT TEST" in the reason) | Expected units / revision sent | Stored units / revision | Result |
|---|---|---|---|
| Replay of the original decision (read when units = 3, rev 0) | 3 / 0 | 2 / 1 | `conflict` + current record returned |
| Value matches, revision outdated (changed and changed back) | 2 / 0 | 2 / 1 | `conflict` |
| Revision matches, value outdated | 3 / 1 | 2 / 1 | `conflict` |

Afterwards: `practice_edits` still has **1** row and S006132 is still **2**. No extra write occurred.

**How detection works:** the function locks the row (`SELECT … FOR UPDATE`), then compares the stored `units_sold` **and** the revision (count of `practice_edits` for that line) with what the editor read. Any mismatch returns `{state: "conflict", current: <fresh record>}` before validation or `UPDATE`. Checking both fields catches the case where a value was changed and changed back (same value, newer revision).

**Recovery:** the server maps `conflict` to HTTP 409; the app replaces the stale form with the fresh record and says "Nothing was overwritten. Reconsider before proposing again." It never retries automatically, because the old reason and prediction were made against data that no longer exists. A person must reread, decide whether a change is still justified, and propose again with the new expected value and revision. The same UI flow was tested earlier against a local mock (second tab changed the record → "Conflict: S006132 changed since you read it (now units_sold = 3, revision 2). Nothing was overwritten.").

## Checkpoint 6 (optional) · Numeric edge cases

**Boundary:** `units_sold` must stay a whole number ≥ max(1, linked returns) and ≤ 20 (practice ceiling). Below the linked returns, returned > sold (rate > 100%); at 0, the denominator vanishes.

**A. Database guard: labeled test, transaction always rolled back (2026-11-29).** Called the real function with *correct* current expectations, so only validation could stop a write. The block ends with `RAISE EXCEPTION`, so everything is rolled back regardless:

| Labeled input | Result |
|---|---|
| S006132 new = 0 | `invalid`: "New units must be an integer from 1 to 20 and differ from 2." |
| S006132 new = −1 | `invalid` |
| S006132 new = 21 | `invalid` |
| S006132 new = 2 (same as current) | `invalid` (no-op edits are not logged) |
| S006132 reason "short" | `invalid` (reason 10–500 chars) |
| S004889 (3 sold, **2 linked returns**) new = 1 | `invalid`: "…integer from **2** to 20…" (prevents returned > sold) |
| Direct `UPDATE sales SET units_sold = 0` (bypassing the function) | rejected by table constraint `sales_check1` (`units_sold > 0`) |

After rollback: `practice_edits` = 1 row, S006132 = 2, S004889 = 3. Live data unchanged.

**B. App calculation and validation: local test** (`../../tests/edge-cases.local.mjs`; reads the public aggregate once, edits an in-memory copy only):

1. Zero denominator → `rate = null`, displayed **"N/A"** (not 0% or Infinity).
2. Cohort with returned > sold → load rejected ("Inconsistent cohort counts.").
3. Negative sold → rejected. 4. Fractional units → rejected.
5. Sold changed without an audited edit → rejected ("Data does not reconcile to frozen foundation v1.1…").
6. Audited delta reported with `edit_count = 0` → rejected.
7. Live data (1 audited edit, −1 sold) → accepted, 1,660 / 7,256 = 22.88%.

**Decision:** keep the three layers (UI hint/min, database function, table CHECK). The minimum follows each line's linked returns, so the dashboard can never show a rate above 100% from an edit, and a zero denominator renders N/A.

## Predicted vs actual (live)

See `verification-results.json`: every prediction matched (`allPredictionsMatched: true`), and the unchanged figures (1,660 returned, $110,852.40 refunds, 50.84% fit share, 6,229 lines, Cropped Trousers XL 21/45 = 46.67%) were confirmed unchanged.

## Notes

- The Supabase free tier pauses after ~7 days without activity. It was paused on 2026-11-28 and restored before the save; while paused, the live app cannot load data.
- Code: commits `dc2a9a1` (record path) and `2052f06` (reconciliation with audited edits).
