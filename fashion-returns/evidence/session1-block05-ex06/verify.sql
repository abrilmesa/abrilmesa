-- Block 05 · Ex06 · every number used in the two-minute defense (read-only)
select 'captured cash RAW / SILVER / GOLD' fact,
  (select sum(amount::numeric) from raw.payments where status='Captured')||' / '||
  (select sum(amount) from silver.payments where status='Captured')||' / '||
  (select sum(captured_amount) from gold.fct_orders) value
union all select 'orders / payments kept', (select count(*) from gold.fct_orders)||' / '||(select count(payment_id) from gold.fct_orders)
union all select 'contract checks passing', (select count(*) filter (where pass)||' of '||count(*) from gold.contract_checks)
union all select 'C5 clean Captured orders: revenue = payment', (select actual from gold.contract_checks where check_name like 'C5%')
union all select 'issue rate by channel', (select string_agg(channel||' '||round(100.0*count_i/n,1)||'%', ' | ' order by channel)
  from (select channel, count(*) n, count(*) filter (where dq_issues is not null) count_i from gold.fct_orders group by 1) x)
union all select 'orders with unresolved issue / id range', (select count(*)||' / '||min(order_id)||'-'||max(order_id)
  from gold.fct_orders where order_date_status<>'valid' or has_flagged_line or not customer_known)
union all select 'store orders quarantined (no store_id)', (select count(*)::text from silver.quarantine_store_attribution)
union all select 'Midwest+Northeast store types', (select string_agg(distinct store_type, ', ') from raw.stores where region in ('Midwest','Northeast'));
