# Session 1 · Block 04 · Exercise 04 · Data quality dashboard on Vercel

Working URL (existing Vercel project from setup): https://abrilmesa-fashion-returns.vercel.app/quality/#dashboard — filter example: https://abrilmesa-fashion-returns.vercel.app/quality/?channel=Store#dashboard

WHAT IT IS: the landing/quality page from setup turned into a compact data-quality dashboard at the top of /quality/. Data = validated GOLD outputs (gold.fct_orders, gold.dq_checks, gold.contract_checks) exported to quality/gold_snapshot.json. Labeled on the page as a SNAPSHOT of 15 Dec 2026, not live.

CREDENTIALS: the browser never talks to the database. No Supabase URL, key or password is in the page or the repo; the JSON is a static export and the gold schema stays revoked for anon/authenticated.

FILTERS: channel (All / Online / Store / Partner) and customer region (4 regions + Unknown), plus Reset; the filter is kept in the URL (?channel=&region=) so a view can be shared and re-checked.

KPI TILES (each with its denominator): orders in filter · orders with ≥1 issue · still unresolved (bad date, flagged line or unknown customer) · clean for metrics · captured cash.

VIEWS:
1. Initial issues by type — RAW counts per check with their own denominator (e.g. 12 / 1,201 duplicate lines, 25 / 600 unparseable dates, 200 / 200 Store orders without store key).
2. Corrections — RAW → GOLD reconciliation: orders whose line value matches the payment, RAW 522 / 554 vs GOLD 527 / 554 (27 excluded from the metric, 0 mismatches); negative values RAW 29 → GOLD 0.
3. Unresolved issues by month — orders still unresolved per order_month, with a "No date" bucket for the 25 unparseable dates.
4. Contract checks C1–C8 (all pass) and 5. full dq_checks table (initial / corrected / unresolved per check).

VERIFIED AGAINST GOLD, SAME FILTER (channel = Store, region = All):
| Metric | Dashboard | GOLD SQL |
|---|---|---|
| Orders in filter | 200 | 200 |
| Orders with ≥1 issue | 17 | 17 |
| Still unresolved | 17 | 17 |
| Clean for metrics | 183 | 183 |
| Captured cash | 88,892.00 | 88,892.00 |
| Reconciles / Captured | 175 / 184 | 175 / 184 |
| Unknown customer / bad date / flagged | 9 / 8 / 10 | 9 / 8 / 10 |
Unfiltered (All): 600 orders, 50 with an issue, 550 clean, captured 280,654.40 = contract C4.

OPTIONAL TABLEAU EXTENSION: not done. It needs my own Tableau Desktop connected to Supabase over PostgreSQL with my database password, which I enter only in Tableau, plus my own screenshots of the model and dashboard. Status: pending, not attempted, so there are no Tableau values to compare yet.

## Files
- `01-vercel-dashboard-all.png`
- `02-vercel-dashboard-filter-store.png`
- `03-sql-gold-same-filter-store.png`
- `verify.sql`
