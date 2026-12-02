# Session 2 · Block 4 · Extension 05: share link and record export

In **Supporting records** (Level 3) there are two new buttons:
- **Copy share link**: copies the URL, which already holds the view, period, category/product/size, the drillthrough source (`from`), the reason selection (`rmonth`, `rgroup`, `rcode`) and the open record (`id`). The app shows the declared scope next to the link.
- **Download CSV · all N records**: exports *every* record in scope (not only the visible page), sorted by ID. Four `#` header lines declare that the data is synthetic and has no customer fields, the scope (the same chips as on screen), the totals and the parent check, and the export time plus share link. If a scope ever exceeded the 500-row server cap, the export is refused with "narrow the filters" rather than producing a partial file.

**Example:** `share-link.txt` and `example-export-trousers-apr2026-fit.csv` (Trousers · April 2026 · Fit, from Return reasons).

**Round trip (live, 2026-12-02):**
| Check | Screen | Shared link in a fresh browser | CSV |
|---|---|---|---|
| Route B Trousers · Apr 2026 · Fit | 26 return records · 26 units = parent 26 ✓ | identical strip + chips | 26 rows · Σ returned 26 · 26 unique return_id · only Fit · only 2026-04 |
| Route A Cropped Trousers · XL | 40 lines · 45 sold · 21 returned = 46.67% ✓ | (same mechanism) | 40 rows · Σ sold 45 · Σ returned 21 · only P012 · only XL |

From the shared link, **Back** lands on Return reasons with the local April/Fit selection restored, and the headline cohort stays at 688 / 2,434.
**Fields excluded:** none needed. The data is synthetic, there are no customer identity fields, and order IDs are synthetic. Write actions (record correction) are never included in or reachable from the link.
