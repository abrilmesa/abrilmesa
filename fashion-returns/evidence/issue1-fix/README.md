# Issue #1 fix · per-cohort reconciliation against frozen foundation v1.1

Issue: https://github.com/abrilmesa/abrilmesa/issues/1 · Investigation reply: https://github.com/abrilmesa/abrilmesa/issues/1#issuecomment-7793627923
PR (separate, reviewed change): https://github.com/abrilmesa/abrilmesa/pull/14 · merged 2026-12-16 as `11ee42c` (fix commit `14d2a9b`).
All data is synthetic. No secret key, token or the lab phrase appears here (the Supabase publishable key in the tests is public by design).

## 1. Investigation (answers to the three questions in #1)
| Question | Answer |
|---|---|
| Can offsetting unaudited changes reach the RPC? | **Yes, the gap was real**, but only through privileged paths. `anon`/`authenticated`: no grants on `public.sales`. `service_role`: no UPDATE; writes only through the audited `fashion_update_units_sold_v1`. `postgres` (SQL editor, migrations, future imports): direct UPDATE, logged in `audit_log` since #8 but not blocked and not checked by `validate()`. The cache trigger rebuilds cohorts immediately. |
| Options | A. per-cohort audited deltas in `validate()` · B. per-cohort checksum against v1.1 · C. database-side check. Comparison table in the issue comment. |
| Recommendation | **A + B + C** (defence in depth). Trade-offs: a new foundation version must update the fingerprint and the frozen table in one reviewed change; the fingerprint is an integrity check (cyrb53), not a security control; same-cohort line swaps are invisible on screen and caught only by C. |

## 2. What changed
- **DB** `../../supabase/12-issue1-per-cohort-validation.sql` (migration `issue1_per_cohort_validation`): frozen `foundation_v11_sales` (6,229 lines / 7,257 units, edits reverted to the first `old_value`; RLS on, no API grants, statement trigger blocks any change). `fashion_dashboard_v1()` now also returns `practice_edits.by_cohort` (audited delta per month × product × size) and `practice_edits.unexplained_lines`.
- **Client** `../../model.js` `validate()` (still synchronous; used by the browser and by the AI/suggest servers): rejects if `unexplained_lines ≠ 0`/missing; if `by_cohort` is missing, has an unknown/duplicate key, a non-integer delta or does not sum to `eligible_units_delta`; and if *cohorts − audited deltas* (plus reasons) differ from `FOUNDATION_V11_FINGERPRINT`. The app then keeps the last validated screen (existing behaviour).

## 3. Results
| Check | Result | File |
|---|---|---|
| New tests (reproducer, wrong-cohort delta, unexplained lines, malformed `by_cohort`, offsetting reasons, legit audited edit accepted, fingerprint) | **13/13** | `issue1-per-cohort-tests.txt` |
| Reproducer `tests/offsetting-change.local.mjs` | **rejected** (was ACCEPTED on 2026-11-30, 12-01, 12-02) | `offsetting-change-after-fix.txt` |
| Edge cases | 7/7 | `edge-cases-after-fix.txt` |
| Other suites | ai-layer, ai-suggest all passed · Session 6 medium-fixes 18/18 · row-check 14/14 | — |
| DB tests (rolled back) | direct offsetting UPDATE as `postgres` → `unexplained_lines = 2`; audited function edit → 0; snapshot frozen; anon/service_role cannot read it | `db-tests.txt` |
| Fingerprint cross-check | md5 of canonical v1.1 rebuilt in SQL from the frozen table = md5 from live RPC − audited deltas (`f76dc155…`) | `db-tests.txt` |
| Vercel preview (PR) | loads; reproducer rejected in the browser | — |
| Production after merge | loads, "Connected to Supabase · foundation v1.1"; overall 22.88%, Cropped Trousers XS 32.56% (14/43), XL 46.67% (21/45) | `1-production-loads-xl-46.67.png`, `production-check.txt` |
| Production reproducer (deployed `/model.js`, in-memory copy) | live accepted · reproducer **rejected** · `unexplained_lines = 1` **rejected** | `2-production-reproducer-rejected.png` |
| End-to-end on production | **19/19** | `e2e-production.txt`, `e2e/` |

**Honest notes on the e2e run:** the first production run stopped at Route B with a script error (the same route passed when checked by hand and on the next run, so it was transient). The second run was 18/19: the keyboard test pressed Tab a fixed 6 times, but the records toolbar has since gained "Copy share link" and a focusable table region, so the first record ID is now the 7th stop. The test was changed to Tab until a record ID is focused (max 12); the third run passed 19/19 ("after 7×Tab"). This was a stale test, not an app regression.

Scripts: `screens.mjs` (production screenshots and in-page check), `../block04-ex04/e2e-test.mjs` (updated keyboard step).
