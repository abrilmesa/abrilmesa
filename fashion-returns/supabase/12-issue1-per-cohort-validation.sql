-- Issue #1: per-cohort reconciliation. Frozen foundation v1.1 line snapshot + per-cohort audited deltas
-- + count of sales lines that no audited edit explains. Applied 2026-12-16 (migration issue1_per_cohort_validation).

-- 1) Frozen v1.1 units per sale line (current value with audited edits reverted to the FIRST old_value).
CREATE TABLE IF NOT EXISTS public.foundation_v11_sales (
  sale_line_id text PRIMARY KEY,
  units_sold   integer NOT NULL CHECK (units_sold BETWEEN 1 AND 20)
);
DO $$ BEGIN  -- fill once; re-running the file never rewrites the frozen snapshot
  IF NOT EXISTS (SELECT 1 FROM public.foundation_v11_sales) THEN
    INSERT INTO public.foundation_v11_sales (sale_line_id, units_sold)
    SELECT s.sale_line_id, COALESCE(f.old_value, s.units_sold)
    FROM public.sales s
    LEFT JOIN (SELECT DISTINCT ON (sale_line_id) sale_line_id, old_value
               FROM public.practice_edits ORDER BY sale_line_id, edit_id) f USING (sale_line_id);
  END IF;
END $$;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.foundation_v11_sales) <> 6229
     OR (SELECT sum(units_sold) FROM public.foundation_v11_sales) <> 7257 THEN
    RAISE EXCEPTION 'foundation_v11_sales does not match frozen v1.1 (6,229 lines / 7,257 units)';
  END IF;
END $$;
ALTER TABLE public.foundation_v11_sales ENABLE ROW LEVEL SECURITY;  -- no policies: not readable through the API
REVOKE ALL ON public.foundation_v11_sales FROM anon, authenticated, service_role;

-- The snapshot is frozen: any later change must be a new, reviewed foundation version.
CREATE OR REPLACE FUNCTION public.foundation_v11_frozen() RETURNS trigger
LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN RAISE EXCEPTION 'foundation_v11_sales is frozen (foundation v1.1); create a new foundation version instead'; END $$;
DROP TRIGGER IF EXISTS foundation_v11_frozen ON public.foundation_v11_sales;
CREATE TRIGGER foundation_v11_frozen BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE
  ON public.foundation_v11_sales FOR EACH STATEMENT EXECUTE FUNCTION public.foundation_v11_frozen();
REVOKE ALL ON FUNCTION public.foundation_v11_frozen() FROM PUBLIC, anon, authenticated, service_role;

-- 2) Dashboard RPC: same response + practice_edits.by_cohort and practice_edits.unexplained_lines.
CREATE OR REPLACE FUNCTION public.fashion_dashboard_v1()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO '' SET statement_timeout TO '10s'
AS $function$
  WITH edited AS (
    SELECT DISTINCT ON (x.sale_line_id) x.sale_line_id, x.old_value AS original_units
    FROM public.practice_edits x ORDER BY x.sale_line_id, x.edit_id
  ), latest AS (
    SELECT DISTINCT ON (x.sale_line_id) x.sale_line_id, x.new_value AS audited_units
    FROM public.practice_edits x ORDER BY x.sale_line_id, x.edit_id DESC
  ), cohort_delta AS (
    SELECT substring(e.sale_date::text, 1, 7) AS month, v.product_id, v.size,
           sum(l.audited_units - f.units_sold)::int AS delta
    FROM latest l
    JOIN public.foundation_v11_sales f USING (sale_line_id)
    JOIN public.eligible_sales e USING (sale_line_id)
    JOIN public.variants v ON v.variant_id = e.variant_id
    GROUP BY 1, 2, 3 HAVING sum(l.audited_units - f.units_sold) <> 0
  )
  SELECT jsonb_build_object(
    'contract', 'foundation-v1.1',
    'source_type', 'synthetic',
    'business_as_of', '2026-11-09',
    'validated_on', '2026-11-10',
    'coverage_start', '2025-10-01',
    'coverage_end', '2026-09-30',
    'queried_at', statement_timestamp(),
    'aggregate_built_at', (SELECT built_at FROM public.dashboard_cache WHERE id = 1),
    'practice_edits', jsonb_build_object(
      'edit_count', (SELECT count(*) FROM public.practice_edits),
      'edited_lines', (SELECT count(*) FROM edited),
      'eligible_units_delta', (SELECT COALESCE(sum(e.units_sold - d.original_units), 0) FROM edited d JOIN public.eligible_sales e USING (sale_line_id)),
      'by_cohort', (SELECT COALESCE(jsonb_agg(jsonb_build_object('month', month, 'product_id', product_id, 'size', size, 'delta', delta)
                                              ORDER BY month, product_id, size), '[]'::jsonb) FROM cohort_delta),
      'unexplained_lines', (SELECT count(*) FROM public.sales s
                              FULL JOIN public.foundation_v11_sales f USING (sale_line_id)
                              LEFT JOIN latest l USING (sale_line_id)
                             WHERE s.sale_line_id IS NULL OR f.sale_line_id IS NULL
                                OR s.units_sold IS DISTINCT FROM COALESCE(l.audited_units, f.units_sold)),
      'last_edited_at', (SELECT max(edited_at) FROM public.practice_edits),
      'label', 'synthetic practice adjustment'),
    'cohorts', (SELECT cohorts FROM public.dashboard_cache WHERE id = 1),
    'reasons', (SELECT reasons FROM public.dashboard_cache WHERE id = 1)
  );
$function$;
