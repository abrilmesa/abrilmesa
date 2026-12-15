-- Session 1 · Block 01 · Exercise 03 — Grain and keys (SELECT only, raw unchanged)

-- 1) Missing keys + uniqueness for every proposed key (screenshot 01)
with k(tbl, proposed_key, rows, missing, distinct_keys) as (
 select 'customers','customer_id',count(*),count(*) filter (where nullif(btrim(customer_id),'') is null),count(distinct customer_id) from raw.customers
 union all select 'products','product_id',count(*),count(*) filter (where nullif(btrim(product_id),'') is null),count(distinct product_id) from raw.products
 union all select 'orders','order_id',count(*),count(*) filter (where nullif(btrim(order_id),'') is null),count(distinct order_id) from raw.orders
 union all select 'order_lines','line_id',count(*),count(*) filter (where nullif(btrim(line_id),'') is null),count(distinct line_id) from raw.order_lines
 union all select 'order_lines','order_id + product_id',count(*),count(*) filter (where nullif(btrim(order_id),'') is null or nullif(btrim(product_id),'') is null),count(distinct (order_id,product_id)) from raw.order_lines
 union all select 'payments','payment_id',count(*),count(*) filter (where nullif(btrim(payment_id),'') is null),count(distinct payment_id) from raw.payments
 union all select 'returns','return_id',count(*),count(*) filter (where nullif(btrim(return_id),'') is null),count(distinct return_id) from raw.returns
 union all select 'stores','store_id',count(*),count(*) filter (where nullif(btrim(store_id),'') is null),count(distinct store_id) from raw.stores
 union all select 'regional_targets','month + region',count(*),count(*) filter (where nullif(btrim(month),'') is null or nullif(btrim(region),'') is null),count(distinct (month,region)) from raw.regional_targets)
select *, rows - distinct_keys as duplicates,
       case when missing = 0 and rows = distinct_keys then 'unique' else 'NOT unique' end as verdict
from k;

-- 2) Drill-down on order_lines.line_id: are the duplicates exact copies or conflicting lines?
select
 (select count(*) from (select line_id from raw.order_lines group by 1 having count(*) > 1) a)                       as dup_line_ids,        -- 12
 (select max(c) from (select count(*) c from raw.order_lines group by line_id) a)                                       as max_copies,          -- 2
 (select count(*) from (select line_id from raw.order_lines group by 1
     having count(distinct (order_id,product_id,quantity,unit_price,discount_pct)) > 1) a)                               as dup_ids_conflicting, -- 0
 (select count(*) from (select distinct * from raw.order_lines) a)                                                       as distinct_full_rows,  -- 1189
 (select count(*) from (select order_id, product_id from (select distinct * from raw.order_lines) d
     group by 1,2 having count(*) > 1) a)                                                                                as same_product_twice_after_dedup; -- 12

-- 3) 1:1 checks used to describe grain
select count(*) rows, count(distinct order_id) orders from raw.payments;  -- 600 / 600 -> one payment per order
select count(*) rows, count(distinct order_id) orders from raw.returns;   -- 35 / 35  -> at most one return per order
select count(*) rows, count(distinct target_id) ids from raw.regional_targets; -- 36 / 36 (surrogate id also unique)
