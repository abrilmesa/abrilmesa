-- Session 1 · Block 01 · Exercise 04 — data behind the two charts (SELECT only, raw unchanged)

-- Chart 1: rows per RAW table
select 'order_lines' t, count(*) n from raw.order_lines union all select 'orders', count(*) from raw.orders
union all select 'payments', count(*) from raw.payments  union all select 'customers', count(*) from raw.customers
union all select 'products', count(*) from raw.products  union all select 'regional_targets', count(*) from raw.regional_targets
union all select 'returns', count(*) from raw.returns    union all select 'stores', count(*) from raw.stores
order by n desc;   -- 1201, 600, 600, 150, 60, 36, 35, 20 = 2,702

-- Chart 2: orders per calendar month of order_date; unparseable values reported separately
-- Interpretation: order_date is an ISO calendar date YYYY-MM-DD (no time, no time zone).
with o as (
  select case when btrim(order_date) ~ '^\d{4}-\d{2}-\d{2}$'
               and pg_input_is_valid(btrim(order_date), 'date')
              then btrim(order_date)::date end as d
  from raw.orders)
select coalesce(to_char(date_trunc('month', d), 'YYYY-MM'), 'unparseable') as month,
       count(*) as orders, min(d) as first_day, max(d) as last_day, count(distinct d) as days_with_orders
from o group by 1 order by 1;
-- 2026-01 58 | 02 74 | 03 56 | 04 66 | 05 65 | 06 78 | 07 61 | 08 63 | 09 54 (last day 2026-09-27) | unparseable 25

-- Check for the observation: is September a real dip or a partial month?
-- 575 parsed orders / 270 days (2026-01-01..2026-09-27) = 2.13 per day; September 54 / 27 days = 2.0 per day.
