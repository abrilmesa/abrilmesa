-- Block 03 · Ex05 · Issue rate by segment (read-only)
with o as (
  select o.order_id, o.channel, coalesce(c.region,'Unknown') region, o.order_date_status,
         exists (select 1 from silver.order_lines l where l.order_id=o.order_id and l.anomaly_flag is not null) anom
  from silver.orders o left join silver.customers c using (customer_id))
select 'region' dim, region seg, count(*) n, count(*) filter (where anom or order_date_status<>'valid') affected,
       round(100.0*count(*) filter (where anom or order_date_status<>'valid')/count(*),1) rate_pct from o group by region
union all
select 'channel', channel, count(*), count(*) filter (where anom or order_date_status<>'valid'),
       round(100.0*count(*) filter (where anom or order_date_status<>'valid')/count(*),1) from o group by channel
union all
select 'id_block', case when order_id<='O00050' then 'O00001-O00050' else 'O00051-O00600' end, count(*),
       count(*) filter (where anom or order_date_status<>'valid'),
       round(100.0*count(*) filter (where anom or order_date_status<>'valid')/count(*),1) from o group by 2
order by 1,2;
