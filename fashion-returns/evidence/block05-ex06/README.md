# Session 2 · Block 5 · Extension 06: next product iteration (plan, not built)

See `next-iteration.html` / `screenshots/1-backlog-and-brief.png`.

**Backlog (from the B5 ex03 review):**
1. **Per-cohort validation (issue #1)**: the reproducer still prints ACCEPTED on 2026-12-02 (XL 46.67% → 47.73% with the overall unchanged at 22.88%). Value high · effort medium · confidence high.
2. Stacked record cards on phones. Medium · low · high.
3. Pilot tracking view. High later · medium · low now (no post-pilot data yet).

**Next iteration: #1.** Freeze the v1.1 per-cohort counts (up to 1,440 month × product × size keys), return audited deltas per cohort from `fashion_dashboard_v1`, and have `validate()` check every cohort.
**Acceptance:** reproducer prints "rejected"; `edge-cases.local.mjs` 7/7; live values unchanged (22.88%, Cropped Trousers XS 32.56%, XL 46.67%); e2e 19/19; separate PR referencing #1, which is closed after verification.

**Update 2026-12-16 · issue #1 fixed.** Investigation answered on the issue, fix shipped as separate PR #14 (merged `11ee42c`): frozen v1.1 line snapshot + per-cohort audited deltas in `fashion_dashboard_v1` + per-cohort check in `validate()`. Reproducer now prints **rejected**; live values unchanged (22.88%, XS 32.56%, XL 46.67%); e2e 19/19 on production; #1 closed after verification. Evidence: `../issue1-fix/`.
