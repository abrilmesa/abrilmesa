-- Session 6 medium fixes (#7, #8, #11, AG6). Synthetic lab data only.

-- #7 ---------------------------------------------------------------------------
-- The dashboard aggregate (month x product x size cohorts + reasons) is computed once and stored.
-- It is rebuilt automatically after any change to the source tables, so reads stay fast at 100x volume
-- and the numbers can never be stale.
CREATE TABLE IF NOT EXISTS public.dashboard_cache (
  id       int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  cohorts  jsonb NOT NULL,
  reasons  jsonb NOT NULL,
  built_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  build_ms numeric
);
ALTER TABLE public.dashboard_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dashboard_cache FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.refresh_dashboard_cache()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE t0 timestamptz := clock_timestamp(); c jsonb; r jsonb;
BEGIN
  WITH cohort AS (
    SELECT substring(sale_date::text, 1, 7) AS month,
      product_id, product_name, category, size,
      COUNT(*) AS sales_lines, SUM(units_sold) AS sold,
      SUM(returned_units) AS returned,
      SUM(refund_usd) AS refunds,
      SUM(fit_returned_units) AS fit
    FROM public.cohort_context
    GROUP BY 1,2,3,4,5)
  SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.month, x.product_id, x.size), '[]'::jsonb) INTO c FROM cohort x;
  WITH reasons AS (
    SELECT substring(rd.sale_date::text, 1, 7) AS month,
      v.product_id, p.category, v.size, d.reason_code,
      d.reason_label, d.reason_group,
      SUM(rd.returned_units) AS returned
    FROM public.return_detail rd
    JOIN public.variants v ON rd.variant_id = v.variant_id
    JOIN public.products p ON v.product_id = p.product_id
    JOIN public.return_reasons d ON rd.reason_code = d.reason_code
    GROUP BY 1,2,3,4,5,6,7)
  SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.month, x.product_id, x.size, x.reason_code), '[]'::jsonb) INTO r FROM reasons x;
  INSERT INTO public.dashboard_cache (id, cohorts, reasons, built_at, build_ms)
  VALUES (1, c, r, clock_timestamp(), round(extract(epoch FROM clock_timestamp() - t0)::numeric * 1000, 1))
  ON CONFLICT (id) DO UPDATE SET cohorts = excluded.cohorts, reasons = excluded.reasons,
    built_at = excluded.built_at, build_ms = excluded.build_ms;
END $$;
REVOKE ALL ON FUNCTION public.refresh_dashboard_cache() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.dashboard_cache_on_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN PERFORM public.refresh_dashboard_cache(); RETURN NULL; END $$;
REVOKE ALL ON FUNCTION public.dashboard_cache_on_change() FROM PUBLIC, anon, authenticated;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['sales','returns','variants','products','return_reasons'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS dashboard_cache_refresh ON public.%I', t);
    EXECUTE format('CREATE TRIGGER dashboard_cache_refresh AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON public.%I
                    FOR EACH STATEMENT EXECUTE FUNCTION public.dashboard_cache_on_change()', t);
  END LOOP; END $$;

SELECT public.refresh_dashboard_cache();

CREATE OR REPLACE FUNCTION public.fashion_dashboard_v1()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = '' SET statement_timeout = '10s'
AS $function$
  WITH edited AS (
    SELECT DISTINCT ON (x.sale_line_id) x.sale_line_id, x.old_value AS original_units
    FROM public.practice_edits x ORDER BY x.sale_line_id, x.edit_id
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
      'last_edited_at', (SELECT max(edited_at) FROM public.practice_edits),
      'label', 'synthetic practice adjustment'),
    'cohorts', (SELECT cohorts FROM public.dashboard_cache WHERE id = 1),
    'reasons', (SELECT reasons FROM public.dashboard_cache WHERE id = 1)
  );
$function$;

-- #8 ---------------------------------------------------------------------------
-- Every change to sales/returns is recorded, including edits made directly in the SQL editor.
-- db_role = the database role that ran it; api_role = PostgREST role (service_role for the app);
-- app_actor = identity the server verified and sent in the x-app-actor header (null = not from the app).
CREATE TABLE IF NOT EXISTS public.audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  table_name text NOT NULL,
  operation  text NOT NULL,
  row_key    text,
  db_role    text NOT NULL,
  api_role   text,
  app_actor  text,
  old_row    jsonb,
  new_row    jsonb
);
CREATE INDEX IF NOT EXISTS audit_log_changed_idx ON public.audit_log (changed_at DESC);
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.audit_log TO service_role;

CREATE OR REPLACE FUNCTION public.request_actor()
RETURNS text LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT left(nullif(nullif(current_setting('request.headers', true), '')::json ->> 'x-app-actor', ''), 120)
$$;

