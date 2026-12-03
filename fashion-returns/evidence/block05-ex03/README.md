# Session 2 · Block 5 · Ex 03: final quality review

Scorecard: `quality-review.html` / `screenshots/0-quality-review.png` (0 missing · 1 present but unverified · 2 demonstrated and verified).

| Area | Before → after | Evidence |
|---|---|---|
| Data trust | 2 → 2 | 0-difference reconciliation overview → cell → records vs raw SQL (`../block04-ex03`); parent ✓ on every level |
| Analytical depth | 2 → 2 | 3 diagnostic views + detail; drivers challenged (`../block03-ex05`, `../block03-ex06`) |
| Visual design | 2 → 2 | consistent system; denominators on every rate |
| Interaction | 2 → 2 | e2e 19/19 live before and after these fixes (`e2e-after-test-log.txt`) |
| Decisions | **1 → 2** | in-app Findings & next steps card (live values, observed / hypothesis / next step, 6 evidence links verified) |

**Resolved gaps (before/after screenshots):**
1. Decisions not visible in the product → `before-1-overview-no-findings.png` vs `after-1-overview-findings.png`.
2. On phones the 166 × 52 px chat button covered the end of the page → `before-2-mobile-button-covers-footer.png` vs `after-2-mobile-compact-button.png` (46 × 47 px icon + 96 px bottom padding; overlap measured false).

**Walkthrough:** self, labelled; no peer was available. Task: "Which dress problem should I act on first, and which records support it?" Overview → Findings → "168 return records" → strip 168 = parent ✓ → Back. Run as a scripted click-through on the live app.
**Remaining limitations:** issue #1 (validation checks portfolio totals only) is still open; reasons are customer-selected; the record table scrolls sideways on phones; the pilot impact is an assumption.
**Next improvement:** per-cohort validation (fix issue #1 in a separate reviewed change), then stacked record cards on phones.
