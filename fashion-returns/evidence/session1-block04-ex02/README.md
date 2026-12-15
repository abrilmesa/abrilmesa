# Session 1 · Block 04 · Exercise 02 · Building GOLD

Supabase migration `gold_block04_views` (15 Dec 2026), full SQL in `create_gold_views.sql`. Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#gold

WHAT I BUILT: schema `gold` with 4 VIEWS built only from SILVER (and RAW only for control counts). Views, not copies, so GOLD always reflects the current SILVER rules and there is nothing to refresh. RAW was not modified (still 2,702 rows in the 8 tables).

SOURCES, JOINS AND GRAIN:
- gold.fct_order_lines (1,189 rows, 1 per line_id): silver.order_lines LEFT JOIN silver.products USING (product_id). products.product_id is a PK → at most 1 match per line → no fan-out. LEFT JOIN keeps the 25 lines with an unknown product as category 'Unknown product'.
- gold.fct_orders (600 rows, 1 per order_id): silver.orders LEFT JOIN silver.customers (PK customer_id) LEFT JOIN silver.payments (checked 1:1 with orders in Block 02) LEFT JOIN lines. Lesson from Block 02 Ex03 (duplication caused by joins): lines are AGGREGATED to order grain first (count, Σ quantity, bool_or(flag), Σ copies removed, Σ clean value) and only then joined, so no order or payment amount is multiplied.
- gold.dq_checks (10 rows, 1 per check) and gold.contract_checks (8 rows): scalar sub-queries over RAW/SILVER/GOLD, no joins.

ACCESS: `revoke all on schema gold from anon, authenticated` and `revoke all on all tables in schema gold from anon, authenticated`. Verified: has_schema_privilege('anon','gold','USAGE') = false; the views' only grantee is postgres (screenshot 02). Same restriction as raw and silver.

VALIDATION AFTER EXECUTION:
- Contract checks: 8 / 8 pass on the first run (C1 600/600 keys, C2 1189/1189, C3 1189 + 12 = 1201, C4 280,654.40 = RAW, C5 0 mismatches of 527, C6 0 negatives, C7 0 regions outside domain, C8 0 orphan lines). No failed check to correct.
- Sample row: O00045 → 3 lines, dup_copies_removed 3, line_revenue 945.90 = payment 945.90, dq_issues "unparseable_date; duplicate_lines_removed". It is the order that was inflated to 1,891.80 by exact copies in RAW, so the sample shows the dedup carried into GOLD correctly.
- Order classification: 550 orders clean_for_metrics; 50 with an issue = 25 unknown customer + flagged line, 16 bad date only, 5 bad date + duplicates removed, 4 bad date + flagged line.

## Files
- `01-quality-gold-build.png`
- `02-sql-gold-views-access-sample.png`
- `create_gold_views.sql`
- `verify.sql`
