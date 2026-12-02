# Session 2 · Block 3 · Extension 05: third diagnostic view (Price & discount)

**Unresolved question:** is the return rate associated with **price/discount** rather than with the product and size? A discount could be a confounder: if discounted items were returned much more often, the high Trousers rate could reflect pricing rather than fit, and the size-guide decision would be wrong.
- Products & sizes shows *where* returns concentrate; Return reasons shows *what customers reported*. Neither shows price, so neither can answer this.

**Build:** new read-only public RPC `fashion_price_bands_v1` (`../../supabase/07-price-bands.sql`) over the same `cohort_context` model. Discount = 1 − net unit price ÷ product list price, per sales line, in bands: Full price / 1–10% off / 11–20% off / over 20% off (empty). App: nav item **Price & discount (04)**, Level 2. It shares the global filters, the KPI cards and the definition (returned ÷ sold, recomputed from totals), and offers Back to overview and a link to Products & sizes.

**Calculation check (all data, Oct 2025–Sep 2026):**
| Band | Returned / sold | Rate |
|---|---|---|
| Full price | 1,253 / 5,443 | 23.02% |
| 1–10% off | 274 / 1,203 | 22.78% |
| 11–20% off | 133 / 610 | 21.80% |
| **Sum** | **1,660 / 7,256** | **22.88%**, equal to the overview ✓ |

The same numbers came from an independent SQL query on the source tables (sales × products, returns grouped by sale line first). The app also refuses to show the view if the bands don't reconcile to the dashboard totals.

**Category × band:** Trousers 27.93% / 27.95% / 32.00%; Dresses 25.61% / 26.14% / 22.62%; Tops 16.70% / 15.69% / 12.81%. The category gap (12.08 pp) is much larger than the price gap (0.57 pp), and Trousers stays highest in every band.

**Interpretation:** "discounts drive returns" is not supported. Limits: synthetic data, small discount bands, and discounts may target certain products. The annotation is computed from the filtered data (gap under 3 pp means "not supported"). With the Trousers filter: 27.93% full price vs 29.27% discounted (−1.34 pp), still not supported.
