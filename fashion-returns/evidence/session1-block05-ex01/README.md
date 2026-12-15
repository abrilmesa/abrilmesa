# Session 1 · Block 05 · Exercise 01 · Ambiguous cases

Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#b5-ambiguous

Three anomalies from earlier checks that the data alone cannot resolve. All three keep their RAW value and a flag. Nothing is guessed, and every temporary rule can be reversed without reloading.

1) discount_pct = 1.5
- Affected data: 25 lines in 12 orders (O00018–O00029). 11 payments are Captured and 1 Pending.
- Evidence: every bad value is exactly 1.5, which makes the line value negative. Re-reading 1.5 as 0.15 or 0.015 matches 0 of 12 payments; reading it as 0 % matches only 5 of 12. No single correction is proven.
- Plausible explanations: 15 % typed as 1.5; a "1.5 %" field stored in another unit; a fixed promo code written into the wrong column.
- Business question: what does discount_pct mean in the source POS / promotion system, and can a discount exceed 100 %?
- Temporary rule: keep the raw value and flag discount_gt_1. line_value is NULL, so the line is out of line revenue only; cash is still counted from payments.
- Evidence for a final decision: the promotion master or POS export for these 12 orders.

2) quantity = −1
- Affected data: 30 lines in 18 orders (O00001–O00018). 17 payments are Captured and 1 Pending.
- Evidence: every value is −1, and no order reconciles with its payment, even using |quantity|. Only 1 of the 18 orders has a return (5.6 %). That is the same as the base rate of 35/600 (5.8 %), so these lines are not booked returns.
- Plausible explanations: sign error; a cancellation/void line; a manual adjustment line.
- Business question: are returns or voids ever recorded as negative order lines, or only in the returns table?
- Temporary rule: keep the line and flag negative_quantity; exclude it from units and line revenue only.
- Evidence for a final decision: the order-entry rules and the original order documents for the 18 orders.

3) Unknown customer_id
- Affected data: 25 orders (O00001–O00025) with ids C9000–C9024, all distinct. The customer master only has C0001–C0150.
- Evidence: 24 payments are Captured, totalling 12,868.40. All 25 orders also contain a flagged line, and 1 has a return.
- Plausible explanations: guest checkout; customers deleted for privacy; a second customer master; test orders left in production.
- Business question: does the business allow orders without a registered customer, and is C9xxx a known id range?
- Temporary rule: keep the orders and the cash, set customer_region to 'Unknown', and never assign a region by guessing.
- Evidence for a final decision: confirmation of the C9xxx range from the CRM / identity team.

Common principle: a flag plus NULL in a single metric column preserves the uncertainty. When the business answers, only the rule changes; the SILVER rows are already there with their raw values.

## Files
- `01-quality-ambiguous-cases.png`
- `02-sql-ambiguous-evidence.png`
- `verify.sql`
