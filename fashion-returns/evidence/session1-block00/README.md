# Session 1 · Block 00 · Connect & get ready

**Landing (Vercel):** https://abrilmesa-fashion-returns.vercel.app/quality/

## What was done
- Dataset `IE_NYC_STUDENTS.zip` (seed 20261101): SHA-256 of all 8 CSVs checked against `manifest.json` before import. All match.
- Imported into a **separate student Supabase project** (not the Fashion Returns project). The paused project was restored first.
- Applied the course `raw-ddl.sql` unchanged:
  - schema `raw`, 8 tables, every column `TEXT`;
  - no keys or constraints;
  - RLS on;
  - `raw.reject_changes()` trigger blocks UPDATE, DELETE and TRUNCATE.
- Load: each CSV row inserted as-is. Empty cells become NULL. Nothing trimmed, cast or fixed. Malformed values stay as text (e.g. `'HOME '` with a trailing space, negative quantities, `discount_pct = 1.5`, orphan `P955`…`P979`, 12 repeated line rows).
- Instructor answer key **not** imported. No clean tables yet; SILVER and GOLD come in later blocks.
- After loading, write grants were revoked from runtime roles (anon, authenticated, service_role), and `anon`/`authenticated` lost USAGE on schema `raw`.

## Verification (SQL Editor) — `verify.sql`
| table | rows | CSV | md5 match |
|---|---:|---:|:--:|
| customers | 150 | 150 | ✓ |
| products | 60 | 60 | ✓ |
| orders | 600 | 600 | ✓ |
| order_lines | 1,201 | 1,201 | ✓ |
| payments | 600 | 600 | ✓ |
| returns | 35 | 35 | ✓ |
| stores | 20 | 20 | ✓ |
| regional_targets | 36 | 36 | ✓ |
| **total** | **2,702** | **2,702** | ✓ |

- **MD5 check:** for each table, an MD5 of all rows (sorted, NULL → empty) equals the same MD5 computed from the CSV. So content was preserved, not just the row count.
- **Read-only test:** `update raw.stores …` fails with `Preserve RAW. Transform in SILVER/GOLD.`

## Tableau Desktop → Supabase (PostgreSQL connector)
- Connected on 15 Dec 2026 with Tableau Desktop 2026.3. I used the PostgreSQL connector with the PostgreSQL JDBC driver, the Supabase **Session pooler** (IPv4) on port 5432 and database `postgres`, with **Require SSL** on. The password was typed only in Tableau.
- Live connection. The table search `raw.` lists the 8 RAW tables. `orders (raw.orders)` shows **6 fields, 600 rows**, the same count as the SQL Editor. Every field is `Abc` (TEXT), so the malformed values stay as text.
- The Tableau *plugin* (MCP) was not available in my AI workspace. This is the separate Tableau Desktop database connection that the block asks for.

Screenshots: `01-sql-row-count.png` (SQL check), `02-vercel-landing.png` (live landing, 2×), `03-tableau-postgresql-raw.png` (Tableau Desktop live connection to `raw`). Landing also checked at 375 px: no horizontal scroll. No keys, passwords or personal data in this repo.
