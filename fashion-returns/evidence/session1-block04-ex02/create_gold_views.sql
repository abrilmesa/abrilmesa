create schema if not exists gold;
revoke all on schema gold from anon, authenticated;
comment on schema gold is 'Session 1 Block 04: analysis layer for dashboards. Views built only from silver.* (and raw.* for control counts). raw is never modified.';

-- Line grain: one row per line_id
create or replace view gold.fct_order_lines as
select l.line_id, l.order_id, l.product_id,
       coalesce(p.category, 'Unknown product') as category,
       l.quantity, l.unit_price, l.discount_pct,
       l.copies_in_raw, l.anomaly_flag,
       (l.anomaly_flag is null) as metric_included,
       l.line_value,            -- NULL when flagged: excluded from revenue metrics, row kept
       l.line_value_raw,
       l.product_known
from silver.order_lines l
left join silver.products p using (product_id);

-- Order grain: one row per order_id (payments are 1:1 with orders)
create or replace view gold.fct_orders as
with l as (
  select order_id, count(*) as n_lines, sum(quantity) as units,
         bool_or(anomaly_flag is not null) as has_flagged_line,
         sum(copies_in_raw - 1) as dup_copies_removed,
         sum(line_value) as line_value_clean
  from silver.order_lines group by order_id)
select o.order_id, o.customer_id, o.customer_known,
       coalesce(c.region, 'Unknown') as customer_region,
       o.channel, o.order_status, o.shipping_region,
       o.order_date, o.order_date_status,
       date_trunc('month', o.order_date)::date as order_month,
       p.payment_id, p.status as payment_status, p.amount as payment_amount,
       case when p.status = 'Captured' then p.amount else 0 end as captured_amount,
       coalesce(l.n_lines, 0) as n_lines, l.units,
       coalesce(l.has_flagged_line, false) as has_flagged_line,
       coalesce(l.dup_copies_removed, 0) as dup_copies_removed,
       case when l.has_flagged_line then null else l.line_value_clean end as line_revenue,
       (o.order_date_status = 'valid' and not coalesce(l.has_flagged_line, false)) as clean_for_metrics,
       nullif(concat_ws('; ',
         case when not o.customer_known then 'unknown_customer' end,
         case when o.order_date_status <> 'valid' then 'unparseable_date' end,
         case when l.has_flagged_line then 'flagged_line' end,
         case when l.dup_copies_removed > 0 then 'duplicate_lines_removed' end), '') as dq_issues
from silver.orders o
left join silver.customers c using (customer_id)
left join silver.payments p using (order_id)
left join l using (order_id);

-- Quality summary: one row per data-quality check
create or replace view gold.dq_checks as
select * from (values
 (1,'order_lines','Exact duplicate line rows','rows in raw.order_lines',
    (select count(*) from raw.order_lines),
    (select coalesce(sum(copies_removed),0) from silver.removed_duplicate_lines),
    (select coalesce(sum(copies_removed),0) from silver.removed_duplicate_lines), 0::bigint,
    'Removed in SILVER (1 copy kept), logged in silver.removed_duplicate_lines'),
 (2,'customers','Region spelling variants','customers',
    (select count(*) from raw.customers),
    (select count(*) from silver.customers where region_rule='mapped_variant'),
    (select count(*) from silver.customers where region_rule='mapped_variant'),
    (select count(*) from silver.customers where region_rule='unresolved'),
    'Mapped to Northeast; region_raw kept'),
 (3,'products','Category spelling variants','products',
    (select count(*) from raw.products),
    (select count(*) from silver.products where category_rule<>'unchanged'),
    (select count(*) from silver.products where category_rule in ('mapped_variant','trim_case')),
    (select count(*) from silver.products where category_rule='unresolved'),
    'Electronic -> Electronics; HOME_ -> Home'),
 (4,'orders','Unparseable order_date','orders',
    (select count(*) from raw.orders),
    (select count(*) from silver.orders where order_date_status<>'valid'), 0::bigint,
    (select count(*) from silver.orders where order_date_status<>'valid'),
    'Kept, order_date NULL, excluded from time series'),
 (5,'customers','Missing signup_date','customers',
    (select count(*) from raw.customers),
    (select count(*) from silver.customers where signup_date_missing), 0::bigint,
    (select count(*) from silver.customers where signup_date_missing),
    'Kept NULL + flag, never imputed'),
 (6,'order_lines','Negative quantity','lines in silver.order_lines',
    (select count(*) from silver.order_lines),
    (select count(*) from silver.order_lines where anomaly_flag like 'negative_quantity%'), 0::bigint,
    (select count(*) from silver.order_lines where anomaly_flag like 'negative_quantity%'),
    'Kept, flagged, excluded from line revenue'),
 (7,'order_lines','Discount above 100 %','lines in silver.order_lines',
    (select count(*) from silver.order_lines),
    (select count(*) from silver.order_lines where anomaly_flag like '%discount_gt_1'), 0::bigint,
    (select count(*) from silver.order_lines where anomaly_flag like '%discount_gt_1'),
    'Kept, flagged, excluded from line revenue'),
 (8,'orders','Unknown customer_id','orders',
    (select count(*) from raw.orders),
    (select count(*) from silver.orders where not customer_known), 0::bigint,
    (select count(*) from silver.orders where not customer_known),
    'Kept, customer_region = Unknown'),
 (9,'order_lines','Unknown product_id','lines in silver.order_lines',
    (select count(*) from silver.order_lines),
    (select count(*) from silver.order_lines where not product_known), 0::bigint,
    (select count(*) from silver.order_lines where not product_known),
    'Kept, category = Unknown product'),
 (10,'orders','Store order without store key','Store-channel orders',
    (select count(*) from raw.orders where channel='Store'),
    (select count(*) from silver.quarantine_store_attribution), 0::bigint,
    (select count(*) from silver.quarantine_store_attribution),
    'Quarantined for store attribution only; revenue kept')
) as t(check_id, table_name, issue, denominator_label, denominator, initial_count, corrected_count, unresolved_count, treatment);

