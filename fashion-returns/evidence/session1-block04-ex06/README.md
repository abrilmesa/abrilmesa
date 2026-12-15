# Session 1 · Block 04 · Exercise 06 · New data test batch

Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#newbatch

TEST BATCH: TEST-2026-12-15, 11 clearly labeled synthetic records (T1–T11): 1 customer, 2 orders, 7 lines + 1 non-numeric line. IDs are outside the real ranges (C0151, O90001/O90002, L9000xx) so they can never be confused with real data.

ISOLATION: the batch lives only inside a read-only query (CTE). It is UNIONed with RAW inside the query and the same SILVER rules are re-applied there. Nothing is inserted into raw, silver or gold; RAW still has 1,201 lines after the test.

RESULTS PER RECORD:
- Caught: T5 exact duplicate of L900001 → removed (copies 2 → 1). T6 quantity −3 → negative_quantity. T7 discount 1.5 → discount_gt_1. T8 product P999 → product_known = false ('Unknown product'). T3 O90002 → unknown customer C9999 and date 'tomorrow' → unparseable (date NULL).
- Flagged but weak: T1 region 'Nort East' → region_rule unresolved, but in GOLD it shows as 'Unknown', the same label as orphan customers.
- Not caught: T9 line for missing order O99999 passes SILVER silently (only GOLD contract check C8 would fail). T3 channel 'Kiosk' passes (no channel domain rule). T10 near-duplicate with a new line_id passes (by design: legitimate repeat purchases look the same).
- Breaks the pipeline: T11 quantity 'two' → `quantity::int` fails the whole build: ERROR 22P02 invalid input syntax for type integer: "two".

BEFORE → AFTER (RAW only vs RAW + batch, same rules):
| Check | Before | After |
|---|---|---|
| Exact duplicate copies removed | 12 | 13 |
| negative_quantity lines | 30 | 31 |
| discount_gt_1 lines | 25 | 26 |
| Unknown product lines | 25 | 26 |
| Unknown customer orders | 25 | 26 |
| Unparseable dates | 25 | 26 |
| Region unresolved | 0 | 1 |
| Lines without parent order (no rule) | 0 | 1 |
| Channel outside domain (no rule) | 0 | 1 |

LIMITATION: the SILVER rules assume well-typed numbers. One non-numeric quantity stops the whole SILVER build instead of quarantining one row. Fix for the next iteration: cast with a guard (`case when quantity ~ '^-?\d+$' then quantity::int end`) plus a non_numeric_quantity flag. Also add a channel domain rule and an orphan-line flag in SILVER, so T3 and T9 are caught before GOLD.

## Files
- `01-quality-new-batch.png`
- `02-sql-test-batch-results.png`
- `03-sql-limitation-non-numeric-quantity.png`
- `verify.sql`
