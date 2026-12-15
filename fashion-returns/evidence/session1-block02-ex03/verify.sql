-- Session 1 · Block 02 · Ex03 · Duplication caused by joins (read-only, RAW untouched)
-- Measure: payments.amount | Filter (identical everywhere): status = 'Captured' | Conversion: amount::numeric

-- 1) Totals before and after the potentially multiplying join
with base as (select * from raw.payments where status = 'Captured')
select 'A baseline: payments only (1 row per order)' as step,
       count(*) as rows, count(distinct order_id) as orders, sum(amount::numeric) as total_amount
from base
union all
select 'B joined to order_lines (1:N)', count(*), count(distinct b.order_id), sum(b.amount::numeric)
from base b join raw.order_lines l using (order_id)
union all
select 'C fix: aggregate lines to order grain first', count(*), count(distinct b.order_id), sum(b.amount::numeric)
from base b join (select order_id, count(*) as n_lines from raw.order_lines group by order_id) l using (order_id);
-- Expected: A 554 / 554 / 280654.40 · B 1101 / 554 / 646297.15 · C 554 / 554 / 280654.40

-- 2) One repeated key: order O00045
select p.order_id, p.amount::numeric as payment_amount, l.line_id, l.product_id, l.quantity,
       count(*) over (partition by l.line_id) as copies_of_line,
       count(*) over ()                       as joined_rows_for_order
from raw.payments p
join raw.order_lines l using (order_id)
where p.status = 'Captured' and p.order_id = 'O00045'
order by l.line_id;
-- Expected: 6 rows, 3 line_ids x 2 copies, each carrying 945.9

-- 3) Split of the inflation: fan-out vs exact duplicate lines
with base as (select * from raw.payments where status = 'Captured'),
     dl as (select distinct * from raw.order_lines)
select count(*) as rows_dedup, sum(b.amount::numeric) as total_dedup
from base b join dl using (order_id);
-- Expected: 1089 / 638418.95  -> fan-out +357,764.55 ; duplicates +7,878.20 (646,297.15 - 638,418.95)

-- 4) Control: joining to returns (0..1 per order) does not inflate
select count(*), sum(p.amount::numeric)
from raw.payments p left join raw.returns r using (order_id)
where p.status = 'Captured';
-- Expected: 554 / 280654.40
