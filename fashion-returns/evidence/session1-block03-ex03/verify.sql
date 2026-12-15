-- Block 03 · Ex03 · Types, formats and domains (read-only)
select region_rule, region_raw, region, count(*) from silver.customers group by 1,2,3 order by 1,2;
select category_rule, '['||category_raw||']' raw_value, category, count(*) from silver.products group by 1,2,3 order by 1,2;
select order_date_status, count(*), min(order_date), max(order_date) from silver.orders group by 1;
select signup_date_missing, count(*) from silver.customers group by 1;
-- Before/after example rows
select customer_id, region_raw, region, region_rule from silver.customers where customer_id = 'C0002';
select product_id, '['||category_raw||']', category, category_rule from silver.products where product_id = 'P001';
select order_id, order_date_raw, order_date, order_date_status from silver.orders where order_id = 'O00026';
-- Effect: customer region = shipping region (raw 131 -> silver 151)
select (select count(*) from raw.orders o join raw.customers c using (customer_id) where c.region = o.shipping_region) raw_match,
       (select count(*) from silver.orders o join silver.customers c using (customer_id) join raw.orders r using (order_id) where c.region = r.shipping_region) silver_match;
-- Tableau rule check: orders by customer_region domain (raw labels)
select case when c.region is null then 'Missing (no customer match)'
            when c.region in ('Northeast','Midwest','South','West') then 'Valid'
            else 'Outside domain' end region_check, count(*)
from raw.orders o left join raw.customers c using (customer_id) group by 1 order by 1;
