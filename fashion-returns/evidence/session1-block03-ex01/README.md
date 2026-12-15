# Session 1 · Block 03 · Exercise 01: Completeness profile

**Missing-value rule:** a value is missing if it is NULL, `''` or whitespace-only (`btrim(x) = ''`). Placeholder text ('null', 'n/a', 'none', '-', '?', 'unknown') was also checked; none was found.
**Denominator:** the rows of the field's own table.
**Counted separately, never as missing:** valid zeros, and values that are present but invalid.

| Field | Denominator | NULL | Blank | Missing rate | Valid zero | Present, invalid |
|---|---:|---:|---:|---:|---:|---:|
| `customers.signup_date` | 150 | **20** | 0 | **13.3 %** | — | 0 |
| `order_lines.discount_pct` | 1,201 | 0 | 0 | 0 % | 1,043 (86.8 %) | — |
| `payments.amount` | 600 | 0 | 0 | 0 % | 45 (7.5 %) | — |
| `orders.order_date` | 600 | 0 | 0 | 0 % | — | 25 (4.2 %) `not-a-date` |
| all other critical ids, dates and measures | — | 0 | 0 | 0 % | — | — |

**SQL spot check (matches the chart):** `customers.signup_date` has 150 rows, 20 NULL, 0 blank, so 20 missing (13.3 %). The missing customers are the contiguous block C0025–C0044.

**Why it matters most:** these 20 customers placed 95 of 600 orders and 47,267.35 of 280,654.40 Captured revenue (16.8 %). Any tenure, cohort or "new vs returning" analysis would drop or misclassify about a sixth of revenue. The block is contiguous, which points to a load or batch defect rather than random gaps.

**SILVER plan:** keep the NULL, add a `signup_date_missing` flag, and do not impute.

**Valid zeros:**
- `discount_pct = 0` means no discount.
- `amount = 0` appears only on Pending payments of Cancelled orders, so nothing was charged.

**Chart:** the heatmap of critical fields is on the live /quality/#completeness page. The Tableau DQ Lab kit was not available locally, so the exercise's "own heatmap" option was used.

## Files
- `01-quality-completeness-heatmap.png`: the completeness heatmap on the live page.
- `02-sql-spot-check-signup_date.png`: the read-only spot check in the Supabase SQL Editor.
- `verify.sql`: the full profile, the spot check, the consequence query and the valid-zero check.
