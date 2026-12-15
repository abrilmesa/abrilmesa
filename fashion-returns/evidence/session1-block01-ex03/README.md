# Session 1 · Block 01 · Exercise 03 — Grain and keys

Supabase schema `raw`, checked 15 Dec 2026. Every query was **SELECT only**, so RAW is unchanged. I did not assume that a column named `*_id` is unique; each key was tested for missing values and duplicates.
Live summary: https://abrilmesa-fashion-returns.vercel.app/quality/#grain

## Proposed grain and key

| Table | One row represents… | Proposed key | Missing | Duplicates | Result |
|---|---|---|---:|---:|---|
| `customers` | one **customer** (entity) | `customer_id` | 0 | 0 | ✓ supports |
| `products` | one **product** in the catalogue (entity) | `product_id` | 0 | 0 | ✓ supports |
| `orders` | one **order header** = one sale (event) | `order_id` | 0 | 0 | ✓ supports |
| `order_lines` | one **product line within an order** (line of a transaction) | `line_id` | 0 | **12** | ✗ contradicts (see below) |
| `order_lines` | *alternative composite tested* | `order_id + product_id` | 0 | **24** | ✗ rejected |
| `payments` | one **payment event** for an order | `payment_id` | 0 | 0 | ✓ supports (also 1 payment per order: 600 / 600) |
| `returns` | one **return event** for an order | `return_id` | 0 | 0 | ✓ supports (35 returns, 35 different orders) |
| `stores` | one **store** (reference entity) | `store_id` | 0 | 0 | ✓ supports |
| `regional_targets` | one **revenue target per region per month** (plan) | `month + region` (natural composite) | 0 | 0 | ✓ supports (`target_id` is also unique, 36 / 36) |

## The saved result: `order_lines` contradicts its grain
Screenshot `01-sql-key-checks.png`: `line_id` has **1,201 rows and only 1,189 distinct values → 12 duplicates**.

The drill-down (query 2 in `verify.sql`) explains them:
- 12 `line_id`s appear exactly **twice**. Their copies are **identical in every column** (0 conflicting), and `select distinct *` returns 1,189 rows.
- **Meaning:** the grain "one line per `line_id`" is right, and the data breaks it with **exact duplicate rows**, most likely a double load. The fix (later, in SILVER) is to keep one copy, count the removed rows as a quality KPI, and leave RAW unchanged.
- **Why not `order_id + product_id`?** Even after removing the exact copies, 12 order + product pairs still appear on two different lines. That is a legitimate case (the same product added twice), so this composite is **not** a valid key. `line_id` stays the key.

For the other tables, 0 missing and 0 duplicates supports the proposed grain. Uniqueness alone does not prove meaning, so the descriptions remain *assumptions* based on names and the dictionary.

Live section on /quality/: `02-quality-grain-keys.png`.

The SQL screenshot crops out the dashboard header because it shows the account email. Queries: `verify.sql`.
