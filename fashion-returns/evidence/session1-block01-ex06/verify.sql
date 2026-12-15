-- Session 1 · Block 01 · Exercise 06 (optional) — Counterexample (SELECT only, raw unchanged)
-- Original claim (Ex01 map + Ex05 dictionary): every return belongs to a completed, paid sale,
-- so refund_amount <= amount paid and refunds can simply be subtracted from net revenue.

-- 1) Falsifying query: returns whose order is not Completed OR whose refund exceeds the payment (screenshot 01)
with l as (select distinct * from raw.order_lines),
net as (select order_id, round(sum(quantity::numeric*unit_price::numeric*(1-discount_pct::numeric)),2) as lines_net
        from l group by 1)
select r.return_id, r.order_id, o.order_status, o.order_date, r.return_date, r.refund_amount,
       p.status as payment_status, p.amount as amount_paid, n.lines_net,
       round(r.refund_amount::numeric / n.lines_net, 2) as refund_share
from raw.returns r
join raw.orders o using (order_id)
left join raw.payments p using (order_id)
left join net n using (order_id)
where o.order_status <> 'Completed' or r.refund_amount::numeric > p.amount::numeric
order by r.return_id;
-- R00221 / O00221 Cancelled 2026-08-25 -> return 2026-08-30, refund 117.4, payment Pending 0, lines 293.50, share 0.40
-- R00442 / O00442 Cancelled 2026-02-09 -> return 2026-02-14, refund 282.0, payment Pending 0, lines 705.00, share 0.40

-- 2) Context: how do the other returns look?
with l as (select distinct * from raw.order_lines),
net as (select order_id, sum(quantity::numeric*unit_price::numeric*(1-discount_pct::numeric)) n from l group by 1)
select o.order_status, round(r.refund_amount::numeric / nullif(n.n,0), 2) refund_share, count(*)
from raw.returns r join raw.orders o using(order_id) join net using(order_id) group by 1,2 order by 1,2;
-- Cancelled 0.40: 2 · Completed 0.40: 32 · Completed -2.00: 1 (order with anomalous -1 / 1.5 lines)

select r.return_date::date - o.order_date::date as days_after_order, count(*)
from raw.returns r join raw.orders o using(order_id)
where o.order_date ~ '^\d{4}-\d\d-\d\d$' group by 1;   -- 5 days: 34 (1 return's order has 'not-a-date')
