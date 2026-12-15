-- Block 05 · Ex04 · simulated alert on "orders with an unresolved issue" (read-only)
with o as (select *, (substring(order_id,2)::int-1)/100 + 1 as b from gold.fct_orders),
batches as (
  select 'B'||lpad(b::text,2,'0') batch, count(*) eligible,
         count(*) filter (where order_date_status<>'valid' or has_flagged_line or not customer_known) unresolved,
         count(*) filter (where has_flagged_line) flagged, count(*) filter (where not customer_known) unk_cust,
         count(*) filter (where order_date_status<>'valid') bad_date
  from o group by b
  union all select 'B07 empty (simulated)', 0, 0, 0, 0, 0)
select batch, unresolved, eligible,
  case when eligible = 0 then null else round(100.0*unresolved/eligible,1) end rate_pct,
  case when eligible = 0  then 'NO DATA - alert'
       when eligible < 20 then 'INSUFFICIENT - counts only'
       when 100.0*unresolved/eligible > 5 then 'FAIL - alert'
       when 100.0*unresolved/eligible > 2 then 'WARN'
       else 'PASS' end as status, flagged, unk_cust, bad_date
from batches order by batch;
