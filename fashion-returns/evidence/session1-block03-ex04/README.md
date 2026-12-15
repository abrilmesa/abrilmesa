# Session 1 · Block 03 · Exercise 04 · Ranges and anomalies

Supabase project: fashion-returns lab (RAW read-only, changes only in `silver`). Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#ranges

FIELD: order value = Σ qty x unit_price x (1 − discount_pct) per order, compared with payments.amount. I show a histogram before and after (bins of 100) on the quality page.

BEFORE (RAW, 600 orders): min −503.75, Q1 215, median 424.85, mean 475.54, Q3 705, p99 1,406.13, max 1,891.80. 29 orders are negative, which is impossible for a sale.

EXTREMES INSPECTED:
- quantity < 0: 30 lines / 18 orders (O00001–O00018). No order reconciles with its payment, not even using |quantity|. Implied quantities are non-integer (O00002 → 4.159), so there is no evidence for a correction. Flag negative_quantity.
- discount_pct > 1: 25 lines / 12 orders (O00018–O00029). Every bad value is exactly 1.5, which makes the line negative (O00024 = −503.75 while PAY00024 captured 1,007.50). Re-reading 1.5 as 0.15 or 0.015 reconciles 0/12 orders, and as 0 % only 5/12, so no single correction is proven. Flag discount_gt_1.
- High: O00045 = 1,891.80 was inflated by exact copies. After the dedup it is 945.90 = payment, so it is corrected by the duplicate rule.

AFTER (SILVER metric, 571 orders; 29 excluded): min 15.00, Q1 246.50, median 453.60, mean 505.42, Q3 720.00, p99 1,389.40, max 1,882.00, 0 negative.

KEPT EXTREME: O00199 = 1,882.00 is the largest order, above p99. It has 3 normal lines (P043 4 x 100.50, P031 5 x 148.00, P014 5 x 148.00, no discount), Store channel, 2026-03-14, and PAY00199 Captured for exactly 1,882.00. Big but proven, so it stays in every metric.

METRIC EXCLUSION ≠ DELETION: the 55 flagged lines are still in silver.order_lines (1,189 rows, 600 orders) with their raw values, flag and reason. Only the metric column line_value is NULL, so revenue-by-line excludes those 29 orders, while order counts, payments and customer analyses still include them. Nothing was deleted from RAW or SILVER.

## Files
- `01-quality-ranges.png`
- `02-sql-before-after-and-kept-extreme.png`
- `03-sql-flagged-lines-kept.png`
- `verify.sql`
