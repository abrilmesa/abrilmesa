# Session 1 · Block 03 · Exercise 03 · Types, formats and domains

Supabase project: fashion-returns lab (RAW read-only, changes only in `silver`). Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#domains

INSPECTION: every RAW column is TEXT, so I tested dates (ISO pattern + calendar validity), id patterns, numeric casts, and the distinct values of every category column (wrapping as '['||value||']' to expose spaces).
- ids are consistent: C9999, O99999, L999999, P999, PAY99999.
- amounts are plain decimals.
- channel, status, method, segment, store_type and reason are clean.
- Real issues: customers.region variants ('north east' 12, 'N. East' 12 next to 'Northeast' 31); products.category variants ('electronic' 10, 'HOME ' with trailing space 10); orders.order_date = 'not-a-date' 25 (O00026–O00050); signup_date NULL 20.

SAFE RULES IN SILVER (each keeps *_raw + a *_rule/*_status column):
- customers.region: map known variants → Northeast. 24 changed, 126 unchanged, 0 unresolved.
- products.category: 'electronic' → Electronics; initcap(btrim()) → Home. 20 changed, 40 unchanged, 0 unresolved.
- orders.order_date: cast valid ISO only; invalid → NULL + order_date_status='unparseable'. 0 changed, 575 unchanged, 25 unresolved (kept, not imputed).
- customers.signup_date: typed; NULL kept + signup_date_missing. 130 typed, 20 unresolved.

BEFORE → AFTER EXAMPLES:
- C0002: region 'N. East' → 'Northeast' (region_raw kept)
- P001: 'HOME ' → 'Home'
- O00026: 'not-a-date' → NULL, status unparseable
Effect: Northeast customers 31 → 55. Orders whose customer region = shipping region 131 → 151.

TABLEAU RULE: calculated field "Region domain check" on Order check · Supabase (NULL handled first):
IF ISNULL([customer_region]) THEN "Missing (no customer match)"
ELSEIF [customer_region] = "Northeast" OR [customer_region] = "Midwest" OR [customer_region] = "South" OR [customer_region] = "West" THEN "Valid"
ELSE "Outside domain" END
On DQ Overview it shows Valid 485 · Outside domain 90 · Missing 25 (600 orders). The same counts come from SQL: the 90 are orders of the 24 variant-region customers, and the 25 are orphan customers C9000–C9024. Once SILVER is applied, Outside domain falls to 0.

## Files
- `01-quality-domains.png`
- `02-sql-changed-unchanged-unresolved.png`
- `03-sql-domain-rule-and-examples.png`
- `DQ_order_check_region_rule.twb`
- `order_check_supabase.csv`
- `verify.sql`

## Tableau
`DQ_order_check_region_rule.twb` opens in Tableau Desktop on `order_check_supabase.csv` (export of `raw.orders` + `raw.customers` region + payment + line value, 600 rows). It has the data source **Order check · Supabase**, the calculated field **Region domain check**, and the dashboard **DQ Overview**, which shows the count per rule value.
