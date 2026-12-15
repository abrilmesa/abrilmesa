# Session 1 · Block 01 · Exercise 01 — Dataset map

Synthetic dataset (seed 20261101), Supabase schema `raw`. Every query here is read-only, and no data was changed. Checked 15 Dec 2026.
Live map: https://abrilmesa-fashion-returns.vercel.app/quality/#map

**Observed** = counted in Supabase. *Assumption* = inferred from table and column names and the public `DICTIONARY.md`.

| Table | Likely business purpose *(assumption)* | Rows | Observed facts |
|---|---|---:|---|
| `orders` ★ | Order header: one sale, with customer, date, channel, status, shipping region | 600 | 600 distinct `order_id`; dates 2026-01-01 → 2026-09-27; 25 dates not in YYYY-MM-DD |
| `order_lines` | Items in each order: product, quantity, unit price, discount | 1,201 | 1,189 distinct `line_id` (12 repeated); covers all 600 orders; 85 `product_id`s, 60 found in `products` |
| `payments` | Payment event per order: amount, status, method | 600 | 600 distinct `payment_id`; all 600 `order_id`s exist in `orders` |
| `returns` | Return event: date, reason, refund (not an error in itself) | 35 | 35 distinct `return_id`; all 35 `order_id`s exist in `orders` |
| `customers` | Customer master: region, segment, signup date | 150 | 150 distinct `customer_id`; `orders` references 171 ids, 146 found here |
| `products` | Product catalogue: category, list price, unit cost | 60 | 60 distinct `product_id` |
| `stores` | Store reference: region and store type | 20 | Types Retail / Distribution; no order-to-store key in the data |
| `regional_targets` | Monthly revenue target per region (planning) | 36 | 9 months × 4 regions = 36, one row each |
| **Total** | | **2,702** | |

## Row counts verified in the Supabase SQL Editor
- `select count(*) from raw.orders;` → **600** (`01-sql-count-orders-600.png`)
- `select count(*) from raw.order_lines;` → **1201** (`02-sql-count-order_lines-1201.png`)

Both match the map, the dataset README and the CSVs. The screenshots crop out the dashboard header because it shows the account email.

## Central table: `orders`
- **Observed:**
  - Every `order_id` used in `order_lines` (600), `payments` (600) and `returns` (35) exists in `orders`.
  - `orders` is the only table that links to `customers`.
  - `order_lines` links orders to `products`.
- *Assumption:* one order is the core business event (a sale). Lines, payments and returns describe what happened to that sale, and customers and products describe who bought and what was bought. `order_lines` has more rows, but it depends on `orders`.

## Noted for later blocks (not fixed here; RAW stays unchanged)
- 25 order `customer_id`s are not in `customers`.
- 25 `product_id`s in lines are not in `products`.
- 12 `line_id`s are repeated.
- 25 order dates are not in YYYY-MM-DD.
- `stores` has no key that links it to orders.

These belong to Block 02 (relationships and integrity) and Block 03 (profiling).

Screenshot of the live map: `03-quality-dataset-map.png`. Queries: `verify.sql`.
