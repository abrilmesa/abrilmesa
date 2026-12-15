-- Session 1 · Block 01 · Exercise 05 — checks behind the dictionary (SELECT only, raw unchanged)

-- Status vs payment: every Cancelled order has a Pending payment
select o.order_status, p.status, count(*) from raw.orders o join raw.payments p using(order_id) group by 1,2;
-- Completed/Captured 554 · Cancelled/Pending 46

-- Does payments.amount = sum(quantity * unit_price * (1 - discount_pct)) ?  (exact duplicate lines removed first)
with l as (select distinct * from raw.order_lines),
o as (select order_id, sum(quantity::numeric*unit_price::numeric*(1-discount_pct::numeric)) net,
             bool_or(discount_pct='1.5') has_15, bool_or(quantity='-1') has_neg from l group by 1)
select p.status, has_15, has_neg, count(*) orders, count(*) filter (where abs(p.amount::numeric - net) < 0.01) reconciles
from raw.payments p join o using(order_id) group by 1,2,3 order by 1,2,3;
-- Captured clean orders: 527 of 527 reconcile -> discount_pct is a fraction of the line value
-- Captured orders with 1.5 or -1 lines: 27, none reconcile as-is. Alternatives tested: 1.5 as 0 % (fits 5 of 11 orders with a 1.5 line),
-- 1.5 as 1.5 % (0), abs(quantity) (0), skipping -1 lines (0)

-- unit_price vs catalogue list price
select count(*) from raw.order_lines l join raw.products p using(product_id) where l.unit_price::numeric <> p.list_price::numeric; -- 0

-- shipping_region values
select shipping_region, count(*) from raw.orders group by 1;  -- 4 regions x 150

-- Does an order ship to the customer's home region? (region spellings mapped)
select count(*) joined, count(*) filter (where o.shipping_region = case when lower(replace(replace(c.region,'.',''),' ','')) in ('neast','northeast') then 'Northeast' else c.region end) same_region
from raw.orders o join raw.customers c using(customer_id);   -- 575 joined, 151 same region
