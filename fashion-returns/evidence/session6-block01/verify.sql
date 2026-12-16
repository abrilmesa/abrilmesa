-- Session 6 · Block 1 · verification queries (project ssrrxhwxgjrpminymyvs)
-- D2, D3 and D5 end with RAISE EXCEPTION so the whole block is rolled back.

-- Session 6 · D1 Complete and consistent (fashion-returns app database, read-only)
select 'null keys in sales (sale_line_id, order_id, variant_id)' check_, count(*) filter
  (where sale_line_id is null or order_id is null or variant_id is null) n from public.sales
union all select 'duplicate sale_line_id', count(*) - count(distinct sale_line_id) from public.sales
union all select 'duplicate return_id', count(*) - count(distinct return_id) from public.returns
union all select 'line returned more units than sold', count(*) from (select s.sale_line_id
  from public.sales s join public.returns r using (sale_line_id)
  group by s.sale_line_id, s.units_sold having count(*) > s.units_sold) x
union all select 'refunds above line revenue', count(*) from (select s.sale_line_id
  from public.sales s join public.returns r using (sale_line_id)
  group by s.sale_line_id, s.sales_amount_usd having sum(r.refund_usd) > s.sales_amount_usd) x
union all select 'return dated before delivery', count(*) from public.returns r
  join public.sales s using (sale_line_id) where r.return_date < s.delivered_date
union all select 'net price above list price', count(*) from public.sales s
  join public.variants v using (variant_id) join public.products p using (product_id)
  where s.net_unit_price_usd > p.list_price_usd
union all select 'amount <> units x price', count(*) from public.sales
  where sales_amount_usd <> units_sold * net_unit_price_usd
union all select 'rows checked: sales / returns', (select count(*) from public.sales) * 0
  + (select count(*) from public.sales);

-- D2 Two people, one record
do $$
declare line text; u int; a jsonb; b jsonb; after_units int; edits int;
begin
  select s.sale_line_id, s.units_sold into line, u from public.sales s
   where not exists (select 1 from public.practice_edits e where e.sale_line_id = s.sale_line_id)
     and not exists (select 1 from public.returns r where r.sale_line_id = s.sale_line_id)
     and s.units_sold between 2 and 10
   order by s.sale_line_id limit 1;
  a := public.fashion_update_units_sold_v1(line, u, 0, u + 1, 'D2 test tab A - rolled back');
  b := public.fashion_update_units_sold_v1(line, u, 0, u + 2, 'D2 test tab B - rolled back');
  select units_sold into after_units from public.sales where sale_line_id = line;
  select count(*) into edits from public.practice_edits where sale_line_id = line;
  raise exception 'ROLLBACK_ON_PURPOSE line=% start=% | tab A=% | tab B=% | units after=% edits after=%',
    line, u, a->>'state', b->>'state', after_units, edits;
end $$;

-- D3 Volume x100
do $$
declare t0 timestamptz; ms1 numeric; ms100 numeric; n1 bigint; n100 bigint;
begin
  create temp table s100 on commit drop as select s.*, k from public.sales s cross join generate_series(1,100) k;
  create temp table r100 on commit drop as select r.*, k from public.returns r cross join generate_series(1,100) k;
  select count(*) into n1 from public.sales;  select count(*) into n100 from s100;
  t0 := clock_timestamp();
  perform count(*) from (select date_trunc('month', s.sale_date) m, s.variant_id, sum(s.units_sold) u,
      sum(coalesce(r.returned_units,0)) ret, sum(coalesce(r.refund_usd,0)) ref
    from public.sales s left join public.returns r using (sale_line_id) group by 1, 2) q;
  ms1 := round(extract(epoch from clock_timestamp() - t0) * 1000, 1);
  t0 := clock_timestamp();
  perform count(*) from (select date_trunc('month', s.sale_date) m, s.variant_id, sum(s.units_sold) u,
      sum(coalesce(r.returned_units,0)) ret, sum(coalesce(r.refund_usd,0)) ref
    from s100 s left join r100 r on r.sale_line_id = s.sale_line_id and r.k = s.k group by 1, 2) q;
  ms100 := round(extract(epoch from clock_timestamp() - t0) * 1000, 1);
  raise exception E'ROLLBACK_ON_PURPOSE\nx1   : % sales rows -> % ms\nx100 : % sales rows -> % ms (target < 1000 ms)\nverdict: %',
    n1, ms1, n100, ms100, case when ms100 < 1000 then 'PASS' else 'FAIL - too slow at x100' end;
end $$;

-- D5 Public key (role anon) cannot change data
do $$
declare r text := '';
begin
  set local role anon;
  begin update public.sales set units_sold = 1 where sale_line_id = 'S000006'; r := r || 'UPDATE sales: ALLOWED | ';
    exception when others then r := r || 'UPDATE sales: ' || sqlstate || ' ' || sqlerrm || E'\n'; end;
  begin insert into public.practice_edits(sale_line_id, field, old_value, new_value, reason) values ('S000006','units_sold','2','1','anon test');
    r := r || 'INSERT edits: ALLOWED | ';
    exception when others then r := r || 'INSERT practice_edits: ' || sqlstate || ' ' || sqlerrm || E'\n'; end;
  begin perform public.fashion_update_units_sold_v1('S000006', 2, 0, 1, 'anon write attempt test');
    r := r || 'RPC write: ALLOWED | ';
    exception when others then r := r || 'RPC update_units_sold: ' || sqlstate || ' ' || sqlerrm || E'\n'; end;
  begin delete from public.agent_results; r := r || 'DELETE: ALLOWED | ';
    exception when others then r := r || 'DELETE agent_results: ' || sqlstate || ' ' || sqlerrm || E'\n'; end;
  begin perform count(*) from public.sales; r := r || 'SELECT sales: ALLOWED | ';
    exception when others then r := r || 'SELECT sales: ' || sqlstate || ' ' || sqlerrm || E'\n'; end;
  begin perform public.fashion_dashboard_v1(); r := r || 'Dashboard RPC read: allowed (intended, read-only)';
    exception when others then r := r || 'Dashboard RPC: ' || sqlstate; end;
  raise exception E'ROLLBACK_ON_PURPOSE as anon:\n%', r;
end $$;

-- D6 Trace the last correction
select 'practice_edits' as source, e.sale_line_id || ' ' || e.field as what,
       e.old_value::text || ' → ' || e.new_value::text as before_after,
       to_char(e.edited_at at time zone 'UTC','YYYY-MM-DD HH24:MI') as when_utc,
       'MISSING (no column)' as who, left(e.reason, 45) || '…' as why
  from public.practice_edits e
union all
select 'ai_action_log', a.action || ' ' || a.category || ' ' || a.month,
       a.decision || ' → ' || coalesce(a.result_state,'-'),
       to_char(a.decided_at at time zone 'UTC','YYYY-MM-DD HH24:MI'),
       a.approver || ' (typed, unverified)', left(a.title, 45) || '…'
  from public.ai_action_log a
order by when_utc desc;
