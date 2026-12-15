# Session 1 · Block 02 · Exercise 05 (optional) — Adversarial checks: two joins

**Question:** how much of each monthly regional revenue target was reached?
**Fixed input:** Captured payments (554) joined to orders. Region comes from `shipping_region`, the measure is `amount::numeric`. Only the join key to `regional_targets` changes. Read-only, 15 Dec 2026, RAW untouched.

| Join definition | Matched rows | Unmatched rows | Matched revenue |
|---|---:|---:|---:|
| J1 · partial key `region` | **4,986** (554 × 9) | 0 | **2,525,889.60** (×9) |
| J2 · full key `region + month(order_date)` | 531 | 23 | 269,852.40 |
| Input | 554 | 23 without a valid date | 280,654.40 |

**Chart:** Midwest monthly attainment. J1 gives 96.7–108.5 % in every month, while J2 gives 5.1–16.7 %.

**Diagnostic case:** order O00094 (Midwest, 2026-03-20, 580.00).
- J1 pairs it with all 9 Midwest targets (T018…T026), so the same 580.00 counts toward every month.
- J2 keeps only T002 (2026-03).

**Why J1 is misleading:** it shows a perfect match rate (0 unmatched) only because it ignores the month part of the target grain (`region × month`). Every sale is copied 9 times and revenue is multiplied by 9.

**Defensible join: J2.** It assumes:
1. Targets are monthly per shipping region.
2. A sale belongs to the month of its `order_date`.
3. Region means `shipping_region`. The customer's home region would give different results, since only 151 of 575 orders ship to it.

J2's 23 unmatched rows (10,802.00; orders O00027–O00050 with `order_date = not-a-date`) are a real data gap. They are reported, not forced into a month.

## Files
- `01-sql-two-joins-match-counts.png`: the verification check in the Supabase SQL Editor.
- `02-sql-diagnostic-O00094.png`: the 9 J1 rows for one order.
- `03-quality-adversarial-joins.png`: the comparison chart and explanation on the live /quality/ page.
- `verify.sql`: all queries, with expected results.
