-- Block 05 · Ex02 · schema-contract check; the test copy lives only in pg_temp (session-temporary)
create temp view payments_test as   -- amount renamed + currency added
select payment_id, order_id, payment_date, amount as amount_usd, status, method, 'USD'::text as currency from raw.payments;
with expected(column_name) as (values ('payment_id'),('order_id'),('payment_date'),('amount'),('status'),('method')),
obs as (select case when table_schema='raw' then 'raw.payments' else 'payments_test' end obj, column_name
        from information_schema.columns
        where (table_schema='raw' and table_name='payments') or (table_schema like 'pg_temp%' and table_name='payments_test')),
chk as (select o.obj, e.column_name, case when x.column_name is null then 'FAIL' else 'ok' end r
        from expected e cross join (select distinct obj from obs) o
        left join obs x on x.obj=o.obj and x.column_name=e.column_name
        union all select obj, column_name, 'WARN' from obs x where column_name not in (select column_name from expected))
select obj as checked, count(*) filter (where r='ok') ok,
  coalesce(string_agg(column_name,', ') filter (where r='FAIL'),'-') missing_fail,
  coalesce(string_agg(column_name,', ') filter (where r='WARN'),'-') unexpected_warn,
  case when bool_or(r='FAIL') then 'STOP LOAD' when bool_or(r='WARN') then 'REVIEW' else 'PASS' end verdict
from chk group by obj order by obj;

-- Dependencies of GOLD on payments
select view_schema||'.'||view_name dependent_view, table_schema||'.'||table_name source, column_name
from information_schema.view_column_usage where view_schema='gold' and table_name='payments';

-- Expected to FAIL (run in the same session as the temp view): ERROR 42703 column "amount" does not exist
-- select sum(amount::numeric) as captured_cash from payments_test where status = 'Captured';

-- An existing view follows the rename silently (temp objects only)
create temp table payments_copy as select * from raw.payments;
create temp view captured_test as select sum(amount::numeric) captured from payments_copy where status='Captured';
alter table payments_copy rename column amount to amount_usd;
select (select captured from captured_test) view_still_returns, pg_get_viewdef('captured_test') view_definition_now;
