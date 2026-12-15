-- Block 04 · Ex03 · same control, same grain, three layers (read-only)
select 'orders (order)' control, (select count(*) from raw.orders)::text raw,
 (select count(*) from silver.orders)::text silver, (select count(*) from gold.fct_orders)::text gold
union all select 'lines (line)', (select count(*) from raw.order_lines)::text,
 (select count(*) from silver.order_lines)::text, (select count(*) from gold.fct_order_lines)::text
union all select 'lines in revenue metric', (select count(*) from raw.order_lines)::text,
 (select count(*) from silver.order_lines)::text, (select count(*) from gold.fct_order_lines where metric_included)::text
union all select 'captured cash', (select sum(amount::numeric) from raw.payments where status='Captured')::text,
 (select sum(amount) from silver.payments where status='Captured')::text, (select sum(captured_amount) from gold.fct_orders)::text
union all select 'units', (select sum(quantity::int) from raw.order_lines)::text,
 (select sum(quantity) from silver.order_lines)::text, (select sum(quantity) from gold.fct_order_lines where metric_included)::text
union all select 'line value', (select round(sum(quantity::numeric*unit_price::numeric*(1-discount_pct::numeric)),2) from raw.order_lines)::text,
 (select sum(line_value_raw) from silver.order_lines)::text, (select sum(line_value) from gold.fct_order_lines)::text
union all select 'valid order dates', (select count(*) from raw.orders where order_date ~ '^\d{4}-\d{2}-\d{2}$')::text,
 (select count(order_date) from silver.orders)::text, (select count(order_date) from gold.fct_orders)::text
union all select 'Northeast customers', (select count(*) from raw.customers where region='Northeast')::text,
 (select count(*) from silver.customers where region='Northeast')::text, '55 (via region)';

-- Investigate: why GOLD line value > SILVER
select case when grouping(anomaly_flag) = 1 then 'TOTAL' else coalesce(anomaly_flag, 'not flagged') end as group_,
       count(*) lines, sum(line_value_raw) value_in_silver, sum(line_value) value_in_gold_metric,
       count(*) filter (where line_value_raw < 0) negative_lines
from silver.order_lines group by rollup(anomaly_flag) order by 1;
