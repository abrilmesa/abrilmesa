-- Session 1 · Block 02 · Ex05 · Adversarial check: two joins to regional_targets (read-only, RAW untouched)
-- Question: Captured revenue vs revenue_target. Same input, filter (status = 'Captured') and conversion (amount::numeric).

-- 1) Verification check: match counts and measure under both join definitions
with sales as (
  select o.order_id, o.shipping_region as region, p.amount::numeric as amount,
         case when o.order_date ~ '^\d{4}-\d{2}-\d{2}$' then left(o.order_date, 7) end as month  -- 'not-a-date' -> null
  from raw.payments p join raw.orders o using (order_id)
  where p.status = 'Captured')
select 'J1 partial key: region only' as join_def,
       count(*) filter (where t.target_id is not null) as matched_rows,
       count(*) filter (where t.target_id is null)     as unmatched_rows,
       sum(s.amount) filter (where t.target_id is not null) as matched_revenue
from sales s left join raw.regional_targets t on t.region = s.region
union all
select 'J2 full key: region + month', count(*) filter (where t.target_id is not null),
       count(*) filter (where t.target_id is null), sum(s.amount) filter (where t.target_id is not null)
from sales s left join raw.regional_targets t on t.region = s.region and t.month = s.month
union all
select 'input: Captured payments', count(*), count(*) filter (where month is null), sum(amount) from sales;
-- Expected: J1 4986 / 0 / 2525889.60 · J2 531 / 23 / 269852.40 · input 554 / 23 / 280654.40

-- 2) Diagnostic case: O00094 under J1 (9 target rows, only one has the right month)
select p.order_id, o.order_date, o.shipping_region, p.amount::numeric as amount,
       t.target_id, t.month as target_month, t.revenue_target,
       (t.month = left(o.order_date, 7)) as j2_keeps_it
from raw.payments p join raw.orders o using (order_id)
join raw.regional_targets t on t.region = o.shipping_region
where p.status = 'Captured' and p.order_id = 'O00094'
order by t.month;
-- Expected: 9 rows (T018…T026), j2_keeps_it = true only for T002 (2026-03)

-- 3) Midwest attainment per month under both joins (data behind the chart)
with sales as (
  select o.shipping_region as region, p.amount::numeric as amount,
         case when o.order_date ~ '^\d{4}-\d{2}-\d{2}$' then left(o.order_date, 7) end as month
  from raw.payments p join raw.orders o using (order_id)
  where p.status = 'Captured'),
j1 as (select t.region, t.month, t.revenue_target::numeric tgt, sum(s.amount) rev
       from sales s join raw.regional_targets t on t.region = s.region group by 1,2,3),
j2 as (select t.region, t.month, sum(s.amount) rev
       from sales s join raw.regional_targets t on t.region = s.region and t.month = s.month group by 1,2)
select j1.region, j1.month, j1.tgt,
       j1.rev as j1_rev, round(100 * j1.rev / j1.tgt, 1) as j1_pct,
       j2.rev as j2_rev, round(100 * j2.rev / j1.tgt, 1) as j2_pct
from j1 left join j2 using (region, month)
where j1.region = 'Midwest' order by j1.month;
-- Expected: J1 65610.55 every month (96.7–108.5 %); J2 3380.30–10550.60 (5.1–16.7 %)
