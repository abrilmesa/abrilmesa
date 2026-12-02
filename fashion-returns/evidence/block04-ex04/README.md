# Session 2 · Block 4 · Ex 04: end-to-end product test

Automated end-to-end test (`e2e-test.mjs`, headless Chrome over the DevTools protocol) against the **live** app, 2026-12-02. Full log: `screenshots/test-log.txt`.

**Run 1 (before fixes): 13/19.** Four failures were mistakes in the test itself (comparing "22.88" with "22.88%", a product that did have sales, the page loading twice, the forced failure hitting the CORS preflight). The app problems it exposed:
1. **Records at 390 px overflowed the page (671 px wide).** The grid item grew to the table's width. Fix: `min-width:0` on the grid children, so the table scrolls inside its own region.
2. **Record request error → automatic retry loop.** The error state immediately scheduled another load, so the message never showed and a persistent failure would loop. Fix: load only when the scope changes or after "Try again".
3. **Price view "Try again" did not reload** (it only re-rendered the error). Fix: it now resets the state and reloads.

**Run 2 (after fixes, live): 19/19 passed.** It covers Route A (overview → Products → XL cell → 40 records = parent ✓ → Back keeps P012·XL → Back to overview 28.27% → Reset → 22.88%), Route B (Return reasons April/Fit → 26 return records = parent ✓ → Back restores the local selection), Price reconciliation, two empty states, error then Try again, the keyboard path (Tab to a record ID, Enter opens the panel, focus ring 3 px solid) and 390 px width on all five screens.

**How states were triggered:** empty = Oct 2025 · Dresses · Midi Dress (P002) · XS (0 sales); error = the test fails the first `fashion_explore_lines_v1` POST through request interception; retry = pressing Try again.

**Remaining limitations:** on narrow screens the record table scrolls horizontally inside a labelled region rather than turning into stacked cards (as the wireframe proposed). The floating "Ask your data" button can cover the last rows on a phone. Keyboard and screen-reader checks were automated or by inspection, not done with a real screen reader. This is a targeted review, not an accessibility audit.
