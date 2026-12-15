-- Block 05 · Ex03 · signup_date_missing, Northeast vs West (customer grain, read-only)
select region || case when grouping(region_rule)=1 then ' (all)' else ' - ' || region_rule end as grp,
       count(*) filter (where signup_date_missing) as missing, count(*) as customers,
       round(100.0*count(*) filter (where signup_date_missing)/count(*),1) as rate_pct
from silver.customers where region in ('Northeast','West')
group by grouping sets ((region), (region, region_rule))
union all
-- challenge: is it the id block, not the region?
select 'ids ' || case when customer_id between 'C0025' and 'C0044' then 'C0025-C0044' else 'all other ids' end,
       count(*) filter (where signup_date_missing), count(*),
       round(100.0*count(*) filter (where signup_date_missing)/count(*),1)
from silver.customers group by 1
order by 1;
