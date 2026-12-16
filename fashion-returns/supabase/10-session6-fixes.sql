-- Session 6 fixes (issues #3, #5, #6, #9). Synthetic lab data only.
-- #3  n8n no longer needs the service-role key: it calls insert_agent_result_v1 with the
--     public publishable key + a separate "agent writer token" that can only do this one insert.
-- #5  the database re-checks the decision against the record (guide v3, R1/R2) before saving.
-- #9  one row per request_id (a retry returns the row that already exists).
-- #6  shared per-minute / per-day limit for the public AI routes, kept in the database
--     so every Vercel instance sees the same counts.

-- #9 ---------------------------------------------------------------------------
ALTER TABLE public.agent_results
  ADD CONSTRAINT agent_results_request_id_key UNIQUE (request_id);

-- #3 ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agent_writer_token (
  id         int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  token_hash bytea NOT NULL,
  set_at     timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.agent_writer_token ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_writer_token FROM PUBLIC, anon, authenticated;

-- Run once in the SQL editor with your own random phrase (32+ characters):
--   select public.set_agent_writer_token('<your phrase>');
-- Only the SHA-256 hash is stored. Put the same phrase in the n8n credential "Agent writer token".
CREATE OR REPLACE FUNCTION public.set_agent_writer_token(p_token text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_token IS NULL OR length(p_token) < 32 OR length(p_token) > 256 THEN
    RAISE EXCEPTION 'The token must be 32 to 256 characters.';
  END IF;
  INSERT INTO public.agent_writer_token (id, token_hash, set_at)
  VALUES (1, extensions.digest(p_token, 'sha256'), now())
  ON CONFLICT (id) DO UPDATE SET token_hash = excluded.token_hash, set_at = excluded.set_at;
  RETURN 'Agent writer token saved (hash only).';
END $$;
REVOKE ALL ON FUNCTION public.set_agent_writer_token(text) FROM PUBLIC, anon, authenticated;

-- #3 + #5 + #9 -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.insert_agent_result_v1(
  p_request_id uuid, p_source_record_id text, p_status text, p_rule_id text,
  p_reason text, p_question text, p_guide_version text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_supplied text := coalesce(current_setting('request.headers', true)::json ->> 'x-agent-token', '');
  v_hash     bytea;
  r          public.returns%ROWTYPE;
  v_missing  text;
  v_status   text;
  v_rule     text;
  v_row      public.agent_results%ROWTYPE;
  v_dup      boolean := false;
BEGIN
  SELECT token_hash INTO v_hash FROM public.agent_writer_token WHERE id = 1;
  IF v_hash IS NULL THEN
    RETURN jsonb_build_object('saved', false, 'error', 'The agent writer token is not set. Nothing was saved.');
  END IF;
  IF length(v_supplied) < 32 OR extensions.digest(v_supplied, 'sha256') <> v_hash THEN
    RETURN jsonb_build_object('saved', false, 'error', 'Wrong or missing agent writer token. Nothing was saved.');
  END IF;
  IF p_request_id IS NULL THEN
    RETURN jsonb_build_object('saved', false, 'error', 'request_id is required. Nothing was saved.');
  END IF;
  IF coalesce(p_guide_version, '') !~ '^v3( |$)' THEN
    RETURN jsonb_build_object('saved', false, 'error', 'guide_version must be v3. Nothing was saved.');
  END IF;

  SELECT * INTO r FROM public.returns WHERE return_id = p_source_record_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('saved', false, 'error', 'Unknown return_id. Nothing was saved.');
  END IF;

  -- Guide v3: R1 fields in order; the first missing one is the R2 answer.
  v_missing := CASE
    WHEN nullif(trim(r.return_id), '') IS NULL     THEN 'return_id'
    WHEN nullif(trim(r.sale_line_id), '') IS NULL  THEN 'sale_line_id'
    WHEN r.return_date IS NULL                     THEN 'return_date'
    WHEN coalesce(r.returned_units, 0) <= 0        THEN 'returned_units'
    WHEN r.refund_usd IS NULL                      THEN 'refund_usd'
    WHEN nullif(trim(r.reason_code), '') IS NULL
      OR upper(r.reason_code) = 'UNK'              THEN 'reason_code'
  END;
  v_status := CASE WHEN v_missing IS NULL THEN 'ready' ELSE 'needs_info' END;
  v_rule   := CASE WHEN v_missing IS NULL THEN 'R1'    ELSE 'R2' END;

  IF p_status IS DISTINCT FROM v_status OR p_rule_id IS DISTINCT FROM v_rule THEN
    RETURN jsonb_build_object('saved', false,
      'error', format('Decision does not follow guide v3: expected %s/%s, got %s/%s. Nothing was saved.',
                      v_status, v_rule, coalesce(p_status, 'null'), coalesce(p_rule_id, 'null')));
  END IF;
  IF v_missing IS NOT NULL AND position(v_missing in coalesce(p_reason, '') || ' ' || coalesce(p_question, '')) = 0 THEN
    RETURN jsonb_build_object('saved', false,
      'error', format('R2 must name the missing field %s. Nothing was saved.', v_missing));
  END IF;

  INSERT INTO public.agent_results (source_record_id, status, record_kind, rule_id, reason, question, guide_version, request_id)
  VALUES (p_source_record_id, v_status,
          CASE WHEN v_status = 'ready' THEN 'final' ELSE 'draft' END,
          v_rule, p_reason,
          CASE WHEN v_status = 'ready' THEN NULL ELSE p_question END,
          left(p_guide_version, 60), p_request_id)
  ON CONFLICT (request_id) DO NOTHING
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    v_dup := true;
    SELECT * INTO v_row FROM public.agent_results WHERE request_id = p_request_id;
  END IF;

  RETURN jsonb_build_object('saved', true, 'saved_id', v_row.id, 'status', v_row.status,
    'record_kind', v_row.record_kind, 'request_id', v_row.request_id, 'duplicate', v_dup,
    'branch', CASE WHEN v_row.record_kind = 'final' THEN 'ready → final record' ELSE 'needs_info → draft' END);
EXCEPTION WHEN check_violation OR not_null_violation THEN
  RETURN jsonb_build_object('saved', false, 'error', 'The record failed a table check. Nothing was saved.');
END $$;
REVOKE ALL ON FUNCTION public.insert_agent_result_v1(uuid, text, text, text, text, text, text) FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.insert_agent_result_v1(uuid, text, text, text, text, text, text) TO anon;

-- #6 ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_rate (
  bucket       text NOT NULL,
  window_start timestamptz NOT NULL,
  hits         int NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);
ALTER TABLE public.ai_rate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_rate FROM PUBLIC, anon, authenticated;

-- p_client is a hash of the caller's IP (the server never sends the raw IP).
CREATE OR REPLACE FUNCTION public.ai_rate_take_v1(
  p_client text, p_per_minute int, p_per_day_client int, p_per_day_global int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_min  timestamptz := date_trunc('minute', now());
  v_day  timestamptz := date_trunc('day', now());
  m int; c int; g int;
BEGIN
  IF p_client IS NULL OR p_client !~ '^[0-9a-f]{16,64}$' THEN
    RETURN jsonb_build_object('allowed', false, 'scope', 'bad_client');
  END IF;
  -- One caller at a time, so two parallel calls cannot both pass the last free slot.
  PERFORM pg_advisory_xact_lock(hashtext('ai_rate_take_v1'));
  -- Read first so a blocked call does not use up quota.
  SELECT coalesce(max(hits) FILTER (WHERE bucket = 'm:' || p_client AND window_start = v_min), 0),
         coalesce(max(hits) FILTER (WHERE bucket = 'd:' || p_client AND window_start = v_day), 0),
         coalesce(max(hits) FILTER (WHERE bucket = 'g'              AND window_start = v_day), 0)
    INTO m, c, g FROM public.ai_rate
   WHERE window_start IN (v_min, v_day);
  IF g >= p_per_day_global THEN RETURN jsonb_build_object('allowed', false, 'scope', 'global_day'); END IF;
  IF c >= p_per_day_client THEN RETURN jsonb_build_object('allowed', false, 'scope', 'client_day'); END IF;
  IF m >= p_per_minute     THEN RETURN jsonb_build_object('allowed', false, 'scope', 'minute');     END IF;

  INSERT INTO public.ai_rate (bucket, window_start, hits) VALUES
    ('m:' || p_client, v_min, 1), ('d:' || p_client, v_day, 1), ('g', v_day, 1)
  ON CONFLICT (bucket, window_start) DO UPDATE SET hits = public.ai_rate.hits + 1;

  IF random() < 0.02 THEN
    DELETE FROM public.ai_rate WHERE window_start < now() - interval '2 days';
  END IF;
  RETURN jsonb_build_object('allowed', true, 'used_today', g + 1, 'daily_limit', p_per_day_global);
END $$;
REVOKE ALL ON FUNCTION public.ai_rate_take_v1(text, int, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_rate_take_v1(text, int, int, int) TO service_role;
