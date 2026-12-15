# Session 1 · Block 03 · Exercise 06 · Alternative treatment (optional)

Supabase project: fashion-returns lab (RAW read-only, changes only in `silver`). Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#treatments

UNRESOLVED ISSUE: the 55 flagged lines (29 orders) whose quantity or discount cannot be corrected with evidence (see ex. 04).
SAME INPUT: silver.order_lines + raw.payments. SAME METRIC: line revenue by product category.

The two treatments:
- A (exclude): drop every order that has a flagged line from the metric.
- B (payment-anchored): keep clean lines; for flagged orders with a Captured payment, allocate the paid amount to their lines in proportion to |quantity| x unit_price. 5 flagged lines on non-Captured payments get 0 under both.

RESULTS (A → B, difference):
- Electronics: 93,503.20 → 98,943.55 (+5,440.35, +5.8 %)
- Home: 92,100.30 → 97,645.35 (+5,545.05, +6.0 %)
- Office: 41,324.05 → 44,014.35 (+2,690.30, +6.5 %)
- Wellness: 55,765.50 → 56,372.00 (+606.50, +1.1 %)
- Unknown product: 5,900.80 → 5,900.80 (0)
- TOTAL: 288,593.85 → 302,876.05 (+14,282.20, +4.9 %)

RECOMMENDATION: use B for revenue reporting and A for unit/price/discount analysis. B keeps cash that was actually collected and leaves the category ranking unchanged (Electronics > Home > Wellness > Office). A understates revenue by 4.9 % overall and by up to 6.5 % (Office). A is still right whenever quantity or discount must be trusted, because B does not repair those fields.

ASSUMPTIONS AND UNCERTAINTY: B assumes the payment amount is right and that the line mix (product, |quantity|, price) is right even when the sign or discount is wrong. The split across categories inside mixed orders is an estimate (bounded by the 14,282.20 gap), while the total is tied to cash. Both are views, and no SILVER row changes. A confirmed fix from the source system would replace both.

## Files
- `01-quality-treatments.png`
- `02-sql-two-treatments.png`
- `verify.sql`
