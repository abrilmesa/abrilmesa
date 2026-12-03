# Session 2 · Block 4 · Extension 06: measure and improve responsiveness

**Interaction:** opening Supporting records (Level 3), i.e. the `fashion_explore_lines_v1` call the app makes when the scope is broad.
**Data size:** 6,229 sales lines and 1,660 returns (synthetic, foundation v1.1). Scopes measured: all data (6,229 lines), Trousers (2,080), Cropped Trousers XL (40).
**Environment and method:** live Supabase (free tier) called from a MacBook with Node 22 `fetch`, exactly as the app calls it. 1 warm-up and 5 timed runs per scope; median and min–max reported. Server time from `EXPLAIN ANALYZE` (`bench.mjs`, `bench-before.txt`, `bench-after.txt`).

| Scope | Before | After | Values identical? |
|---|---|---|---|
| All data | 8,603 ms | **330 ms** (26×) | yes: 6,229 / 7,256 / 1,660, same 500 rows (checksum), same bytes |
| Trousers | 3,453 ms | **517 ms** (6.7×) | yes |
| Cropped Trousers XL | 188 ms | **121 ms** | yes |
| Server, all data | 8,538 ms | **123 ms** | n/a (10 s timeout: before, it was 1.5 s from failing) |

**Diagnosis:** the per-line reason lookup ran against `returns`, which had no index on `sale_line_id`. More importantly, the SQL function was planned once with unknown parameter values; the same query with literal values ran in 91 ms.
**Fix (one targeted change, metric semantics unchanged):** the function is planned per call with the real values (PL/pgSQL `EXECUTE format(… %L …)`; values are quoted, the inputs are the same text filters), plus `returns_sale_line_id_idx` and `ANALYZE`.
**Rejected attempt:** pre-aggregating reasons in a CTE made the full scope time out. It was reverted immediately and never left the app broken for long.
**Consistency:** totals, row count, byte size and a checksum over the 500 returned rows (IDs + reasons) are identical before and after. The end-to-end test passes 19/19 after the change (`e2e-after-test-log.txt`).
