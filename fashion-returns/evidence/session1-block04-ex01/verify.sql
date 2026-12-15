-- Block 04 · Ex01 · GOLD contract: executable acceptance checks (read-only)
select check_name, rule, actual, pass from gold.contract_checks;

-- Same key-uniqueness and reconciliation rules, written out directly
select count(*) = count(distinct order_id) and count(*) = 600 as c1_orders_key_unique from gold.fct_orders;
select count(*) = count(distinct line_id) and count(*) = 1189 as c2_lines_key_unique from gold.fct_order_lines;
select (select count(*) from gold.fct_order_lines)
     + (select sum(copies_removed) from silver.removed_duplicate_lines)
     = (select count(*) from raw.order_lines) as c3_lines_reconcile_to_raw;
select (select sum(captured_amount) from gold.fct_orders)
     = (select sum(amount::numeric) from raw.payments where status = 'Captured') as c4_cash_reconciles_to_raw;
