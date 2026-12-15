# Session 1 · Block 05 · Exercise 06 · Technical defense

Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#b5-defense · Dashboard: https://abrilmesa-fashion-returns.vercel.app/quality/#dashboard
Every number below was re-checked in one query (screenshot 02).

TWO-MINUTE EXPLANATION

1. What you can trust (30 s)
- Captured cash is 280,654.40, identical in RAW, SILVER and GOLD.
- All 600 orders and 600 payments are kept.
- For the 527 clean Captured orders, line revenue equals the payment to the cent (contract check C5: 0 mismatches).
- All 8 GOLD contract checks pass.
- Channel comparisons are fair: the issue rate is flat (Online 8.0 %, Partner 8.5 %, Store 8.5 %).

2. What I changed and why (40 s)
- Only provable corrections changed stored data: 12 exact duplicate line copies removed (and logged), 24 region and 20 category spelling variants mapped.
- Everything else is kept and flagged, not deleted:
  - 55 lines with quantity −1 or discount 1.5 are left out of line revenue only;
  - 25 unparseable dates stay NULL;
  - 25 orders with unknown customers are labeled 'Unknown';
  - store attribution for 200 Store orders is quarantined.
- GOLD is a set of views with contract checks and no public (anon) access.
- The dashboard is a labeled snapshot with no credentials in the browser.

3. What is still unresolved (30 s)
- 50 orders carry an unresolved issue, all in O00001–O00050, so they point to one early load.
- 25 lines have an unknown product.
- 20 customers have no signup date, all in one id block.
- The meaning of discount 1.5 and quantity −1 needs a business answer (Ex01).

4. The limitation that would change a business decision (20 s)
- Store-level performance cannot be reported: orders have no store_id, and in Midwest and Northeast every candidate site is a Distribution centre. Any decision to invest in, compare or close a store is not supported by this data.
- Next step: request store_id / POS location from the source system, then re-run the quarantine check (200 orders should drop to 0) and the region join test (no fan-out).

WHAT I DID NOT CLAIM: no causes for the anomalies, no store revenue, no corrected values for the flagged lines. Those stay open until the source owners answer.

## Files
- `01-quality-technical-defense.png`
- `02-sql-facts-behind-defense.png`
- `verify.sql`
