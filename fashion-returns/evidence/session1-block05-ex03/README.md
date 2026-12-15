# Session 1 · Block 05 · Exercise 03 · Rules by segment

Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#b5-segment

RULE: signup_date_missing (Block 03 completeness rule).
- Grain: customer.
- Groups: Northeast vs West (region after the SILVER region mapping).
- Identical definition and denominator for both groups: all customers of that region in silver.customers.

RESULT (missing / customers = rate):
- Northeast: 5 / 55 = 9.1 %
- West: 5 / 31 = 16.1 %
On the surface, West looks almost twice as bad.

HYPOTHESIS: the gap is not regional; it is an artifact of the denominator.
- Missing signup dates sit in one id block: C0025–C0044 is 20/20 = 100 %, every other id is 0/130 = 0 %.
- Within that block they rotate through the regions, 5 per region.
- Northeast looks better only because its denominator includes the 24 mapped spelling variants (C0001–C0024: "North East", "N. East", …). All 24 have a signup date: 0/24.

CHECK THAT COULD DISPROVE IT: compare on the same basis, original spellings only.
- Northeast (unchanged): 5 / 31 = 16.1 %
- West: 5 / 31 = 16.1 %
The rates are identical, so the hypothesis survives this test. In the next extract, it is rejected if missing dates appear outside a single id block, or if the region rates still differ after the variants are excluded.

WHY IT MATTERS: a "West has worse data" conclusion would have been wrong. Before comparing segment rates, check whether a cleaning rule (here, the region mapping) changed one group's denominator.

## Files
- `01-quality-rules-by-segment.png`
- `02-sql-rates-and-challenge.png`
- `verify.sql`