-- Contract acceptance checks
create or replace view gold.contract_checks as
select * from (values
 ('C1 fct_orders key unique', '600 rows = 600 distinct order_id',
   (select count(*)::text||' / '||count(distinct order_id) from gold.fct_orders),
   (select count(*)=count(distinct order_id) and count(*)=600 from gold.fct_orders)),
 ('C2 fct_order_lines key unique', '1189 rows = 1189 distinct line_id',
   (select count(*)::text||' / '||count(distinct line_id) from gold.fct_order_lines),
   (select count(*)=count(distinct line_id) and count(*)=1189 from gold.fct_order_lines)),
 ('C3 lines reconcile to RAW', 'gold lines + removed copies = raw lines (1201)',
   (select (select count(*) from gold.fct_order_lines)::text||' + '||(select sum(copies_removed) from silver.removed_duplicate_lines)||' = '||(select count(*) from raw.order_lines)),
   (select (select count(*) from gold.fct_order_lines)+(select sum(copies_removed) from silver.removed_duplicate_lines)=(select count(*) from raw.order_lines))),
 ('C4 captured cash reconciles to RAW', 'sum(captured_amount) = raw Captured payments',
   (select sum(captured_amount)::text from gold.fct_orders)||' vs '||(select sum(amount::numeric)::text from raw.payments where status='Captured'),
   (select sum(captured_amount) from gold.fct_orders)=(select sum(amount::numeric) from raw.payments where status='Captured')),
 ('C5 line revenue = payment (clean Captured orders)', '0 mismatches > 0.01',
   (select count(*)::text||' mismatches of '||(select count(*) from gold.fct_orders where payment_status='Captured' and line_revenue is not null) from gold.fct_orders where payment_status='Captured' and line_revenue is not null and abs(line_revenue-payment_amount)>0.01),
   (select count(*)=0 from gold.fct_orders where payment_status='Captured' and line_revenue is not null and abs(line_revenue-payment_amount)>0.01)),
 ('C6 no negative revenue in metrics', '0 rows with line_revenue < 0 or line_value < 0',
   ((select count(*) from gold.fct_orders where line_revenue<0)+(select count(*) from gold.fct_order_lines where line_value<0))::text,
   ((select count(*) from gold.fct_orders where line_revenue<0)+(select count(*) from gold.fct_order_lines where line_value<0))=0),
 ('C7 region domain', 'customer_region in 4 regions or Unknown',
   (select count(*)::text||' outside' from gold.fct_orders where customer_region not in ('Northeast','Midwest','South','West','Unknown')),
   (select count(*)=0 from gold.fct_orders where customer_region not in ('Northeast','Midwest','South','West','Unknown'))),
 ('C8 every line has its order', '0 lines without an order in fct_orders',
   (select count(*)::text from gold.fct_order_lines l where not exists (select 1 from gold.fct_orders o where o.order_id=l.order_id)),
   (select count(*)=0 from gold.fct_order_lines l where not exists (select 1 from gold.fct_orders o where o.order_id=l.order_id)))
) as t(check_name, rule, actual, pass);

revoke all on all tables in schema gold from anon, authenticated;