-- Session 1 · Block 01 · Exercise 02 — Data types and meaning
-- SELECT only. Nothing in raw is changed (raw stays read-only; changes go to SILVER/GOLD later).

-- 1) Every column is stored as TEXT in raw
select table_name, column_name, data_type
from information_schema.columns where table_schema = 'raw' order by 1, ordinal_position;

-- 2) Profile examples
select order_date, count(*) from raw.orders where order_date !~ '^\d{4}-\d{2}-\d{2}$' group by 1;   -- not-a-date: 25
select discount_pct, count(*) from raw.order_lines group by 1 order by 1;                              -- 0:1043, 0.1:133, 1.5:25
select quantity, count(*) from raw.order_lines group by 1 order by 1;                                  -- -1:30
select region, count(*) from raw.customers group by 1 order by 1;                                      -- 6 spellings
select '"' || category || '"' as category, count(*) from raw.products group by 1 order by 1;          -- 'HOME ' trailing space
select count(*) filter (where signup_date is null) as signup_null from raw.customers;                   -- 20
select status, count(*) filter (where amount::numeric = 0) as zero_amount from raw.payments group by 1; -- 45 Pending

-- 3) DRY RUN of the two proposed rules (screenshot 01)
with d as (
  select order_date as raw_value,
    case when order_date is null or btrim(order_date) = '' then 'missing'
         when btrim(order_date) !~ '^\d{4}-\d{2}-\d{2}$' then 'invalid_format'
         when not pg_input_is_valid(btrim(order_date), 'date') then 'invalid_date'
         else 'ok' end as status
  from raw.orders),
x as (
  select discount_pct as raw_value,
    case when discount_pct is null or btrim(discount_pct) = '' then 'missing'
         when not pg_input_is_valid(btrim(discount_pct), 'numeric') then 'not_numeric'
         when btrim(discount_pct)::numeric < 0 or btrim(discount_pct)::numeric >= 1 then 'out_of_range'
         else 'ok' end as status
  from raw.order_lines)
select 'orders.order_date -> date' as field, status, count(*) as rows,
       case when status = 'ok' then min(raw_value) || ' ... ' || max(raw_value)
            else string_agg(distinct raw_value, ', ') end as raw_values_seen
from d group by status
union all
select 'order_lines.discount_pct -> fraction', status, count(*), string_agg(distinct raw_value, ', ')
from x group by status
order by 1, 2;
-- discount ok 1176 | out_of_range 25 (1.5) | order_date invalid_format 25 (not-a-date) | ok 575
