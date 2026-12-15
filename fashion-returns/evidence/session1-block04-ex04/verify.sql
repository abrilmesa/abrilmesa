-- Block 04 · Ex04 · dashboard values vs GOLD, same filter (read-only)
-- filter: channel = Store, region = All  (snapshot 15 Dec 2026)
select 'orders in filter' metric, count(*)::text value from gold.fct_orders where channel='Store'
union all select 'orders with >=1 issue', count(*) filter (where dq_issues is not null)::text from gold.fct_orders where channel='Store'
union all select 'still unresolved', count(*) filter (where order_date_status<>'valid' or has_flagged_line or not customer_known)::text
 from gold.fct_orders where channel='Store'
union all select 'clean for metrics', count(*) filter (where clean_for_metrics)::text from gold.fct_orders where channel='Store'
union all select 'captured cash', sum(captured_amount)::text from gold.fct_orders where channel='Store'
union all select 'GOLD reconciles / Captured', count(*) filter (where abs(line_revenue-payment_amount)<=0.01)||' / '||count(*)
 from gold.fct_orders where channel='Store' and payment_status='Captured'
union all select 'unknown customer / bad date / flagged',
 count(*) filter (where not customer_known)||' / '||count(*) filter (where order_date_status<>'valid')||' / '||count(*) filter (where has_flagged_line)
 from gold.fct_orders where channel='Store';

-- issue counts shown in views 1 and 5
select check_id, issue, denominator, initial_count, corrected_count, unresolved_count from gold.dq_checks order by check_id;
