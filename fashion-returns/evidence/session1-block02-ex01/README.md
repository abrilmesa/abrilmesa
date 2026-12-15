# Session 1 · Block 02 · Exercise 01 — Expected cardinalities

Proposed from the grain and key checks (Block 01 Ex03), then **verified on both sides** with SELECT-only SQL (15 Dec 2026; RAW unchanged). Each relationship was checked three ways:
- Is the parent key unique?
- How many times does a child key repeat?
- Are there references with no match?

Similar column names were treated only as *candidates*.
Live diagram: https://abrilmesa-fashion-returns.vercel.app/quality/#model

![Relationship diagram](02-quality-relationship-diagram.png)

| Relationship | Join field | Cardinality | Status | Observed checks |
|---|---|---|---|---|
| customers → orders | `customer_id` | 1 : N | **Confirmed**, with gaps | Parent unique 150/150; up to 9 orders per customer; **25 orders** reference C9000–C9024, not in customers; 4 customers have no orders |
| orders → order_lines | `order_id` | 1 : N | **Confirmed** | Parent unique; all 600 orders have 1–3 distinct lines; 0 unmatched lines (max 6 raw rows per order because of the 12 exact duplicates) |
| products → order_lines | `product_id` | N : 1 (product 1 : N lines) | **Confirmed**, with gaps | Parent unique 60/60; up to 28 lines per product; **25 lines** reference P955–P979, not in products; every product is sold |
| orders → payments | `order_id` | **1 : 1** | **Confirmed** | Unique on both sides (600 = 600); max 1 payment per order; 0 unmatched on either side |
| orders → returns | `order_id` | 1 : 0..1 | **Confirmed** (as observed) | Return order_id unique (35/35), all match; 565 orders have no return. 1:N is possible in principle but not seen |
| orders ↔ products | via `order_lines` | N : M | **Confirmed** (derived) | order_lines is the bridge table |
| regional_targets ↔ orders | month + region | N : 1 aggregate | **Proposed** | No key. All 36 month × region pairs have orders when joined on shipping_region, but which region field is meant is unconfirmed (Ex05 Q3) |
| stores ↔ orders | — | none | **Not joinable** | No order→store key; joining on region alone would create a false N:M |

## One relationship explained: customers 1 : N orders
- **Parent side:** `customer_id` is unique in customers (150 rows, 150 distinct, 0 missing), so it can identify the parent.
- **Child side:** in orders it repeats: 600 orders, 171 distinct ids, up to **9 orders for one customer**. So it is one-to-many, not one-to-one.
- **Unmatched references:** **25 orders** carry 25 different ids, **C9000–C9024**, outside the customer range C0001–C0150. They are not typos or format problems; the customers simply do not exist in the master table. In the other direction, 4 customers have no orders, which is normal for a 1:N relationship.
- **Decision:** the cardinality is confirmed, but the relationship is **not complete**. An INNER JOIN would silently drop 25 orders (4.2 %). SILVER should use a LEFT JOIN, flag `customer_missing`, and keep the orders.

Screenshots: `02-quality-relationship-diagram.png`, `03-quality-cardinality-table.png` (live page); `01-sql-cardinality-both-sides.png` comes from the Supabase SQL Editor, with the header (account email) cropped out. Queries: `verify.sql`.
