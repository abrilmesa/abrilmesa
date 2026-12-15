-- Block 04 · Ex06 · test batch TEST-2026-12-15, isolated in a read-only CTE (nothing is inserted into raw)
-- Before (RAW only) vs after (RAW + batch) with the same SILVER rules
with batch_lines(test_label,line_id,order_id,product_id,quantity,unit_price,discount_pct) as (values
 ('T4 normal line','L900001','O90001','P001','2','50.0','0'),
 ('T5 exact duplicate of L900001','L900001','O90001','P001','2','50.0','0'),
 ('T6 negative quantity','L900002','O90001','P002','-3','30.0','0'),
 ('T7 discount 1.5','L900003','O90002','P003','1','20.0','1.5'),
 ('T8 unknown product P999','L900004','O90002','P999','1','10.0','0'),
 ('T9 missing parent order O99999','L900005','O99999','P004','1','10.0','0'),
 ('T10 near-duplicate of L900001, new line_id','L900006','O90001','P001','2','50.0','0')),
batch_orders(test_label,order_id,customer_id,order_date,channel) as (values
 ('T2 normal order, new customer C0151','O90001','C0151','2026-10-02','Online'),
 ('T3 unknown customer + bad date + channel Kiosk','O90002','C9999','tomorrow','Kiosk')),
batch_customers(test_label,customer_id,region,signup_date) as (values
 ('T1 new customer, region typo Nort East','C0151','Nort East','2026-10-01')),
t_lines as (select line_id,order_id,product_id,quantity,unit_price,discount_pct,'RAW' src from raw.order_lines
            union all select line_id,order_id,product_id,quantity,unit_price,discount_pct,'BATCH' from batch_lines),
t_orders as (select order_id,customer_id,order_date,channel,'RAW' src from raw.orders union all select order_id,customer_id,order_date,channel,'BATCH' from batch_orders),
t_customers as (select customer_id,region,signup_date,'RAW' src from raw.customers union all select customer_id,region,signup_date,'BATCH' from batch_customers),
-- same SILVER rules
s_lines as (select line_id,order_id,product_id,max(src) src,count(*) copies,
   case when quantity::numeric<0 then 'negative_quantity' when discount_pct::numeric>1 then 'discount_gt_1' end anomaly_flag,
   exists(select 1 from raw.products p where p.product_id=g.product_id) product_known
  from t_lines g group by line_id,order_id,product_id,quantity,unit_price,discount_pct),
s_customers as (select customer_id,src,case when btrim(lower(region)) in ('northeast','north east','n. east') then 'Northeast' when btrim(lower(region)) in ('midwest','south','west') then initcap(btrim(region)) end region,
   case when region in ('Northeast','Midwest','South','West') then 'unchanged' when btrim(lower(region)) in ('north east','n. east') then 'mapped_variant' else 'unresolved' end region_rule from t_customers),
s_orders as (select order_id,src,channel,case when order_date ~ '^\d{4}-\d{2}-\d{2}$' then 'valid' else 'unparseable' end date_status,
   exists(select 1 from t_customers c where c.customer_id=o.customer_id) customer_known from t_orders o),
res as (
 select 'Exact duplicate lines removed' chk, (select count(*) from raw.order_lines)-(select count(distinct (line_id,order_id,product_id,quantity,unit_price,discount_pct)) from raw.order_lines) before_n,
        (select sum(copies-1) from s_lines) after_n
 union all select 'Lines flagged negative_quantity',30,(select count(*) from s_lines where anomaly_flag='negative_quantity')
 union all select 'Lines flagged discount_gt_1',25,(select count(*) from s_lines where anomaly_flag='discount_gt_1')
 union all select 'Lines with unknown product',25,(select count(*) from s_lines where not product_known)
 union all select 'Orders with unknown customer',25,(select count(*) from s_orders where not customer_known)
 union all select 'Orders with unparseable date',25,(select count(*) from s_orders where date_status='unparseable')
 union all select 'Customers region unresolved',0,(select count(*) from s_customers where region_rule='unresolved')
 union all select 'Lines whose order does not exist (no SILVER rule)',0,(select count(*) from s_lines l where not exists(select 1 from t_orders o where o.order_id=l.order_id))
 union all select 'Orders with channel outside Online/Store/Partner (no SILVER rule)',0,(select count(*) from s_orders where channel not in ('Online','Store','Partner')))
select chk as check_name, before_n as before_batch, after_n as after_batch from res;


-- T11 limitation: one non-numeric quantity breaks the whole cast (expected ERROR 22P02)
with batch(test_label, line_id, quantity) as (values ('T4 normal','L900001','2'), ('T11 non-numeric quantity','L900007','two'))
select test_label, line_id, quantity::int as quantity from batch;
