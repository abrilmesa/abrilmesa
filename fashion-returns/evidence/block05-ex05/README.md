# Session 2 · Block 5 · Extension 05: what-if for the first recommendation (dress fit pilot)

Overview → **What-if · dress fit pilot · SCENARIO, not observed** (below the Findings card).

- **Observed baseline (live data, Oct 2025–Sep 2026):** pilot dresses Shirt, Pleated, Slip and Midi: 953 sold, 253 returned = **26.55%**; "Too small" 90 (9.44 per 100); "Too large" 35 (3.67 per 100); average refund $91.02. Identical to read-only SQL.
- **Editable assumptions:** A = share of "Too small" returns prevented (0–60%), B = share of those who over-correct and return "Too large" instead (0–50%), C = scope (pilot 4 dresses or all 8).
- **Formula:** prevented = Too small × A; new "Too large" = prevented × B; net avoided = prevented − new "Too large"; projected rate = (returned − net avoided) ÷ sold. Hand check at A 25%, B 10%: 90 × 0.25 = 22.5; −2.25; net 20.25 → (253 − 20.25)/953 = **24.42%** (−2.12 pp), ≈ $1,843 fewer refunds.

**Sensitivity (pilot, projected rate · change · net units):**
| | B 0% | B 10% | B 30% |
|---|---|---|---|
| A 10% | 25.60% (−0.94 pp · 9.0) | 25.70% (−0.85 · 8.1) | 25.89% (−0.66 · 6.3) |
| A 25% | 24.19% (−2.36 · 22.5) | **24.42% (−2.12 · 20.3)** | 24.90% (−1.65 · 15.8) |
| A 40% | 22.77% (−3.78 · 36.0) | 23.15% (−3.40 · 32.4) | 23.90% (−2.64 · 25.2) |

The result depends far more on A (how many "Too small" returns the note prevents) than on B (over-correction). Even the pessimistic case (A 10%, B 30%) keeps the "Too large" guardrail (+1.0 per 100) satisfied (+0.28). Roll-out to all 8 dresses at A 25%, B 10%: 25.45% → 23.62% (−1.83 pp, 37.8 units, ≈ $3,435).
**Evidence needed before acting:** measurements vs the size chart, then the pilot's observed "Too small" per 100 vs the comparison dresses after the 30-day windows close.
