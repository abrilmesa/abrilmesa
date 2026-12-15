# Session 1 · Block 05 · Exercise 02 · Schema change

Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#b5-schema

SIMULATION: field payments.amount is renamed to amount_usd, and a new column currency is added. The change is made only in session-temporary objects (pg_temp: a temp view and a temp table), which disappear when the SQL session ends. raw.payments, SILVER, GOLD and the published dashboard were not changed: raw.payments still has its `amount` column (checked in the same run).

DEPENDENCIES (information_schema.view_column_usage):
- gold.fct_orders reads silver.payments.amount. That feeds payment_amount / captured_amount, which feed the dashboard KPI "Captured cash" and view 2 (reconciliation).
- gold.contract_checks C4 reads raw.payments.amount.
- The SILVER payments table is rebuilt from raw.payments with amount::numeric.

WHAT BREAKS:
1. Rebuild / C4 against the renamed copy: `ERROR 42703: column "amount" does not exist`. This is a loud failure, and nothing is published (screenshot 03).
2. Surprise: an EXISTING view over a table whose column is renamed keeps working. It still returns 280,654.40, because Postgres rewrites the view definition to `sum((amount_usd)::numeric)` without telling anyone (screenshot 04). A rename is therefore not always caught by a failure.
3. The added column `currency` is ignored by every query. If EUR rows arrived, they would be summed with USD and contract C4 would still pass, because both sides read the same column. This is the most dangerous case: silent and wrong.

EARLY DETECTION: a schema-contract check run before each load. It compares the expected column list of each source table with information_schema.columns:
- a missing expected column → FAIL → stop the load;
- an unexpected new column → WARN → a human decides whether the contract (and rules like currency handling) must change.
Results (screenshot 02):
- raw.payments: 6 ok, verdict PASS.
- payments_test: 5 ok; missing `amount` (FAIL); unexpected `amount_usd`, `currency` (WARN); verdict STOP LOAD.

## Files
- `01-quality-schema-change.png`
- `02-sql-schema-contract-check.png`
- `03-sql-renamed-column-breaks-load.png`
- `04-sql-existing-view-follows-rename.png`
- `verify.sql`
