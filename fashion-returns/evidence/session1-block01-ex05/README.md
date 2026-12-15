# Session 1 · Block 01 · Exercise 05 (optional) — Semantic data dictionary

A reusable dictionary of the **critical fields**: the ones that feed revenue, time, customer and region KPIs. It builds on the table map (Ex01), the type review (Ex02), the grain and keys (Ex03) and the coverage chart (Ex04), plus a few new read-only checks (`verify.sql`). RAW is unchanged.
Machine-readable copy: [`data-dictionary.csv`](data-dictionary.csv) · Live: https://abrilmesa-fashion-returns.vercel.app/quality/#dictionary

**Status legend:**
- **Confirmed** = stated in the public `DICTIONARY.md` *and/or* proven by a query.
- **Unconfirmed** = my assumption, which needs a business owner to confirm it.

| Field | Meaning | Intended type | Business rule | Status | Evidence / assumption |
|---|---|---|---|---|---|
| `orders.order_id` | One sale (order header) | text id `O00001` | Unique, not null | Confirmed | 600 / 600 distinct, 0 missing |
| `orders.customer_id` | Customer who placed the order | text id | Must exist in `customers` | Confirmed meaning · **rule broken** | 25 ids not in customers |
| `orders.order_date` | Date of the sale | date (ISO, no time zone) | Valid ISO date, otherwise NULL + flag; raw kept | Confirmed meaning | 575 valid, 25 `not-a-date` |
| `orders.order_status` | Order lifecycle | category {Completed, Cancelled} | Cancelled orders excluded from revenue | **Unconfirmed** | All 46 Cancelled have a Pending payment |
| `orders.shipping_region` | Ship-to region | category (4) | One of the 4 regions | Confirmed values | 150 orders in each |
| `order_lines.line_id` | One product line in an order | text id | Unique; exact copies removed in SILVER | Confirmed · **rule broken** | 12 exact duplicates |
| `order_lines.quantity` | Units on the line | integer > 0 | Positive; −1 is flagged, not dropped | **Unconfirmed for −1** | 30 rows = −1 |
| `order_lines.unit_price` | Price per unit charged | money numeric(10,2) | ≥ 0; currency USD | **Unconfirmed currency** | Equals `products.list_price` on every matched line |
| `order_lines.discount_pct` | Discount as a fraction of the line value | numeric 0 ≤ x < 1 | net = qty × price × (1 − discount); 1.5 → `out_of_range` | **Confirmed** for 0 / 0.1 | The payment equals this net total on **527 / 527** clean captured orders |
| `payments.amount` | Money collected for the order | money | = net order total when Captured | Confirmed (clean orders) | 45 zero amounts, all Pending |
| `payments.status` | Payment state | category {Captured, Pending} | Only Captured counts as cash in | **Unconfirmed** | Exactly 1 payment per order |
| `returns.refund_amount` | Money refunded | money | ≤ order net; subtracted from net revenue | **Unconfirmed** | Returns are not errors (dictionary); 1 refund is larger than its order |
| `customers.region` | Customer home region | category → 4 values | Map `N. East` / `north east` → Northeast | **Unconfirmed mapping** | 6 spellings |
| `customers.signup_date` | Registration date | date | NULL = unknown, never invented | Confirmed meaning | 20 NULL |
| `products.category` | Product category | category → 4 values | Trim, fix case, map synonyms | **Unconfirmed mapping** | `HOME `, `electronic` |
| `regional_targets.month + region` | Target for one region in one month | month + category | Unique pair (the key) | Confirmed grain | 36 / 36 |
| `regional_targets.revenue_target` | Revenue goal | money | Compared with actual revenue for the same month and region | **Unconfirmed** (unit, currency, gross/net) | Integers only |

## Three questions the schema cannot answer (business context needed)

1. **What exactly is "revenue"?**
   - Gross or net of discount? Are Cancelled orders excluded? Are refunds subtracted? Which currency?
   - *Why it matters:* every KPI and the target-vs-actual comparison depend on this definition. The data shows that Cancelled ↔ Pending payments match 46 / 46, but only the business can say whether a Pending payment will ever be collected.

2. **What do `discount_pct = 1.5` and `quantity = −1` mean?**
   - A 1.5 % discount, a typo for 0.15, or a bad value? A returned unit, a correction, or an entry error?
   - *Why it matters:* another query cannot settle it. None of the interpretations I tested (1.5 as 0 %, as 1.5 %, quantity as absolute value, or skipping −1 lines) reconciles the 27 affected captured orders with their payments. Reading 1.5 as 0 % fits only 5 of the 11 orders with a 1.5 line, and nothing fits the 16 orders with a −1 line. These lines change net revenue and units sold.

3. **Which "region" do the regional targets refer to?**
   - The customer's home region (6 messy spellings), the shipping region (4 clean values), or the store's region (stores have no link to orders)?
   - *Why it matters:* the same order can fall in different regions depending on the choice, so "actual vs target" by region could change completely. The data shows how much: after mapping the region spellings, only **151 of 575** orders ship to the customer's own region. The schema has three region fields and no rule that connects them to the targets.

*Also open (lower priority):* who owns the 25 orders whose customer is not in `customers` (deleted customers? guest checkout?).

Screenshots of the live page: `01-dictionary-critical-fields.png`, `02-three-open-questions.png`. Queries: `verify.sql`.
