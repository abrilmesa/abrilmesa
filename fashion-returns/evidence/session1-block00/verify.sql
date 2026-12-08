-- Session 1 · Block 00 · run in the Supabase SQL Editor (separate student project)
-- 1) Simple row count per RAW table (expected total 2,702)
select 'customers' as table_name, count(*) from raw.customers
union all select 'products', count(*) from raw.products
union all select 'orders', count(*) from raw.orders
union all select 'order_lines', count(*) from raw.order_lines
union all select 'payments', count(*) from raw.payments
union all select 'returns', count(*) from raw.returns
union all select 'stores', count(*) from raw.stores
union all select 'regional_targets', count(*) from raw.regional_targets;

-- 2) Content check: MD5 of all rows (columns joined by ',', NULL -> '', rows sorted, joined by newline).
--    Compared with the same MD5 computed from each CSV (header removed, CRLF stripped, LC_ALL=C sort).
with t(name) as (values ('customers'),('products'),('orders'),('order_lines'),('payments'),('returns'),('stores'),('regional_targets'))
select name,
  (xpath('/row/m/text()', query_to_xml(format(
    $q$select md5(string_agg(l, E'\n' order by l collate "C")) as m
       from (select (select string_agg(coalesce(value,''), ',') from json_each_text(to_json(x))) l from raw.%I x) s$q$, name),
    false, true, '')))[1]::text as md5
from t;

-- 3) Malformed values are preserved (examples)
select count(*) filter (where category <> trim(category)) as category_with_trailing_space from raw.products;
select count(*) filter (where signup_date is null) as missing_signup_date from raw.customers;
select count(*) filter (where quantity like '-%') as negative_quantity from raw.order_lines;

-- 4) RAW is read-only: this must fail with "Preserve RAW. Transform in SILVER/GOLD."
-- update raw.stores set store_id = store_id;
