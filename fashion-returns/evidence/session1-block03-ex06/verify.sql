-- Block 03 · Ex06 · Two treatments, same input, same metric (read-only)
with fo as (select distinct order_id from silver.order_lines where anomaly_flag is not null),
l as (select l.*, coalesce(p.category,'Unknown product') category, (l.order_id in (select order_id from fo)) flagged,
             abs(l.quantity)*l.unit_price w
      from silver.order_lines l left join silver.products p using (product_id)),
b as (select l.*, pay.status,
             case when l.flagged and pay.status='Captured'
                  then round(pay.amount::numeric*l.w/sum(l.w) over (partition by l.order_id),2) end alloc
      from l join raw.payments pay using (order_id))
select category,
       round(sum(line_value) filter (where not flagged),2) a_exclude,
       round(coalesce(sum(line_value) filter (where not flagged),0)+coalesce(sum(alloc) filter (where flagged),0),2) b_payment_anchor,
       count(*) filter (where flagged) flagged_lines
from b group by rollup(category) order by category nulls last;
