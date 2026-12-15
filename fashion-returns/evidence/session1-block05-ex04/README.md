# Session 1 · Block 05 · Exercise 04 · Data quality alert

Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#b5-alert

MEASURE: share of orders with an unresolved issue. An order counts if it has an unparseable date, a flagged line or an unknown customer; this is the dashboard KPI "Still unresolved".
- Source: gold.fct_orders.
- Denominator: orders in the load batch.
- Level: per load batch. There is no load timestamp in the data, so batches are simulated as blocks of 100 order ids.

THRESHOLDS: PASS ≤ 2 % · WARN > 2 % · FAIL > 5 % (alert).
- Why these levels: clean batches run at 0 %. 2 % (2 orders in 100) is already unusual, and above 5 % the channel KPIs on the dashboard visibly move.

ZERO / SMALL DATA:
- 0 eligible orders → status NO DATA (alert). It is never reported as "0 % = pass", because an empty load is itself a pipeline problem.
- Fewer than 20 orders → INSUFFICIENT: report counts only, no rate.

TEST CASES (screenshot 02):
- Failing case: B01 (O00001–O00100) has 50 unresolved of 100 = 50.0 % → FAIL, alert.
- Normal cases: B02–B06 (O00101–O00600) have 0 of 100 each = 0.0 % → PASS.
- Zero-data case: B07 is a simulated empty load, 0 of 0 → rate NULL → NO DATA, alert.

DRAFT ALERT MESSAGE (not sent; no real notification):
"[DQ ALERT · FAIL] Load B01 (O00001–O00100): 50 of 100 orders (50.0 %) have an unresolved issue — threshold 5 %. Causes: 29 orders with a flagged line, 25 unknown customers, 25 unparseable dates (an order can have several). Next action: keep B01 out of the GOLD refresh, publish the dashboard with B01 marked as excluded, and send the 50 order ids (gold.fct_orders where dq_issues is not null) to the source-system owner."

## Files
- `01-quality-alert.png`
- `02-sql-alert-pass-fail-nodata.png`
- `verify.sql`
