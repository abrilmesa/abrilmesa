# Session 1 · Block 03 · Exercise 02 · Duplicates or legitimate repeated events?

Supabase project: fashion-returns lab (RAW read-only, changes only in `silver`). Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#duplicates

RULE (deterministic, SILVER only): a line is an accidental copy only when every column is identical, including line_id. silver.order_lines keeps exactly one row per (line_id, order_id, product_id, quantity, unit_price, discount_pct) with GROUP BY on all columns, so the kept row is the same whatever the load order, and stores copies_in_raw. Every removed copy is logged in silver.removed_duplicate_lines with a reason. RAW is untouched. A different line_id is never merged.

THREE PATTERNS COMPARED (each tested against payments.amount; an order "reconciles" when sum of qty x price x (1 - discount) = payment, ±0.01):
- Exact copies: 12 rows, orders O00043–O00047. With both copies 0/5 orders reconcile; with one copy 5/5 do. Accidental, so keep 1 and log 12.
- Repeated business key (same order + product, different line_id): 12 pairs. 9 Captured orders reconcile ONLY when both lines count. 2 are Pending with amount 0, and O00001 has quantity −1, so those 3 cannot be tested. Legitimate, so retain.
- Similar events (same customer + same order_date, different order_id): 8 pairs, 0 with the same amount, each with its own payment. Separate purchases, so retain.

BEFORE → AFTER (RAW → SILVER):
- Lines: 1,201 → 1,189 (−12)
- Units: 3,488 → 3,459 (−29)
- Line value: 285,324.05 → 282,381.65 (−2,942.40)
- Duplicated orders reconciling: 0/5 → 5/5
- Clean Captured orders reconciling: 527/527 both before and after (nothing legitimate was lost)

RETAINED BORDERLINE CASE: O00434. L000850 and L000851 are identical (P002, 1 x 34.00, no discount); only the line_id differs. PAY00434 is Captured for 68.00 = 2 x 34.00, so the customer paid for two units and both lines stay. A "same order + product" rule would have deleted a real unit and broken a correct order.

## Files
- `01-quality-duplicates.png`
- `02-sql-before-after-counts.png`
- `03-sql-borderline-O00434.png`
- `verify.sql`
