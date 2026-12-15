-- Session 1 · Block 02 · Exercise 02 — Orphaned keys (SELECT only, raw unchanged, nothing replaced)
-- Relationship: order_lines.product_id (child reference) -> products.product_id (expected parent key)

-- 1) Count EMPTY child keys separately from POPULATED keys with no parent (screenshot 01)
with s(key_status) as (values ('1 empty child key'), ('2 populated, no parent (orphan)'), ('3 populated, matched')),
l as (
  select l.*,
         case when nullif(btrim(l.product_id), '') is null then '1 empty child key'
              when not exists (select 1 from raw.products p where p.product_id = btrim(l.product_id))
                   then '2 populated, no parent (orphan)'
              else '3 populated, matched' end as key_status
  from raw.order_lines l)
select s.key_status,
       count(l.line_id)                  as lines,
       count(distinct l.product_id)      as distinct_product_ids,
       count(distinct l.order_id)        as orders,
       array_to_string((array_agg(l.line_id || ' ' || l.order_id || ' ' || l.product_id order by l.line_id)
                        filter (where l.line_id is not null))[1:3], ' | ') as examples
from s left join l using (key_status)
group by s.key_status order by s.key_status;
-- empty 0 | orphan 25 lines, 25 product_ids (P955..P979), 14 orders | matched 1176 lines, 60 ids, 587 orders

-- 2) Inspect examples (screenshot 02)
select l.line_id, l.order_id, l.product_id, l.quantity, l.unit_price, l.discount_pct,
       o.order_date, o.order_status, p.status as payment_status, p.amount as order_paid
from raw.order_lines l
join raw.orders o using (order_id)
join raw.payments p using (order_id)
where not exists (select 1 from raw.products pr where pr.product_id = l.product_id)
order by l.line_id
limit 8;

-- 3) Effect on analysis: are these real sales?
with l as (select distinct * from raw.order_lines),
ord as (select order_id, sum(quantity::numeric*unit_price::numeric*(1-discount_pct::numeric)) net from l group by 1
        having bool_or(not exists (select 1 from raw.products p where p.product_id = l.product_id)))
select p.status, count(*) orders, count(*) filter (where abs(p.amount::numeric - ord.net) < 0.01) reconciles, sum(p.amount::numeric) paid
from ord join raw.payments p using (order_id) group by 1;
-- Captured 13 orders, 13 reconcile, 5,346.80 paid · Pending 1 order, 0 paid

-- 4) Do the issues overlap?
with op as (select distinct order_id from raw.order_lines l where not exists (select 1 from raw.products p where p.product_id = l.product_id)),
bd as (select order_id from raw.orders where order_date !~ '^\d{4}-\d\d-\d\d$')
select (select count(*) from op) orphan_product_orders, (select count(*) from op join bd using (order_id)) also_not_a_date;
-- 14 orphan-product orders, all 14 also have order_date = 'not-a-date' (orders O00030..O00043, inside the bad-date block O00026..O00050)
