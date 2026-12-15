# Session 1 · Block 01 · Exercise 02 — Data types and meaning

Supabase schema `raw`, checked 15 Dec 2026. Every query was **SELECT only**, so nothing was changed. RAW stays as imported; conversions will be built in SILVER and GOLD.
Live summary: https://abrilmesa-fashion-returns.vercel.app/quality/#types

Every `raw` column is stored as **TEXT**. That is on purpose: RAW keeps exactly what arrived. The table below compares that storage with the **business type** each field is meant to have.

## Fields that need review

| Field | Stored | Intended business type | What the profile shows | Decision |
|---|---|---|---|---|
| `orders.order_date` | TEXT | Date | 575 ISO `YYYY-MM-DD` (2026-01-01 → 2026-09-27); **25 = `not-a-date`** | **Rule 1 below** |
| `order_lines.discount_pct` | TEXT | Number, fraction 0–1 | 0 (1,043), 0.1 (133); **1.5 (25)** | **Rule 2 below** |
| `order_lines.quantity` | TEXT | Integer count | 1–5; **-1 in 30 rows** | Review: is it a return or an error? Flag it, don't drop it |
| `order_lines.unit_price`, `products.list_price`, `products.unit_cost`, `payments.amount`, `returns.refund_amount` | TEXT | Money, numeric(10,2) | All parse as numbers | Currency (USD) is an *assumption* |
| `payments.amount` | TEXT | Money | **45 zero amounts, all `Pending`** | Probably not paid yet; confirm before counting as revenue |
| `customers.signup_date` | TEXT | Date | 130 ISO, **20 NULL** | Keep NULL and flag as `missing`; don't invent dates |
| `regional_targets.month` | TEXT | Month (date) | `YYYY-MM`, 9 months | Convert to the first day of the month |
| `regional_targets.revenue_target` | TEXT | Money | Integers | Unit and currency are *assumptions* |
| `customer_id`, `order_id`, `line_id`, `product_id`, `payment_id`, `return_id`, `store_id`, `target_id` | TEXT | **Identifier** | Prefix and leading zeros (`C0001`, `O00001`, `L000001`) | **Keep TEXT**. Converting to a number would lose `C` and the zeros |
| `customers.region` | TEXT | Category | **6 spellings**: Midwest, `N. East`, `north east`, Northeast, South, West | Map to 4 standard values (in Exercise 03) |
| `products.category` | TEXT | Category | `electronic`/`Electronics`, `HOME ` (trailing space)/`Home`, Office, Wellness | Trim spaces, fix case, map synonyms |
| `orders.channel`, `order_status`, `shipping_region`, `payments.status`/`method`, `customers.segment`, `stores.store_type`, `returns.reason` | TEXT | Category | Clean, small value sets | Keep as categories; check them again after each load |

## Two justified decisions (proposed, NOT applied)

### Rule 1 · `orders.order_date` TEXT → DATE
- **Rule:**
  - Trim spaces.
  - Accept only `YYYY-MM-DD` values that PostgreSQL validates as a real date (`pg_input_is_valid(value,'date')`).
  - Anything else gets `order_date = NULL` plus a `date_status` flag (`missing` / `invalid_format` / `invalid_date`).
  - The original text is kept in `order_date_raw`.
- **Why:**
  - Dates drive every monthly KPI.
  - We do **not** guess other formats (no DD/MM swap), because a wrong guess silently moves an order to another month.
  - A flagged NULL can be seen and counted; a guessed date cannot.
- **Dry run:** 575 `ok`, **25 `invalid_format`** (all `not-a-date`), 0 `invalid_date`.

### Rule 2 · `order_lines.discount_pct` TEXT → numeric fraction 0 ≤ x < 1
- **Rule:**
  - Cast to numeric.
  - Accept 0 ≤ x < 1.
  - Values that are not numeric get `not_numeric`; values outside the range get `out_of_range`. Both keep the raw value, and the converted value is NULL.
- **Why:**
  - The dictionary calls this field a *discount fraction*, and the valid values are 0 and 0.1 (= 10 %).
  - **1.5 is ambiguous.** As a fraction it would be a 150 % discount, which would make revenue negative. It might be 1.5 %, but that would be a guess.
  - The flagged lines are left out of net revenue until the business confirms the meaning, and they are reported in the quality KPIs.
- **Dry run:** 1,176 `ok`, **25 `out_of_range`** (all `1.5`).

![Dry run of both rules in the Supabase SQL Editor](01-sql-dry-run-two-rules.png)

Live section on /quality/: `02-quality-types-review.png`.

The SQL screenshot crops out the dashboard header because it shows the account email. Queries: `verify.sql`.
