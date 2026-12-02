-- Session 2 · Block 3 extension: third diagnostic view (Price & discount). Applied as migration fashion_price_bands_v1.
-- Read-only public aggregate over the same cohort model (cohort_context) as fashion_dashboard_v1.
create or replace function public.fashion_price_bands_v1()
returns jsonb language sql stable security definer set search_path to '' set statement_timeout to '10s' as $$
  with b as (
    select substring(c.sale_date::text,1,7) as month, c.product_id, c.category, c.size,
      case when c.net_unit_price_usd >= p.list_price_usd then 'Full price'
           when 1 - c.net_unit_price_usd / p.list_price_usd <= 0.10 then '1–10% off'
           when 1 - c.net_unit_price_usd / p.list_price_usd <= 0.20 then '11–20% off'
           else 'Over 20% off' end as band,
      c.units_sold, c.returned_units, c.fit_returned_units
    from public.cohort_context c join public.products p on p.product_id = c.product_id)
  select jsonb_build_object('contract','foundation-v1.1','source_type','synthetic',
    'band_rule','discount = 1 − net unit price ÷ product list price',
    'rows', coalesce(jsonb_agg(to_jsonb(x) order by x.month, x.product_id, x.size, x.band), '[]'::jsonb))
  from (select month, product_id, category, size, band, count(*) as sales_lines, sum(units_sold) as sold,
          sum(returned_units) as returned, sum(fit_returned_units) as fit from b group by 1,2,3,4,5) x;
$$;
revoke all on function public.fashion_price_bands_v1() from public;
grant execute on function public.fashion_price_bands_v1() to anon, authenticated;
