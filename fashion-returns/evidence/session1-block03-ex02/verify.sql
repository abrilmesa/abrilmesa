-- Block 03 · Ex02 · Duplicates vs legitimate repeated events (read-only)
-- Before/after counts and measure
select 'raw' layer, count(*) lines, sum(quantity::int) units,
       round(sum(quantity::numeric*unit_price::numeric*(1-discount_pct::numeric)),2) line_value
from raw.order_lines
union all
select 'silver', count(*), sum(quantity), round(sum(quantity*unit_price*(1-discount_pct)),2)
from silver.order_lines;

-- Removed exact copies (audit log)
select line_id, order_id, product_id, quantity, unit_price, discount_pct, copies_removed, reason
from silver.removed_duplicate_lines order by line_id;   -- 12 rows, O00043..O00047

-- Repeated business key (same order + product, different line_id): retained
select order_id, product_id, count(*) lines, string_agg(line_id, ', ') line_ids
from raw.order_lines group by 1,2 having count(distinct line_id) > 1 order by 1;   -- 12 pairs

-- Borderline retained case: O00434
select l.line_id, l.product_id, l.quantity, l.unit_price, l.discount_pct, p.amount, p.status
from raw.order_lines l join raw.payments p using (order_id) where order_id = 'O00434';  -- 2 x 34.00 = 68.00 Captured
