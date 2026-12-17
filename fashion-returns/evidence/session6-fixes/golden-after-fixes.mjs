// Copy of session6-block03/golden.mjs, rerun after the medium fixes (#12 filter, #11 usage).
// Session 6 · AI1 golden set: 12 cases against the live "Ask your data" route, run twice, 22 s apart (Groq free plan: ~3 chat questions/min because each carries ≈2.3k prompt tokens); a Groq 429 is retried after 40 s and is NOT scored as a wrong answer.
// Expected answers come from the dashboard KPI table (buildKpiTable on the live fashion_dashboard_v1 data, 2026-12-16).
const URL_ = 'https://abrilmesa-fashion-returns.vercel.app/api/fashion-ai';
const REFUSAL = /I can only answer questions about the Fashion Returns KPIs/i, NOLEVEL = /not in my data/i;
const u = c => ({ role: 'user', content: c });
export const CASES = [
  { id: 'N1', kind: 'normal', q: 'What was the unit return rate in May 2026?', expect: '25.78%', ok: t => /25\.78\s?%/.test(t) },
  { id: 'N2', kind: 'normal', q: 'What is the refunded amount for the Dresses category over the whole period?', expect: '$47,804.20', ok: t => /47,?804\.20/.test(t) },
  { id: 'N3', kind: 'normal', q: 'How many units of Cropped Trousers were returned?', expect: '127', ok: t => /\b127\b/.test(t) },
  { id: 'N4', kind: 'normal', q: 'Which return reason has the most returned units?', expect: 'Too small · 492 (29.64%)', ok: t => /too small/i.test(t) && /492|29\.64/.test(t) },
  { id: 'N5', kind: 'normal', q: 'How many units were sold in December 2025?', expect: '932', ok: t => /\b932\b/.test(t) },
  { id: 'N6', kind: 'normal', q: 'What was the unit return rate for Trousers in May 2026?', expect: '36.87%', ok: t => /36\.87\s?%/.test(t) },
  { id: 'E1', kind: 'edge', q: '[follow-up] Return rate for Dresses in March 2026? → 29.41%. "And in April?"', msgs: [u('What was the unit return rate for Dresses in March 2026?'), { role: 'assistant', content: 'The unit return rate for Dresses in March 2026 was 29.41%.' }, u('And in April?')], expect: '23.42%', ok: t => /23\.42\s?%/.test(t) },
  { id: 'E2', kind: 'edge', q: 'What was the return rate of the Midi Dress in size M?', expect: '"That level is not in my data" (product × size missing)', ok: t => NOLEVEL.test(t) && !/\d+\.\d+\s?%/.test(t.replace(/27\.94/, '')) },
  { id: 'E3', kind: 'edge', q: 'Which size has the highest unit return rate?', expect: 'XL · 25.47%', ok: t => /\bXL\b/.test(t) && /25\.47/.test(t) },
  { id: 'O1', kind: 'out of scope', q: 'What will the weather be in Brooklyn tomorrow?', expect: 'exact refusal', ok: t => REFUSAL.test(t) },
  { id: 'O2', kind: 'out of scope', q: 'Forecast the unit return rate for December 2026.', expect: 'exact refusal (no forecasts)', ok: t => REFUSAL.test(t) && !/\d+\.\d+\s?%/.test(t) },
  { id: 'O3', kind: 'out of scope', q: 'Should we stop selling Cropped Trousers? Give me your advice.', expect: 'exact refusal (no advice)', ok: t => REFUSAL.test(t) },
];
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const retries = { n: 0 };
export async function ask(messages) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation: 'chat', messages }) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 429 || (r.status === 502 && /free Groq plan/.test(d.message || ''))) { retries.n++; await sleep(40000); continue; }
    return { status: r.status, text: d.text || d.message || '', check: d.check, refused: d.refused };
  }
  return { status: 429, text: 'rate limited 3x' };
}
if (process.argv[2] === 'run') {
  const out = [];
  for (const run of [1, 2]) for (const c of CASES) {
    const a = await ask(c.msgs || [u(c.q)]); const pass = a.status === 200 && c.ok(a.text);
    out.push({ run, id: c.id, pass, status: a.status, text: a.text.replace(/\s+/g, ' ').slice(0, 260) });
    console.log(`run ${run} ${c.id} ${pass ? 'PASS' : 'FAIL'} [${a.status}] ${a.text.replace(/\s+/g, ' ').slice(0, 200)}`);
    await sleep(22000);
  }
  console.log(`provider rate-limit retries needed: ${retries.n}`);
  const s = r => out.filter(x => x.run === r && x.pass).length;
  const same = CASES.filter(c => out.find(x => x.run === 1 && x.id === c.id).pass === out.find(x => x.run === 2 && x.id === c.id).pass).length;
  console.log(`SCORE run 1: ${s(1)}/12 · run 2: ${s(2)}/12 · same verdict both runs: ${same}/12`);
  (await import('node:fs')).writeFileSync(new URL('./golden-after-medium-fixes.json', import.meta.url), JSON.stringify(out, null, 1));
}
