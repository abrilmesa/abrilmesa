-- Session 5 · Block 03: results written by the n8n agent (two branches) and read back by the app.
-- Same access pattern as practice_edits: RLS on, nothing for anon/authenticated,
-- n8n inserts and the Vercel server reads with server-side secret keys only.
CREATE TABLE IF NOT EXISTS public.agent_results (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_record_id text NOT NULL CHECK (source_record_id ~ '^R\d{6}$'),
  status           text NOT NULL CHECK (status IN ('ready','needs_info')),
  record_kind      text NOT NULL CHECK (record_kind IN ('final','draft')),
  rule_id          text NOT NULL CHECK (rule_id ~ '^R\d+$'),
  reason           text NOT NULL CHECK (length(reason) BETWEEN 1 AND 500),
  question         text CHECK (question IS NULL OR length(question) BETWEEN 1 AND 300),
  guide_version    text,
  request_id       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT agent_results_branch_shape CHECK (
    (status = 'ready'      AND record_kind = 'final' AND question IS NULL) OR
    (status = 'needs_info' AND record_kind = 'draft' AND question IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS agent_results_created_idx ON public.agent_results (created_at DESC);
ALTER TABLE public.agent_results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_results FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.agent_results TO service_role;
COMMENT ON TABLE public.agent_results IS 'Synthetic lab data. Agent decisions (ready = final record, needs_info = draft with a follow-up question).';
