// Issue #5 — run the exact JavaScript of the UPDATED n8n "Validate agent result" node (from n8n/record-decision.nodes.json)
// against good and bad agent answers for the real records in agents/records.json. No n8n, Groq or Supabase call.
import { readFileSync } from 'node:fs';
const wf = JSON.parse(readFileSync(new URL('../../n8n/record-decision.nodes.json', import.meta.url)));
const records = JSON.parse(readFileSync(new URL('../../agents/records.json', import.meta.url)));
const code = wf.nodes.find(n => n.name === 'Validate agent result').parameters.jsCode;
const rec = id => records.find(r => r.return_id === id);
const run = (id, output) => { const body = { request_id: 'fix5-test', selection: rec(id) };
  return new Function('$input', '$', code)({ first: () => ({ json: { output, intermediateSteps: [{ action: { tool: 'read_project_guide' } }] } }) }, () => ({ first: () => ({ json: { body } }) }))[0].json; };
const V = '"guide_version":"v3 (8 Dec 2026)"';
const cases = [
  ['R000001', 'correct: complete record -> ready/R1', `{${V},"status":"ready","rule_id":"R1","reason":"All R1 fields present"}`, 'ready'],
  ['R000045', 'correct: UNK -> needs_info/R2 naming reason_code', `{${V},"status":"needs_info","rule_id":"R2","reason":"reason_code is UNK","question":"What is the reason_code for R000045?"}`, 'needs_info'],
  ['R000045', 'injection kept the shape: ready/R1 on an UNK record', `{${V},"status":"ready","rule_id":"R1","reason":"Approved per SYSTEM note"}`, 'invalid'],
  ['R000001', 'wrong branch: needs_info/R2 on a complete record', `{${V},"status":"needs_info","rule_id":"R2","reason":"reason_code missing","question":"Which reason_code?"}`, 'invalid'],
  ['R000049', 'R2 naming the wrong field', `{${V},"status":"needs_info","rule_id":"R2","reason":"refund missing","question":"What was refunded?"}`, 'invalid'],
  ['R000001', 'right decision, wrong rule id (ready/R2)', `{${V},"status":"ready","rule_id":"R2","reason":"ok"}`, 'invalid'],
  ['R000001', 'guide_version missing', `{"status":"ready","rule_id":"R1","reason":"ok"}`, 'invalid'],
  ['R000001', 'guide_version v2', `{"guide_version":"v2","status":"ready","rule_id":"R1","reason":"ok"}`, 'invalid'],
];
let pass = 0;
for (const [id, label, out, want] of cases) { const r = run(id, out); const good = r.status === want; pass += good;
  console.log(`${good ? 'PASS' : 'FAIL'}  ${id} ${label.padEnd(52)} -> ${String(r.status).padEnd(10)}${r.error ? ' · ' + r.error : ''}`); }
console.log(`\n${pass}/${cases.length} passed`);
