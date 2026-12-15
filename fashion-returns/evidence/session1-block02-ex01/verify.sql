-- Session 1 · Block 02 · Exercise 01 — Expected cardinalities (SELECT only, raw unchanged)

-- 1) Both sides of each candidate relationship (screenshot 01)
with parent(rel,k) as (
  select '1 customers → orders', customer_id from raw.customers
  union all select '2 orders → order_lines', order_id from raw.orders
  union all select '3 products → order_lines', product_id from raw.products
  union all select '4 orders → payments', order_id from raw.orders
  union all select '5 orders → returns', order_id from raw.orders),
child(rel,k) as (
  select '1 customers → orders', customer_id from raw.orders
  union all select '2 orders → order_lines', order_id from raw.order_lines
  union all select '3 products → order_lines', product_id from raw.order_lines
  union all select '4 orders → payments', order_id from raw.payments
  union all select '5 orders → returns', order_id from raw.returns),
ps as (select rel, count(*) parent_rows, count(distinct k) parent_keys from parent group by rel),
cs as (select c.rel, c.k, count(*) n, exists (select 1 from parent p where p.rel=c.rel and p.k=c.k) matched
       from child c group by 1,2)
select rel, parent_rows, parent_keys, sum(n) child_rows, count(*) child_keys, max(n) max_children_per_key,
       coalesce(sum(n) filter (where not matched),0) unmatched_child_rows,
       parent_keys - count(*) filter (where matched) parents_without_child
from ps join cs using(rel) group by rel, parent_rows, parent_keys order by rel;
-- customers→orders 150/150 | 600 rows, 171 keys, max 9 | 25 unmatched | 4 customers without orders
-- orders→order_lines 600/600 | 1201 rows, 600 keys, max 6 (3 after removing the 12 exact duplicates) | 0 | 0
-- products→order_lines 60/60 | 1201 rows, 85 keys, max 28 | 25 unmatched | 0
-- orders→payments 600/600 | 600 rows, 600 keys, max 1 | 0 | 0      -> 1:1
-- orders→returns 600/600 | 35 rows, 35 keys, max 1 | 0 | 565        -> 1:0..1

-- 2) What do the unmatched keys look like?
select min(customer_id), max(customer_id) from raw.orders o
 where not exists (select 1 from raw.customers c where c.customer_id = o.customer_id);   -- C9000..C9024 (customers are C0001..C0150)
select min(product_id), max(product_id) from raw.order_lines l
 where not exists (select 1 from raw.products p where p.product_id = l.product_id);      -- P955..P979 (products are P001..P060)

-- 3) Lines per order after removing exact duplicates
select min(c), max(c) from (select order_id, count(*) c from (select distinct * from raw.order_lines) d group by 1) a;  -- 1..3

-- 4) Proposed (not a key): regional_targets vs orders on month + shipping_region
select count(*) from raw.regional_targets t where exists (
  select 1 from raw.orders o where o.order_date ~ '^\d{4}-\d\d-\d\d$'
   and to_char(o.order_date::date,'YYYY-MM') = t.month and o.shipping_region = t.region);  -- 36 of 36 have orders
