# Session 5 · Block 02 · Give your agent a reference file

Synthetic data, fictional brand. No keys or webhook URLs in this folder.

## What was built
- **Guide file:** [`/agents/guide.md`](https://abrilmesa-fashion-returns.vercel.app/agents/guide.md), served from the app at a stable URL. It has two named rules: **R1** (fields that make a return record complete) and **R2** (first missing R1 field).
- **n8n:** the Exercise 1 workflow was extended with a second webhook (`fashion-check`, same header auth) → **AI Agent** (existing Groq model, `openai/gpt-oss-20b`) with the HTTP Request tool **`read_project_guide`** (GET the guide URL) → Respond to Webhook. Agent instruction: *"Read the project guide using the read tool on every run. Apply its named rule to the supplied selection. Return the rule ID, the result and the field or value that supports it. If the guide cannot be read, say the assessment is unavailable."* Importable nodes: [`n8n/record-check.nodes.json`](../../n8n/record-check.nodes.json).
- **App:** [`/agents/`](https://abrilmesa-fashion-returns.vercel.app/agents/) lets the user select a return record. The server route [`api/fashion-check.js`](../../api/fashion-check.js) sends the record's fields plus a `request_id` to n8n (URL and secret stay server-side). The page shows the rule ID, result, supporting detail and guide version next to the selection.

## The test: same record, two runs
Unchanged record: **R000045** · Cargo Trousers · size M · sale_line_id S000168 · return_date 2025-12-21 · returned_units 1 · refund_usd 79.00 · reason_code **UNK** (not reported).

| Run | Guide | Rule R1 | Dashboard result | n8n execution | request_id |
|---|---|---|---|---|---|
| Before | [v1](guide-v1.md) | return_id, sale_line_id, return_date, returned_units, refund_usd | **R1 · Complete**, all five fields with values | #12 (18:59:26), tool read "Guide version: v1" | 04a42a7d-1a21-4602-a724-5763397ae4c8 |
| After | [v2](guide-v2.md) | same five fields **+ 6. reason_code (a reported reason; UNK does not count)** | **R2 · Incomplete**, `reason_code: UNK` | #13 (19:00:32), tool read "Guide version: v2" | 338258ef-f862-4e5b-8f0a-d866d73c9b56 |

Only the file changed between runs (commit d63d783). The record, the workflow and the agent instruction stayed the same.

## Screenshots
1. `01-dashboard-before-guide-v1.png`: dashboard, R000045 → R1 · Complete (guide v1).
2. `02-dashboard-after-guide-v2.png`: dashboard, same record → R2 · Incomplete, reason_code: UNK (guide v2).
3. `03-n8n-tool-read-guide-v2.png`: execution #13, `read_project_guide` output with the v2 text the agent retrieved, including "6. reason_code".
