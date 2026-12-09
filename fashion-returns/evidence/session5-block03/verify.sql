-- Read back the two saved results (run in the Supabase SQL editor)
select id, source_record_id, status, record_kind, rule_id, reason, question, guide_version, created_at
from public.agent_results
order by created_at;
