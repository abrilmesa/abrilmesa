# Session 6 · Block 1 — Data layer audit (D1–D6)

App: Fashion Returns · https://abrilmesa-fashion-returns.vercel.app
Database: Supabase project `ssrrxhwxgjrpminymyvs` (public schema: sales 6,229 · returns 1,660 · products 24 · variants 120 · practice_edits · ai_action_log · agent_results).
Date of test: 2026-12-15. All write tests ran inside a transaction that ends with `raise exception 'ROLLBACK_ON_PURPOSE…'`, so **nothing was changed**. Checked after the run: S000006 still has 2 units, practice_edits still 1 row, agent_results 2 rows, sales 6,229 rows.

## Audit prompt (data layer)
> Review this project as if it goes to production tomorrow. Focus on one layer: data. Answer two questions: will it hold and is it safe. Look for missing constraints, duplicates, writes that can overwrite each other, slow queries at 100× volume, tables open to the public key, and changes without a trace. List each finding with severity and a proposed fix. Do not change anything yet.

## Test sheet

| ID | Check | How tested | Expected | Result | Screenshot |
|---|---|---|---|---|---|
| D1 | Complete and consistent | One SQL query counting: null keys, duplicate sale_line_id / return_id, returned units > units sold, refund > line revenue, return before delivery, net price > list price, amount ≠ units × price | Every count = 0 | **PASS** — all 0 on 6,229 sales / 1,660 returns. PKs, FKs and CHECK constraints exist | `D1-complete-and-consistent-all-zero.png` |
| D2 | Two people, one record | Called the write function twice with the same expected units and revision 0 (tab A, then tab B) on the first untouched line, inside a rolled-back block | A saves, B gets a conflict, no silent overwrite | **PASS** — S000006: tab A = `saved`, tab B = `conflict`, units after = 3 (A's value), 1 edit. Rolled back | `D2-two-tabs-saved-then-conflict-rolled-back.png` |
| D3 | Volume ×100 | Copied sales and returns 100× into temp tables (622,900 / 166,000 rows) and timed the dashboard's monthly aggregation (month × variant, units, returned units, refunds) | < 1 s at ×100 | **FAIL (Medium)** — ×1 = 8.2 ms, ×100 = **2,067.6 ms**. Earlier `explain analyze` showed a HashAggregate spilling to disk | `D3-volume-x100-2068ms-fail.png` |
| D4 | Security advisor | Supabase → Advisors → Security | 0 errors; every warning explained | **PASS with notes** — 0 errors, 12 warnings, 9 info. Warnings = 6 SECURITY DEFINER functions executable by anon/authenticated (intended: read-only aggregates for the public dashboard) incl. `rls_auto_enable` (event-trigger helper → revoke EXECUTE, Low). Info = RLS on with no policies (intended: no direct table access) | `D4-security-advisor-0-errors-12-warnings.png` |
| D5 | Public key cannot change data | `set local role anon` (= the publishable key) and tried UPDATE sales, INSERT practice_edits, the write RPC, DELETE agent_results, SELECT sales; plus REST GET `/rest/v1/sales` with the publishable key | All writes refused | **PASS** — every attempt `42501 permission denied`; only the read-only dashboard RPC works. REST GET → HTTP 401 / 42501 | `D5-anon-key-cannot-change-data.png` |
| D6 | Trace the last correction | Read practice_edits and ai_action_log | Who, when, before, after, why | **PARTIAL FAIL (Medium)** — S006132 units_sold 3 → 2, 2026-11-29 01:31 UTC, reason recorded. **Who is missing** (no column). ai_action_log has an approver, but it is free text typed by the user. A direct SQL edit leaves no trace at all (no audit trigger) | `D6-trace-who-missing.png` |

## Findings and issues

| Finding | Severity | Proposed fix | GitHub issue |
|---|---|---|---|
| D3 — dashboard aggregation 2.07 s at ×100 volume | Medium (slow) | Pre-aggregate by month × variant in a materialized view refreshed after loads, or a summary table; index `returns(sale_line_id)`; have `fashion_dashboard_v1` read the summary | [#7](https://github.com/abrilmesa/abrilmesa/issues/7) |
| D6 — corrections do not record who; direct SQL edits not logged | Medium (rare/confusing, no data lost) | Add `edited_by text not null` to practice_edits filled by the server from an authenticated identity; add an `audit_log` trigger on sales/returns that records `current_user`, old/new row and time | [#8](https://github.com/abrilmesa/abrilmesa/issues/8) |
| D4 — `rls_auto_enable` executable by anon | Low | `revoke execute on function public.rls_auto_enable() from anon, authenticated;` | — |

No Critical finding in the data layer: nothing leaks, nothing is lost, the public key cannot write.

## Files
- `verify.sql` — the six queries exactly as run.
