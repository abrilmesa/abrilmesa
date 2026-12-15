# Session 1 · Block 03 · Exercise 05 · Bias across segments (optional)

Supabase project: fashion-returns lab (RAW read-only, changes only in `silver`). Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#bias

RULE BY SEGMENT: an order is "affected" if it has ≥1 flagged line (negative_quantity / discount_gt_1) OR an unparseable order_date. Denominator = all 600 orders in silver.orders. Region comes from silver.customers after the region mapping. Orders whose customer does not exist (C9000–C9024) are kept as "Unknown", not dropped.

CUSTOMER REGION (affected / orders = rate):
- Unknown 25/25 = 100 %
- West 7/112 = 6.3 %
- South 7/122 = 5.7 %
- Midwest 4/118 = 3.4 %
- Northeast 7/223 = 3.1 %

CHANNEL:
- Partner 17/200 = 8.5 %
- Store 17/200 = 8.5 %
- Online 16/200 = 8.0 %

TOTAL: 50/600 = 8.3 %. By id block: O00001–O00050 50/50 = 100 %, O00051–O00600 0/550 = 0 %.

READING: the channel rates are flat, so a channel comparison is barely biased. Region is not: the Unknown segment is entirely affected (all 25 have line anomalies), so a revenue-by-region view that excludes flagged lines loses the Unknown segment almost completely. Known regions sit at 3–6 %, mostly from bad dates.

TESTABLE HYPOTHESIS (association, not causation): the issues come from one early load batch (the first 50 order ids), not from a region or channel. Test: in the next extract, the defects should again concentrate in one id/load range, and rates by region on O00051+ only should all be 0 %. If issues appear spread across ids, the hypothesis is rejected. With only 25 Unknown orders, the 100 % rate is very uncertain.

## Files
- `01-quality-bias.png`
- `02-sql-rates-by-segment.png`
- `verify.sql`
