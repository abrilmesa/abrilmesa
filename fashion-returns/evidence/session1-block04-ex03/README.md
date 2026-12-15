# Session 1 · Block 04 · Exercise 03 · RAW → SILVER → GOLD reconciliation

Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#reconcile

RULE: each row compares the SAME control at the SAME grain across the three layers; counts of different grains are never added. "Correction" = stored data changed in SILVER. "Metric exclusion" = row kept, only left out of a measure.

| Control (grain) | RAW | SILVER | GOLD | Explanation |
|---|---|---|---|---|
| Orders (order) | 600 | 600 | 600 | No order removed; issues are flagged |
| Order lines (line) | 1,201 | 1,189 | 1,189 | Correction: 12 exact copies removed, logged in silver.removed_duplicate_lines |
| Lines in revenue metric (line) | 1,201 | 1,189 | 1,134 | Metric exclusion: 55 flagged lines kept, line_value NULL |
| Payments (order) | 600 | 600 | 600 | 1:1 with orders, no fan-out |
| Captured cash | 280,654.40 | 280,654.40 | 280,654.40 | Unchanged: cash is never cleaned |
| Units Σ quantity (line) | 3,488 | 3,459 | 3,411 | −29 from removed copies (correction); −48 net from flagged lines (exclusion) |
| Line value | 285,324.05 | 282,381.65 | 288,593.85 | −2,942.40 from copies; then +6,212.20 because the 55 flagged lines are net −6,212.20 and leave the metric |
| Orders with valid date | 575 | 575 | 575 | 25 'not-a-date' kept with NULL date (unresolved) |
| Northeast customers | 31 | 55 | 55 | Correction: 24 spelling variants mapped |
| Distinct categories | 6 | 4 | 5 | 2 variants merged; GOLD adds 'Unknown product' for 25 orphan lines |

INVESTIGATED DIFFERENCE: the only surprising one is that GOLD line value (288,593.85) is HIGHER than SILVER (282,381.65). Focused query (screenshot 03, rollup by anomaly_flag): discount_gt_1 = 25 lines, −3,335.25; negative_quantity = 30 lines, −2,876.95; total flagged = 55 lines, net −6,212.20, value in GOLD metric NULL. Excluding net-negative rows raises the sum by exactly 6,212.20 (282,381.65 + 6,212.20 = 288,593.85). So the difference is explained, not an error, and it is the reason the dashboard shows cash (captured_amount) and line revenue separately.

CORRECTION vs EXCLUSION: corrections that changed stored data = 12 duplicate copies removed (logged), 24 region variants, 20 category variants. Exclusions that kept the row = 55 flagged lines (29 orders), 25 unparseable dates (kept NULL), 25 unknown customers ('Unknown'), 25 unknown products ('Unknown product'). Every difference in the table is attributed to one of these documented rules; there is no unexplained gap.

## Files
- `01-quality-reconciliation.png`
- `02-sql-three-layer-controls.png`
- `03-sql-investigate-line-value.png`
- `verify.sql`
