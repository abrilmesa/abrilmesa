# Session 1 · Block 05 · Exercise 05 · Resilience check (idempotency)

Live page: https://abrilmesa-fashion-returns.vercel.app/quality/#b5-idempotent

TEST BATCH: TEST-B05, 5 labeled lines.
- Lines L800001–L800005 in orders O80001–O80003; these ids are outside the real ranges.
- Starting point: 5 rows, 5 distinct keys, line value 237.00.

ISOLATION: everything runs in session-temporary tables (pg_temp), with RLS enabled when Supabase asked. RAW still has 1,201 lines, checked in the same query.

METHOD: the identical batch is processed twice with each of three loading rules, and rows, distinct keys and line value are recorded after each run.

| Loading rule | Run 1 rows · keys · value | Run 2 rows · keys · value | Idempotent? |
|---|---|---|---|
| A · naive append (like the RAW landing) | 5 · 5 · 237.00 | 10 · 5 · 474.00 | No: value doubles |
| B · SILVER exact-duplicate rule (group by all columns) | 5 · 5 · 237.00 | 5 · 5 · 237.00 | Output yes, but the duplicate-copies counter goes 0 → 5 |
| C · upsert on line_id (on conflict do nothing) | 5 · 5 · 237.00 | 5 · 5 · 237.00 | Yes |

CONCLUSION:
- The analytical output is protected by the SILVER dedup rule: no unintended duplicate rows or value reach SILVER/GOLD.
- The quality metric is not protected. A reprocessed batch looks like 5 genuine source duplicates, so dq check 1 ("exact duplicate lines removed", currently 12) would rise to 17 and the dashboard would report a data-quality problem that is really a pipeline replay.
- Fix: land each extract with a batch id and upsert on line_id (rule C). A replay then becomes a no-op, and real duplicates inside one extract remain countable.
- Limitation of C with "do nothing": a corrected re-send would be ignored, so "do update" with a changed-row check is needed when corrections are expected.

## Files
- `01-quality-idempotency.png`
- `02-sql-batch-processed-twice.png`
- `verify.sql`
