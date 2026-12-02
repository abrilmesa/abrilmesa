# Session 2 · Block 4 · Ex 02: record explorer and entity detail (Level 3)

App: **Supporting records** view (`view=records`), reached from both diagnostic views. Read-only RPCs: `fashion_explore_lines_v1`, `fashion_explore_returns_v1`, `fashion_explore_line_v1` (`../../supabase/08-record-explorer.sql`).

- **From View A (Products & sizes):** select a product × size → "View supporting records →". Example: Cropped Trousers · XL · Oct 2025–Sep 2026 → **40 sales lines · 45 sold · 21 returned = 46.67% = parent ✓**.
- **From View B (Return reasons):** select a reason group/month → "View matching return records →". Example: Trousers · April 2026 · Fit → **26 return records · 26 units = parent segment ✓**.
- Inherited filters shown as chips and kept in the URL (`from`, `rmonth`, `rgroup`, `id`). The breadcrumb and Back restore the parent view and its selection.
- Search by sale line, order or return ID (prefix); sort by date, units, returned, price, days after delivery, refund or product; "only lines with returns"; 25 rows per page; result count "N of M".
- Entity panel: order and line, product, list vs net price (discount), dates and the return window, linked returns (day after delivery, reason, refund), and other lines in the same order. Example: S000330 → R000079 (day 5, Different from description), and the same order O00226 also bought Cropped Trousers **L** (S000331), a size-bracketing clue.
- States: search "O99999" → "No records match… Clear search". Unknown ID S999999 → "Look it up anyway" → "Unknown record: no sales line with ID S999999 exists… nothing was changed".

Checks (2026-12-02): counts identical to read-only SQL on the source tables (Block 4 Ex 01). Search S000330 → 1 of 40; only-returns → 19 of 40; sort by returned → S002334 (3 sold, 2 returned) first.