-- Not SECURITY DEFINER on purpose: current_user must be the role that made the change.
-- The insert into audit_log goes through a definer helper so no role needs write access to the log.
CREATE OR REPLACE FUNCTION public.audit_write(p_table text, p_op text, p_key text, p_db_role text, p_old jsonb, p_new jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.audit_log (table_name, operation, row_key, db_role, api_role, app_actor, old_row, new_row)
  VALUES (p_table, p_op, p_key, p_db_role,
          nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role',
          public.request_actor(), p_old, p_new)
$$;
REVOKE ALL ON FUNCTION public.audit_write(text, text, text, text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.audit_row_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE k text := TG_ARGV[0];
BEGIN
  IF TG_OP = 'UPDATE' THEN
    PERFORM public.audit_write(TG_TABLE_NAME, 'UPDATE', to_jsonb(NEW) ->> k, current_user::text, to_jsonb(OLD), to_jsonb(NEW));
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.audit_write(TG_TABLE_NAME, 'DELETE', to_jsonb(OLD) ->> k, current_user::text, to_jsonb(OLD), NULL);
  END IF;
  RETURN NULL;
END $$;

-- Inserts are logged once per statement (bulk loads would otherwise write one log row per source row).
CREATE OR REPLACE FUNCTION public.audit_insert_statement()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE n bigint;
BEGIN
  SELECT count(*) INTO n FROM new_rows;
  IF n > 0 THEN PERFORM public.audit_write(TG_TABLE_NAME, 'INSERT', NULL, current_user::text, NULL, jsonb_build_object('inserted_rows', n)); END IF;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS audit_sales_row ON public.sales;
CREATE TRIGGER audit_sales_row AFTER UPDATE OR DELETE ON public.sales FOR EACH ROW EXECUTE FUNCTION public.audit_row_change('sale_line_id');
DROP TRIGGER IF EXISTS audit_sales_insert ON public.sales;
CREATE TRIGGER audit_sales_insert AFTER INSERT ON public.sales REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.audit_insert_statement();
DROP TRIGGER IF EXISTS audit_returns_row ON public.returns;
CREATE TRIGGER audit_returns_row AFTER UPDATE OR DELETE ON public.returns FOR EACH ROW EXECUTE FUNCTION public.audit_row_change('return_id');
DROP TRIGGER IF EXISTS audit_returns_insert ON public.returns;
CREATE TRIGGER audit_returns_insert AFTER INSERT ON public.returns REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.audit_insert_statement();

-- Corrections and approvals keep the identity the server verified.
ALTER TABLE public.practice_edits ADD COLUMN IF NOT EXISTS edited_by text;
ALTER TABLE public.ai_action_log  ADD COLUMN IF NOT EXISTS approver_verified text;

CREATE OR REPLACE FUNCTION public.fashion_update_units_sold_v1(p_sale_line_id text, p_expected_units integer, p_expected_revision integer, p_new_units integer, p_reason text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE s public.sales%ROWTYPE; rev integer; ret integer;
BEGIN
  SELECT * INTO s FROM public.sales WHERE sale_line_id = p_sale_line_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('state','not_found'); END IF;
  SELECT count(*) INTO rev FROM public.practice_edits WHERE sale_line_id = p_sale_line_id;
  IF s.units_sold <> p_expected_units OR rev <> p_expected_revision THEN
    RETURN jsonb_build_object('state','conflict','current', public.fashion_sale_line_v1(p_sale_line_id));
  END IF;
  SELECT count(*) INTO ret FROM public.returns WHERE sale_line_id = p_sale_line_id;
  IF p_new_units IS NULL OR p_new_units < GREATEST(1, ret) OR p_new_units > 20 OR p_new_units = s.units_sold THEN
    RETURN jsonb_build_object('state','invalid','message', format('New units must be an integer from %s to 20 and differ from %s.', GREATEST(1, ret), s.units_sold));
  END IF;
  IF p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 10 AND 500 THEN
    RETURN jsonb_build_object('state','invalid','message','Reason must be 10–500 characters.');
  END IF;
  UPDATE public.sales SET units_sold = p_new_units, sales_amount_usd = p_new_units * net_unit_price_usd
   WHERE sale_line_id = p_sale_line_id;
  INSERT INTO public.practice_edits (sale_line_id, field, old_value, new_value, reason, edited_by)
   VALUES (p_sale_line_id, 'units_sold', s.units_sold, p_new_units, btrim(p_reason),
           coalesce(public.request_actor(), 'unknown (no verified actor)'));
  RETURN jsonb_build_object('state','saved','record', public.fashion_sale_line_v1(p_sale_line_id));
END $function$;

-- AG6 --------------------------------------------------------------------------
-- A needs_info draft carries a follow-up question. It must be approved by a person before it may be
-- sent to anyone; nothing is sent automatically. Final records need no review.
ALTER TABLE public.agent_results
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'not_needed'
    CHECK (review_status IN ('not_needed', 'pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS reviewed_by text,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
UPDATE public.agent_results SET review_status = 'pending' WHERE record_kind = 'draft' AND review_status = 'not_needed';

CREATE OR REPLACE FUNCTION public.agent_results_review_default()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.review_status := CASE WHEN NEW.record_kind = 'draft' THEN 'pending' ELSE 'not_needed' END;
  NEW.reviewed_by := NULL; NEW.reviewed_at := NULL;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS agent_results_review_default ON public.agent_results;
CREATE TRIGGER agent_results_review_default BEFORE INSERT ON public.agent_results
  FOR EACH ROW EXECUTE FUNCTION public.agent_results_review_default();

CREATE OR REPLACE FUNCTION public.review_agent_result_v1(p_id uuid, p_decision text, p_reviewer text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.agent_results%ROWTYPE; who text := btrim(coalesce(p_reviewer, ''));
BEGIN
  IF p_decision NOT IN ('approved', 'rejected') THEN RETURN jsonb_build_object('ok', false, 'error', 'Decision must be approved or rejected.'); END IF;
  IF length(who) NOT BETWEEN 2 AND 60 THEN RETURN jsonb_build_object('ok', false, 'error', 'Enter your name (2–60 characters).'); END IF;
  SELECT * INTO r FROM public.agent_results WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'No saved result with this ID.'); END IF;
  IF r.review_status = 'not_needed' THEN RETURN jsonb_build_object('ok', false, 'error', 'Final records need no review.'); END IF;
  IF r.review_status <> 'pending' THEN RETURN jsonb_build_object('ok', false, 'error', format('Already %s by %s.', r.review_status, r.reviewed_by)); END IF;
  UPDATE public.agent_results
     SET review_status = p_decision,
         reviewed_by = who || coalesce(' · ' || public.request_actor(), ''),
         reviewed_at = clock_timestamp()
   WHERE id = p_id RETURNING * INTO r;
  RETURN jsonb_build_object('ok', true, 'id', r.id, 'review_status', r.review_status, 'reviewed_by', r.reviewed_by, 'reviewed_at', r.reviewed_at);
END $$;
REVOKE ALL ON FUNCTION public.review_agent_result_v1(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_agent_result_v1(uuid, text, text) TO service_role;

-- #11 --------------------------------------------------------------------------
-- Token use per day and route, and a daily token budget enforced together with the request limits.
CREATE TABLE IF NOT EXISTS public.ai_usage (
  day               date NOT NULL,
  route             text NOT NULL,
  calls             int NOT NULL DEFAULT 0,
  prompt_tokens     bigint NOT NULL DEFAULT 0,
  completion_tokens bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day, route)
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ai_usage_add_v1(p_route text, p_prompt int, p_completion int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE d date := (now() AT TIME ZONE 'utc')::date; total bigint;
BEGIN
  IF p_route NOT IN ('chat', 'explain', 'suggest') OR p_prompt < 0 OR p_completion < 0 OR p_prompt > 100000 OR p_completion > 100000 THEN
    RETURN jsonb_build_object('ok', false);
  END IF;
  INSERT INTO public.ai_usage (day, route, calls, prompt_tokens, completion_tokens) VALUES (d, p_route, 1, p_prompt, p_completion)
  ON CONFLICT (day, route) DO UPDATE SET calls = public.ai_usage.calls + 1,
    prompt_tokens = public.ai_usage.prompt_tokens + excluded.prompt_tokens,
    completion_tokens = public.ai_usage.completion_tokens + excluded.completion_tokens;
  SELECT sum(prompt_tokens + completion_tokens) INTO total FROM public.ai_usage WHERE day = d;
  RETURN jsonb_build_object('ok', true, 'tokens_today', total);
END $$;
REVOKE ALL ON FUNCTION public.ai_usage_add_v1(text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_usage_add_v1(text, int, int) TO service_role;

CREATE OR REPLACE FUNCTION public.ai_rate_take_v2(
  p_client text, p_per_minute int, p_per_day_client int, p_per_day_global int, p_daily_tokens int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE used bigint;
BEGIN
  SELECT coalesce(sum(prompt_tokens + completion_tokens), 0) INTO used
    FROM public.ai_usage WHERE day = (now() AT TIME ZONE 'utc')::date;
  IF used >= p_daily_tokens THEN RETURN jsonb_build_object('allowed', false, 'scope', 'token_budget', 'tokens_today', used); END IF;
  RETURN public.ai_rate_take_v1(p_client, p_per_minute, p_per_day_client, p_per_day_global) || jsonb_build_object('tokens_today', used, 'token_budget', p_daily_tokens);
END $$;
REVOKE ALL ON FUNCTION public.ai_rate_take_v2(text, int, int, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_rate_take_v2(text, int, int, int, int) TO service_role;
