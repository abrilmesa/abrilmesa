# Session 2 · Block 4 · Ex 03: reconcile detail back to the headline

KPI: **unit return rate** = Σ returned ÷ Σ sold × 100, original sales Oct 2025–Sep 2026, eligible 30-day window. See `reconciliation.html` / `screenshots/5-reconciliation-table.png`.

| Level | App | Recalculated (raw SQL, all records) | Diff |
|---|---|---|---|
| Overview · Trousers | 688 / 2,434 = 28.27% | 2,080 lines · 688 / 2,434 = 28.2662% | 0 |
| Products & sizes · Cropped Trousers XL | 21 / 45 = 46.67% | 40 lines · 21 / 45 = 46.6667% | 0 |
| Records (all 40, both pages) | 40 · 45 · 21 = 46.67% = parent ✓ | Σ over all 40 lines | 0 |
| Contribution | 21/688 returned (3.05%), 45/2,434 sold (1.85%); rest of Trousers 667/2,389 = 27.92% | 667+21 = 688; 2,389+45 = 2,434 | 0 |

Back through the app (records → Back → Products with P012·XL kept → Back to overview) restores Trousers with no product/size at 688 / 2,434 = 28.27%.
Discrepancy test: joining sales to raw returns without grouping first gives 50 sold (S002334 with 3 units and S006164 with 2 units each have 2 return rows) → 42.00% instead of 46.67%. The model groups returns per sale_line_id first, which prevents this. Other checks: 0 lines with returned > sold, 0 returns outside the delivery..+30-day window.
