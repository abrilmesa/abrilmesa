# Session 2 · Block 5 · Ex 04: deliver and defend the app

**App (public, no login, checked in a fresh browser profile on 2026-12-02):** https://abrilmesa-fashion-returns.vercel.app
The protected actions (record correction, email/Trello/GitHub, approvals) need the lab phrase, which is never shared. Every analytical view is open.

## Walkthrough (3–5 min, numbered route)
0. **Audience and decision (20 s):** the e-commerce manager decides which products and sizes to investigate, and whether to fix size guides, descriptions or quality. Data: synthetic, one fictional brand, foundation v1.1.
1. **Model (40 s):** `screenshots/1-semantic-model.png`. Two facts (sales 6,229 lines; returns 1,660), dimensions products/variants/dates/reasons; returns grouped per sale line before the join (otherwise sold units inflate 7,257 → 7,417 at build).
2. **Overview (40 s):** `2-walkthrough-1-overview.png`. 22.88% = 1,660 / 7,256; trend; categories; Findings & next steps.
3. **View A, Products & sizes (40 s):** `3-walkthrough-2-products-dresses.png`. Dresses heatmap with returned/sold in every cell.
4. **View B, Return reasons (40 s):** `4-walkthrough-3-reasons-too-small.png`. Dresses "Too small" 168 vs "Too large" 98; the headline is unchanged.
5. **Record detail (40 s):** `5-walkthrough-4-records.png`. 168 return records = parent ✓, record panel, Back.
6. **Insights and recommendation (40 s):** (1) Dresses lean "Too small" → **dress fit pilot first** (owner, success metric, guardrail in `../block05-ex02`); (2) Trousers 28.27% vs Tops 16.19%, robust → investigate the 4 top trousers; (3) overall 23.46% → 22.19% is uncertain (p ≈ 0.20) → monitor.

**Limitations:** synthetic data; reasons are customer-selected; issue #1 (portfolio-level validation) is open; record table scrolls sideways on phones; pilot impact is an assumption.
**AI decision I changed:** early analysis (with AI) treated Cropped Trousers XL (46.67%) as the headline "sizing problem", and a Trello card and AI insight were built on it. When I asked the AI to challenge it with equivalent periods, XL's gap fell from +27.72 pp to +2.17 pp between halves. I demoted it and made the Dresses "Too small" pattern (z = 4.3, all 5 sizes, 168 records) the first action.

**Update 2026-12-16 · issue #1 fixed.** Investigation answered on the issue, fix shipped as separate PR #14 (merged `11ee42c`): frozen v1.1 line snapshot + per-cohort audited deltas in `fashion_dashboard_v1` + per-cohort check in `validate()`. Reproducer now prints **rejected**; live values unchanged (22.88%, XS 32.56%, XL 46.67%); e2e 19/19 on production; #1 closed after verification. Evidence: `../issue1-fix/`.
