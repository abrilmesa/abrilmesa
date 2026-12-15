# Session 1 · Block 02 · Exercise 02 — Orphaned keys

**Relationship:** `order_lines.product_id` (child reference) → `products.product_id` (expected parent key), from the Ex01 model.
Every query was SELECT only. **Nothing was deleted or replaced, and the orphans stay visible.** Live: https://abrilmesa-fashion-returns.vercel.app/quality/#orphans

## Verification query (NOT EXISTS) and count — `01-sql-orphan-check-product_id.png`
Empty child keys are counted **separately** from populated keys that have no parent:

| Key status | Lines | Distinct product_ids | Orders | Examples |
|---|---:|---:|---:|---|
| Empty child key (NULL / blank) | **0** | 0 | 0 | — |
| **Populated, no parent (orphan)** | **25** | **25** | **14** | L000056 O00030 P955 · L000057 O00030 P956 · L000058 O00031 P957 |
| Populated, matched | 1,176 | 60 | 587 | L000001 O00001 P004 … |

**Orphaned references: 25 lines (2.1 % of 1,201) with 25 different product_ids, P955–P979.** None of them are empty keys. The ids fall outside the catalogue range P001–P060, so they are not typos or spacing problems (the match uses `btrim`).

## Examples inspected — `02-sql-orphan-examples.png`
The first 8 orphan lines are normal-looking sales: quantity 1–5, prices 24.50–148.00, no discount, order **Completed**, payment **Captured**. For example, order O00030 has two orphan lines, 1 × 129.0 + 3 × 148.0 = 573.0, which is **exactly** the captured payment.

## Effect on analysis
- **They are real revenue.** 13 of the 14 affected orders are Captured, and their payments reconcile exactly with the line totals (**5,346.80**). The 14th order is Pending with 0 paid.
- **Category and product views would lose these orders completely.** An INNER JOIN to `products` drops all 25 lines. For 13 of the 14 orders *every* line is an orphan, so those orders vanish from any "revenue by category" chart, while still counting in total revenue. The totals would not add up.
- **The issues cluster.** All 14 orders are also among the 25 orders whose `order_date` is `not-a-date` (block O00026–O00050). These rows already fall off the monthly timeline (Ex04), so one bad batch affects both the time and product dimensions. Separately, the 25 orphan *customers* are in a different block, O00001–O00025.

## Treatment (not applied yet; to be justified in SILVER)
- Keep the 25 lines.
- LEFT JOIN `products`, and show category = **"Unknown product (not in catalogue)"** instead of dropping the lines.
- Add a flag `product_missing` and count it as a quality KPI.
- **No replacement values are invented** (no guessed category or cost). The open question for the business: are P955–P979 discontinued products, or a catalogue load that was never received?

Screenshots: `01-sql-orphan-check-product_id.png` and `02-sql-orphan-examples.png` (Supabase SQL Editor, account header cropped out) · `03-quality-orphans-section.png` (live page). Queries: `verify.sql`.
