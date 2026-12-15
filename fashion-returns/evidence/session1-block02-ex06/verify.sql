-- Session 1 · Block 02 · Ex06 · Ambiguous relationship: Store-channel orders -> stores
-- RAW is read only. The quarantine lives in SILVER.

-- 0) Evidence of ambiguity: profile per shipping region
with so as (select o.*, p.status pst, p.amount::numeric amt
            from raw.orders o left join raw.payments p using (order_id) where o.channel = 'Store'),
     st as (select region, count(*) n_stores, string_agg(distinct store_type, ',') types from raw.stores group by 1)
select so.shipping_region, st.n_stores, st.types, count(*) orders,
       sum(amt) filter (where pst = 'Captured') captured_revenue,
       count(*) * st.n_stores as rows_if_region_join
from so left join st on st.region = so.shipping_region
group by 1,2,3 order by 1;
-- Expected: 50 orders and 5 stores per region; Midwest/Northeast Distribution only; 250 rows each if joined on region

-- 1) Quarantine (migration silver_quarantine_store_attribution)
create schema if not exists silver;
revoke all on schema silver from anon, authenticated;
create table if not exists silver.quarantine_store_attribution (
  order_id text primary key, customer_id text not null, channel text not null,
  shipping_region text, order_date_raw text,
  resolved_store_id text,               -- deliberately NULL: no key exists
  candidate_store_count int not null, candidate_store_ids text, candidate_store_types text,
  reason text not null, quarantined_at timestamptz not null default now());
insert into silver.quarantine_store_attribution
 (order_id, customer_id, channel, shipping_region, order_date_raw, resolved_store_id,
  candidate_store_count, candidate_store_ids, candidate_store_types, reason)
select o.order_id, o.customer_id, o.channel, o.shipping_region, o.order_date, null,
       coalesce(s.n, 0), s.ids, s.types,
       case when s.types = 'Distribution'
            then 'NO_STORE_KEY: orders has no store_id; region matches ' || s.n || ' stores, all Distribution (no retail store in region) — region join would invent a match'
            else 'NO_STORE_KEY: orders has no store_id; region matches ' || s.n || ' stores — region join would invent a match' end
from raw.orders o
left join (select region, count(*) n, string_agg(store_id, ',' order by store_id) ids,
                  string_agg(distinct store_type, ',') types
           from raw.stores group by region) s on s.region = o.shipping_region
where o.channel = 'Store'
on conflict (order_id) do nothing;

-- 2) Verification check: the quarantine is complete, keeps the raw ids and invents nothing
select 'Store-channel orders in raw' as check_item, count(*)::text as value from raw.orders where channel = 'Store'
union all select 'rows in silver quarantine', count(*)::text from silver.quarantine_store_attribution
union all select 'quarantine ids missing from raw', count(*)::text from silver.quarantine_store_attribution q
          where not exists (select 1 from raw.orders o where o.order_id = q.order_id)
union all select 'rows with an invented store_id', count(*)::text from silver.quarantine_store_attribution where resolved_store_id is not null
union all select 'candidate stores per order (min-max)', min(candidate_store_count) || '-' || max(candidate_store_count) from silver.quarantine_store_attribution
union all select 'rows a region join would create', count(*)::text from raw.orders o join raw.stores s on s.region = o.shipping_region where o.channel = 'Store'
union all select 'Captured revenue kept at channel grain', sum(p.amount::numeric)::text from raw.orders o join raw.payments p using (order_id)
          where o.channel = 'Store' and p.status = 'Captured';
-- Expected: 200 · 200 · 0 · 0 · 5-5 · 1000 · 88892.0
