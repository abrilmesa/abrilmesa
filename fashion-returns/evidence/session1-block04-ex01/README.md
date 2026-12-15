# Session 1 · Block 04 · Exercise 01 · GOLD data contract

Supabase project: fashion-returns lab (RAW read-only; SILVER from Block 03; new schema `gold`). Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#contract

DASHBOARD QUESTIONS (what GOLD must answer):
1. Which issues existed in RAW and how many records did each touch? → measure: initial_count per check, with its own denominator.
2. Which were corrected and which remain unresolved? → measures: corrected_count, unresolved_count; orders clean_for_metrics vs with dq_issues.
3. Does revenue still reconcile with cash after cleaning? → measures: captured_amount, line_revenue, payment_amount.
4. Where do unresolved records sit? → dimensions: channel, customer_region, order_month (plus a "No date" bucket).

CONTRACT (one row per output):
- gold.fct_orders · grain 1 row per order · key order_id (unique). Fields: customer_id, customer_known (bool), customer_region (text: Northeast/Midwest/South/West or 'Unknown'), channel, order_status, order_date (date, nullable), order_date_status, order_month (date), payment_id, payment_status, payment_amount (numeric), captured_amount (numeric), n_lines (int), units (int), has_flagged_line (bool), dup_copies_removed (int), line_revenue (numeric, nullable), clean_for_metrics (bool), dq_issues (text, nullable).
  Metric rules: captured_amount = amount if payment_status = 'Captured' else 0 (cash is never "cleaned"). line_revenue = Σ clean line_value of the order, NULL if any line of the order is flagged (so a partial order is never shown as complete). clean_for_metrics = valid date AND no flagged line.
  Unresolved records: KEPT, never deleted. Unknown customer → customer_region 'Unknown'; unparseable date → order_date NULL (excluded from time series, shown as "No date"); flagged line → line_revenue NULL. dq_issues lists every reason (unknown_customer; unparseable_date; flagged_line; duplicate_lines_removed).
- gold.fct_order_lines · grain 1 row per line · key line_id (unique). Fields: order_id, product_id, category (text or 'Unknown product'), quantity (int), unit_price, discount_pct, copies_in_raw, anomaly_flag, metric_included (bool), line_value (nullable), line_value_raw, product_known.
  Metric rule: line_value = quantity × unit_price × (1 − discount_pct); NULL when anomaly_flag is set (negative_quantity, discount_gt_1). Flagged lines are kept, only excluded from revenue.
- gold.dq_checks · grain 1 row per quality check · key check_id. Fields: table_name, issue, denominator_label, denominator, initial_count, corrected_count, unresolved_count, treatment. Rates are always count / denominator of the check's own table (no mixed denominators). unresolved_count is reported, never hidden.

ACCEPTANCE CRITERIA (view gold.contract_checks; all must be true before the dashboard uses GOLD):
- C1 key uniqueness orders: 600 rows = 600 distinct order_id → actual 600 / 600 ✓
- C2 key uniqueness lines: 1,189 rows = 1,189 distinct line_id → 1189 / 1189 ✓
- C3 reconciliation of lines to RAW: GOLD lines + removed copies = RAW lines → 1189 + 12 = 1201 ✓
- C4 reconciliation of cash to RAW: Σ captured_amount = RAW Captured payments → 280,654.40 vs 280,654.40 ✓
- C5 line revenue = payment (±0.01) for clean Captured orders → 0 mismatches of 527 ✓
- C6 no negative value in any metric → 0 ✓
- C7 customer_region in the 4-region domain or 'Unknown' → 0 outside ✓
- C8 every line has its order in fct_orders → 0 orphans ✓

EXECUTABLE VALIDATION: `select check_name, rule, actual, pass from gold.contract_checks;` → 8 rows, all pass = true (screenshot 02). The checks are computed live from GOLD and RAW, so they re-test the contract every time they run, not a stored result.

## Files
- `01-quality-gold-contract.png`
- `02-sql-contract-checks-pass.png`
- `verify.sql`
