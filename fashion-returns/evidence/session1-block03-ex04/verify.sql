-- Block 03 · Ex04 · Ranges and anomalies (read-only)
with b as (select order_id, round(sum(quantity::numeric*unit_price::numeric*(1-discount_pct::numeric)),2) v from raw.order_lines group by 1),
     a as (select order_id, case when bool_or(anomaly_flag is not null) then null else sum(line_value) end v from silver.order_lines group by 1)
select 'before' s, count(v) n, count(*) filter (where v<0) neg, min(v), percentile_cont(.5) within group (order by v) med, round(avg(v),2) avg, max(v) from b
union all
select 'after', count(v), count(*) filter (where v<0), min(v), percentile_cont(.5) within group (order by v), round(avg(v),2), max(v) from a;

select anomaly_flag, count(*) lines, count(distinct order_id) orders, min(order_id), max(order_id)
from silver.order_lines where anomaly_flag is not null group by 1;

-- Kept extreme: O00199 reconciles with its Captured payment
select l.order_id, l.product_id, l.quantity, l.unit_price, l.discount_pct, l.line_value, p.amount, p.status
from silver.order_lines l join raw.payments p using (order_id) where order_id = 'O00199';
