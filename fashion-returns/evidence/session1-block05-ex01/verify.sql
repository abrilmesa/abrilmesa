-- Block 05 · Ex01 · evidence for three ambiguous cases (read-only)
with f as (select order_id, anomaly_flag from silver.order_lines where anomaly_flag is not null),
c as (select 'discount_pct = 1.5' case_, count(*) lines, array_agg(distinct order_id) o from f where anomaly_flag like '%discount_gt_1'
 union all select 'quantity = -1', count(*), array_agg(distinct order_id) from f where anomaly_flag like 'negative_quantity%'
 union all select 'unknown customer (C9000-C9024)', null, array_agg(order_id) from silver.orders where not customer_known)
select case_, lines, cardinality(o) orders,
 (select min(x) from unnest(o) x) first_id, (select max(x) from unnest(o) x) last_id,
 (select count(*) from raw.payments p where p.order_id=any(o) and status='Captured') captured,
 (select count(distinct r.order_id) from raw.returns r where r.order_id=any(o)) with_return
from c
union all select 'base rate: all orders', null, 600, null, null, null, (select count(distinct order_id) from raw.returns);

-- distinct quantity values among negative lines (all -1)
select distinct quantity from silver.order_lines where anomaly_flag like 'negative_quantity%';
-- cash of the unknown-customer orders (12868.40)
select sum(p.amount::numeric) from silver.orders o join raw.payments p using (order_id) where not o.customer_known and p.status = 'Captured';
