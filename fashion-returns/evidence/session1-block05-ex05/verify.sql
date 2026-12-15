-- Block 05 · Ex05 · same batch processed twice (session-temporary tables only; RAW untouched)
create temp table batch(line_id text, order_id text, product_id text, quantity text, unit_price text, discount_pct text);
insert into batch values ('L800001','O80001','P001','2','50.0','0'), ('L800002','O80001','P002','1','30.0','0.1'),
 ('L800003','O80002','P003','3','20.0','0'), ('L800004','O80003','P004','1','10.0','0'), ('L800005','O80003','P005','4','12.5','0.2');
create temp table land_append as select * from batch where false;                              -- A
create temp table tgt_upsert (like batch); alter table tgt_upsert add primary key (line_id);    -- C
create temp view silver_rule as select line_id, order_id, product_id, quantity::int q, unit_price::numeric p,
  discount_pct::numeric d, count(*) copies from land_append group by 1,2,3,4,5,6;                -- B
create temp table runlog(run int, rule text, out_rows int, keys int, line_value numeric, dup_logged int);
do $$ begin for r in 1..2 loop
  insert into land_append select * from batch;
  insert into tgt_upsert select * from batch on conflict (line_id) do nothing;
  insert into runlog select r,'A append',count(*),count(distinct line_id),
    round(sum(quantity::int*unit_price::numeric*(1-discount_pct::numeric)),2),null from land_append;
  insert into runlog select r,'B SILVER dedup',count(*),count(distinct line_id),round(sum(q*p*(1-d)),2),sum(copies-1) from silver_rule;
  insert into runlog select r,'C upsert line_id',count(*),count(distinct line_id),
    round(sum(quantity::int*unit_price::numeric*(1-discount_pct::numeric)),2),null from tgt_upsert;
end loop; end $$;
select r.*, (select count(*) from raw.order_lines) raw_lines from runlog r order by rule, run;
