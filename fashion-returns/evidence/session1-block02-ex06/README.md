# Session 1 · Block 02 · Exercise 06 (optional): Ambiguous relationship

## The relationship
**Store-channel orders → stores.** `raw.orders` (200 rows with `channel = 'Store'`) has no `store_id`. The only column it shares with `raw.stores` (20 stores) is the region: `shipping_region` ↔ `stores.region`.
- Every region has exactly 5 stores, so a region join gives 5 candidates per order: 200 → 1,000 rows, and revenue is multiplied by 5.
- In Midwest and Northeast, all 5 candidates are *Distribution* sites. Store-channel sales there have no retail store to attribute.
- `shipping_region` is the delivery address, not the store location. Only 40 of the 200 Store orders ship to the customer's recorded home region.

## Treatments compared
| Option | Supports | Limitation | Verdict |
|---|---|---|---|
| Join on region / pick a store | nothing reliable | invents a match or fans out ×5 | rejected |
| 1 · Keep tables separate | store counts by region/type; channel revenue | no store-level revenue | adopted for `stores` |
| 2 · Coarser grain `channel × shipping_region` | Store-channel revenue by shipping region (88,892.00 Captured) | must be labelled *shipping* region, not store region | adopted for reporting |
| 3 · Quarantine unresolved | every order id + reason + candidate set | store link stays NULL | **adopted** |

## Decision
Do not link orders to stores. Report Store-channel revenue at `channel × shipping_region`. Keep `stores` as a separate reference table. Hold store attribution in `silver.quarantine_store_attribution`, which has 200 rows with the original `order_id` and `customer_id`, `resolved_store_id = NULL`, the candidate stores and a reason code.

**Limitation:** no store-level or store-type performance can be reported. Revenue totals are unaffected, because only the store link is quarantined, not the order.
**To resolve:** request `store_id` (or the POS location) on orders from the source system.

## Verification (all pass)
200 Store orders in RAW = 200 quarantined · 0 ids missing from RAW · 0 invented `store_id` · 5–5 candidates per order · a region join would create 1,000 rows · Captured revenue 88,892.00 kept at channel grain.

## Files
- `01-sql-verification-check.png`: the verification query in the Supabase SQL Editor.
- `02-sql-quarantined-records.png`: a sample of quarantined rows (2 per region), with original ids and reason.
- `03-quality-ambiguous-stores.png`: the documented decision on the live /quality/ page.
- `quarantine_store_attribution.csv`: all 200 quarantined records.
- `verify.sql`: profile, quarantine DDL/insert, and the verification check.
