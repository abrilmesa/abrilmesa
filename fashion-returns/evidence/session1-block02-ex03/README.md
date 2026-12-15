# Session 1 · Block 02 · Exercise 03 — Duplication caused by joins

**Measure:** `payments.amount` · **Filter (identical in every step):** `status = 'Captured'` · **Conversion:** `amount::numeric`.
Read-only SELECTs on the Supabase `raw` schema, 15 Dec 2026. RAW is not modified.

| Step | Rows | Distinct orders | Total amount |
|---|---:|---:|---:|
| A · payments only (baseline, order grain) | 554 | 554 | 280,654.40 |
| B · `JOIN raw.order_lines USING (order_id)` | **1,101** | 554 | **646,297.15** |
| C · join to lines aggregated per order first | 554 | 554 | 280,654.40 |

Inflation: **+365,642.75 (×2.30)**, while the order count stays at 554.

## Repeated key: O00045
Paid once: 945.90. It has 3 real lines (L000085, L000086, L000087), and each line is stored twice. The join returns 6 rows that all carry 945.90, so the order sums to 5,675.40 (×6).

## Source of the inflation
The join `payments → order_lines` causes it. Payments sit at order grain and order_lines at line grain (1..N per order), so each payment repeats once per line:
- **1:N fan-out:** +357,764.55 (554 → 1,089 rows, after removing exact duplicate lines).
- **Exact duplicate line rows:** +7,878.20 (12 extra rows, orders O00043–O00047).

Control check: a LEFT JOIN to `returns` (0..1 per order) keeps 554 rows and 280,654.40.

**Rule:** sum a measure only at its own grain. Aggregate (or deduplicate) the lines to order level before joining, as in step C.

## Files
- `01-sql-totals-before-after-join.png`: Supabase SQL Editor, steps A/B/C.
- `02-sql-repeated-key-O00045.png`: the 6 joined rows for O00045.
- `03-quality-join-duplication.png`: comparison chart and explanation on the live /quality/ page.
- `verify.sql`: all queries, with expected results.
