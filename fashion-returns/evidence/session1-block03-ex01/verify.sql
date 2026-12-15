-- Session 1 · Block 03 · Ex01 · Completeness profile (read-only on raw)
-- Missing = NULL, '' or whitespace-only. Denominator = rows of the field's own table.
-- Valid zeros and present-but-invalid values are counted separately, never as missing.

-- 1) Profile of every column in every raw table (lists only columns with missing, placeholder or zero values)
with t as (
  select 'customers' tbl, to_jsonb(x) j from raw.customers x union all
  select 'orders', to_jsonb(x) from raw.orders x union all
  select 'order_lines', to_jsonb(x) from raw.order_lines x union all
  select 'payments', to_jsonb(x) from raw.payments x union all
  select 'products', to_jsonb(x) from raw.products x union all
  select 'returns', to_jsonb(x) from raw.returns x union all
  select 'stores', to_jsonb(x) from raw.stores x union all
  select 'regional_targets', to_jsonb(x) from raw.regional_targets x)
select tbl, kv.key as col, count(*) as denominator,
  count(*) filter (where kv.value is null) as nulls,
  count(*) filter (where kv.value is not null and btrim(kv.value) = '') as blanks,
  count(*) filter (where kv.value ~ '^\s*-?0+(\.0+)?\s*$') as valid_zeros,
  count(*) filter (where lower(btrim(kv.value)) in ('null','n/a','na','none','-','?','unknown')) as placeholders
from t, jsonb_each_text(t.j) kv
group by 1, 2
having count(*) filter (where kv.value is null or btrim(kv.value) = '') > 0
    or count(*) filter (where kv.value ~ '^\s*-?0+(\.0+)?\s*$') > 0
    or count(*) filter (where lower(btrim(kv.value)) in ('null','n/a','na','none','-','?','unknown')) > 0
order by 1, 2;
-- Expected: customers.signup_date nulls 20 / 150 · order_lines.discount_pct zeros 1043 / 1201 · payments.amount zeros 45 / 600

-- 2) Spot check matched to the chart: customers.signup_date
select count(*) as denominator_rows,
       count(*) filter (where signup_date is null) as null_values,
       count(*) filter (where signup_date is not null and btrim(signup_date) = '') as blank_or_whitespace,
       count(*) filter (where signup_date is null or btrim(signup_date) = '') as missing_total,
       round(100.0 * count(*) filter (where signup_date is null or btrim(signup_date) = '') / count(*), 1) as missing_pct,
       count(*) filter (where btrim(signup_date) <> '' and signup_date !~ '^\d{4}-\d{2}-\d{2}$') as present_but_invalid,
       min(customer_id) filter (where signup_date is null) || '–' || max(customer_id) filter (where signup_date is null) as missing_id_range
from raw.customers;
-- Expected: 150 · 20 · 0 · 20 · 13.3 · 0 · C0025–C0044

-- 3) Consequence: orders and revenue of customers whose signup_date is missing
select count(distinct o.order_id) as orders,
       sum(p.amount::numeric) filter (where p.status = 'Captured') as captured_revenue
from raw.orders o join raw.customers c using (customer_id) join raw.payments p using (order_id)
where c.signup_date is null;
-- Expected: 95 orders · 47267.35 (of 280654.40 = 16.8 %)

-- 4) Valid zeros are not missing
select status, count(*) as n, count(*) filter (where amount::numeric = 0) as zero_amount from raw.payments group by 1;
-- Expected: Pending 46 (45 zero, all on Cancelled orders) · Captured 554 (0 zero)
