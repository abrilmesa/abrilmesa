-- Block 04 · Ex02 · Building GOLD: objects, access, sample and checks (read-only)
select table_name, (select string_agg(distinct grantee, ',') from information_schema.role_table_grants g
        where g.table_schema = 'gold' and g.table_name = v.table_name) as grantees
from information_schema.views v where table_schema = 'gold';

select has_schema_privilege('anon', 'gold', 'USAGE') as anon_can_use_gold;  -- false

select (select count(*) from raw.orders) + (select count(*) from raw.order_lines) + (select count(*) from raw.payments)
     + (select count(*) from raw.customers) + (select count(*) from raw.products) + (select count(*) from raw.returns)
     + (select count(*) from raw.stores) + (select count(*) from raw.regional_targets) as raw_total_rows;  -- 2702

select (select count(*) from gold.fct_orders) as orders, (select count(*) from gold.fct_order_lines) as lines;

select order_id, n_lines, dup_copies_removed, line_revenue, payment_amount, dq_issues
from gold.fct_orders where order_id = 'O00045';

select check_name, actual, pass from gold.contract_checks;

select coalesce(dq_issues, 'clean') as issues, count(*) from gold.fct_orders group by 1 order by 2 desc;
