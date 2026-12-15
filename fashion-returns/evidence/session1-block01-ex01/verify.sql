-- Session 1 · Block 01 · Exercise 01 — read-only checks on schema raw (no data changed)
select count(*) as orders_rows from raw.orders;            -- 600
select count(*) as order_lines_rows from raw.order_lines;  -- 1201

-- Table map: rows and distinct keys
select 'customers' t, count(*) n, count(distinct customer_id) k from raw.customers
union all select 'products', count(*), count(distinct product_id) from raw.products
union all select 'orders', count(*), count(distinct order_id) from raw.orders
union all select 'order_lines', count(*), count(distinct line_id) from raw.order_lines
union all select 'payments', count(*), count(distinct payment_id) from raw.payments
union all select 'returns', count(*), count(distinct return_id) from raw.returns
union all select 'stores', count(*), count(distinct store_id) from raw.stores
union all select 'regional_targets', count(*), count(distinct target_id) from raw.regional_targets;

-- Why orders is central: other tables point to it
select
 (select count(distinct ol.order_id) from raw.order_lines ol join raw.orders o using(order_id)) lines_orders_found,   -- 600 of 600
 (select count(distinct p.order_id)  from raw.payments p    join raw.orders o using(order_id)) payment_orders_found, -- 600 of 600
 (select count(distinct r.order_id)  from raw.returns r     join raw.orders o using(order_id)) return_orders_found,  -- 35 of 35
 (select count(distinct o.customer_id) from raw.orders o join raw.customers c using(customer_id)) order_customers_found; -- 146 of 171
