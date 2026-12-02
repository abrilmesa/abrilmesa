# Session 2 · Block 3 · Extension 06: challenge the apparent driver

**Apparent driver:** Cropped Trousers **XL** looks like a sizing problem: 46.67% (21/45) vs 31.27% (106/339) for the product's other sizes, +15.40 pp. Several later decisions rested on it (the Trello investigation card, the AI insight).

**One sensitivity check (equivalent periods):** split the year into two complete 6-month halves and keep everything else fixed (same product, same comparison against the other sizes, same KPI and eligibility).

| Period | XL | Other sizes | Gap |
|---|---|---|---|
| Full year Oct 2025–Sep 2026 (before) | 46.67% (21/45) | 31.27% (106/339) | **+15.40 pp** |
| H1 Oct 2025–Mar 2026 | 56.52% (13/23) | 28.80% (53/184) | +27.72 pp |
| H2 Apr–Sep 2026 | 36.36% (8/22) | 34.19% (53/155) | **+2.17 pp** |

The app (comparison mode "Selected size vs other sizes") and an independent SQL query on the source tables give identical counts. The halves add up to the full year (13+8 = 21, 23+22 = 45).

**Did the interpretation change? Yes.** The XL gap comes almost entirely from the first half. In the second half XL is only +2.17 pp above the other sizes. With 22–23 units per half, 1–2 returns move the rate by 4–9 pp. Before: "XL is a clear outlier with a likely sizing problem". After: "XL is a candidate worth checking, but the evidence is weak and not stable over time". The Trello card stays valid as an *investigation* (it already mentions the small group), but it shouldn't be treated as proof, and no size-guide change should be made on this basis alone.

**Contrast (same check, a driver that holds):** Trousers vs all other categories: H1 28.24% (375/1,328) vs 21.02% (546/2,597); H2 28.30% (313/1,106) vs 19.15% (426/2,225). The category gap is stable in both halves, so Trousers stays the robust finding.
