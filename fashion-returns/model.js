export const MONTHS = Array.from({length:12},(_,i)=>`${i<3?2025:2026}-${String((i+9)%12+1).padStart(2,'0')}`);
export function summarize(rows) {
  const result = rows.reduce((a,r)=>({sold:a.sold+Number(r.sold),returned:a.returned+Number(r.returned),refundCents:a.refundCents+Math.round(Number(r.refunds)*100),fit:a.fit+Number(r.fit),sales_lines:a.sales_lines+Number(r.sales_lines)}),{sold:0,returned:0,refundCents:0,fit:0,sales_lines:0});
  return {...result, refunds:result.refundCents/100, rate:result.sold?100*result.returned/result.sold:null,fitShare:result.returned?100*result.fit/result.returned:null};
}
export function matches(r,f,period=true){return (!period||(r.month>=f.start&&r.month<=f.end))&&(!f.category||r.category===f.category)&&(!f.product||r.product_id===f.product)&&(!f.size||r.size===f.size);}
export function group(rows,key){const groups=new Map();for(const r of rows){const k=r[key];if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}return [...groups].map(([name,items])=>({name,...summarize(items),product_id:items[0].product_id,product_name:items[0].product_name,category:items[0].category}));}
export function analyze(data,f){
  const rows=data.cohorts.filter(r=>matches(r,f));
  const segment=data.cohorts.filter(r=>matches(r,f,false));
  const monthly=MONTHS.filter(m=>m>=f.start&&m<=f.end).map(month=>({month,...summarize(rows.filter(r=>r.month===month))}));
  const priorIndex=MONTHS.indexOf(f.end)-1;
  const current={month:f.end,...summarize(segment.filter(r=>r.month===f.end))};
  const previous=priorIndex>=0?{month:MONTHS[priorIndex],...summarize(segment.filter(r=>r.month===MONTHS[priorIndex]))}:null;
  const reasonMap=new Map();for(const r of data.reasons.filter(r=>matches(r,f))){const k=r.reason_code;if(!reasonMap.has(k))reasonMap.set(k,{name:r.reason_label,group:r.reason_group,returned:0});reasonMap.get(k).returned+=Number(r.returned);}
  return {totals:summarize(rows),monthly,current,previous,categories:group(rows,'category').sort((a,b)=>(b.rate??-1)-(a.rate??-1)),products:group(rows,'product_id').sort((a,b)=>(b.rate??-1)-(a.rate??-1)),sizes:group(rows,'size'),reasons:[...reasonMap.values()].sort((a,b)=>b.returned-a.returned)};
}
export function validate(data){
  if(data.contract!=='foundation-v1.1'||data.source_type!=='synthetic'||!Array.isArray(data.cohorts)||!Array.isArray(data.reasons))throw Error('The response does not match the approved synthetic data contract.');
  const keys=new Set();
  for(const r of data.cohorts){const key=[r.month,r.product_id,r.size].join('|');if(keys.has(key))throw Error('Duplicate aggregate key: load rejected.');keys.add(key);if(!MONTHS.includes(r.month)||!r.product_id||!r.product_name||!r.category||!['XS','S','M','L','XL'].includes(r.size))throw Error('Missing or invalid cohort dimensions.');for(const k of ['sold','returned','refunds','fit','sales_lines'])if(r[k]===null||r[k]===''||!Number.isFinite(Number(r[k]))||Number(r[k])<0)throw Error(`Invalid ${k}: load rejected.`);for(const k of ['sold','returned','fit','sales_lines'])if(!Number.isInteger(Number(r[k])))throw Error('Invalid unit counts.');if(Number(r.returned)>Number(r.sold)||Number(r.fit)>Number(r.returned))throw Error('Inconsistent cohort counts.');}
  const reasonKeys=new Set();let returned=0,fit=0;for(const r of data.reasons){const key=[r.month,r.product_id,r.size,r.reason_code].join('|');if(reasonKeys.has(key)||!keys.has([r.month,r.product_id,r.size].join('|'))||!r.reason_label||!r.reason_group||!Number.isInteger(Number(r.returned))||Number(r.returned)<=0)throw Error('Invalid return-reason aggregate.');reasonKeys.add(key);returned+=Number(r.returned);if(r.reason_group==='Fit')fit+=Number(r.returned);}
  const pe=data.practice_edits||{edit_count:0,eligible_units_delta:0},delta=Number(pe.eligible_units_delta);if(!Number.isInteger(delta)||!Number.isInteger(Number(pe.edit_count))||(delta!==0&&Number(pe.edit_count)<1)||Math.abs(delta)>Number(pe.edit_count)*20)throw Error('Invalid practice-edit summary: load rejected.');
  // Frozen foundation v1.1 totals; sold units may differ ONLY by the audited practice-edit delta reported by the database.
  const total=summarize(data.cohorts);if(total.sales_lines!==6229||total.sold!==7257+delta||total.returned!==1660||total.refundCents!==11085240||total.fit!==844||returned!==total.returned||fit!==total.fit)throw Error('Data does not reconcile to frozen foundation v1.1. Keeping the last validated screen; a changed source requires revalidation.');
  // Issue #1: the audited delta must sit in the SAME cohort (month × product × size) it explains.
  const byCohort=auditedDeltas(pe,keys,delta);
  if(foundationFingerprint(data,byCohort)!==FOUNDATION_V11_FINGERPRINT)throw Error('A cohort changed without an audited edit for that month, product and size. Keeping the last validated screen; a changed source requires revalidation.');
  return data;
}

// Issue #1 · per-cohort reconciliation against frozen foundation v1.1.
// The database reports the audited sold-unit delta per cohort (practice_edits.by_cohort) and how many sale lines no audited
// edit explains (practice_edits.unexplained_lines). validate() removes each audited delta from its own cohort and compares the
// result with a fingerprint of the frozen v1.1 cohorts and reasons. An integrity check (cyrb53, not cryptographic): a new
// foundation version must update this constant and public.foundation_v11_sales in one reviewed change.
export const FOUNDATION_V11_FINGERPRINT='10347a90b39b73-1aa6024aed64d0';
function auditedDeltas(pe,keys,delta){
  if(pe.unexplained_lines===undefined||!Number.isInteger(Number(pe.unexplained_lines))||Number(pe.unexplained_lines)!==0)throw Error('The database reports sales lines changed without an audited edit. Keeping the last validated screen.');
  if(!Array.isArray(pe.by_cohort))throw Error('Invalid practice-edit summary (per-cohort deltas missing): load rejected.');
  const out=new Map();let sum=0;
  for(const d of pe.by_cohort){const key=[d.month,d.product_id,d.size].join('|'),v=Number(d.delta);if(!keys.has(key)||out.has(key)||!Number.isInteger(v)||v===0)throw Error('Invalid practice-edit summary (per-cohort deltas): load rejected.');out.set(key,v);sum+=v;}
  if(sum!==delta||out.size>Math.max(Number(pe.edited_lines)||0,0))throw Error('Per-cohort practice-edit deltas do not add up to the audited total: load rejected.');
  return out;
}
function cyrb53(str,seed){let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677);}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return (4294967296*(2097151&h2)+(h1>>>0)).toString(16).padStart(14,'0');}
export function foundationCanonical(data,byCohort=new Map()){
  const c=data.cohorts.map(r=>{const key=[r.month,r.product_id,r.size].join('|');return [key,r.category,Number(r.sales_lines),Number(r.sold)-(byCohort.get(key)||0),Number(r.returned),Math.round(Number(r.refunds)*100),Number(r.fit)].join('|');}).sort();
  const q=data.reasons.map(r=>[r.month,r.product_id,r.size,r.reason_code,r.reason_group,Number(r.returned)].join('|')).sort();
  return c.join('\n')+'\n#\n'+q.join('\n');
}
export function foundationFingerprint(data,byCohort){const text=foundationCanonical(data,byCohort);return cyrb53(text,1)+'-'+cyrb53(text,2);}

// Internal benchmark: same product and sale cohort, with selected size excluded.
export function sizePeerComparison(data,f){
  if(!f.product||!f.size)return {status:'choose',message:'Select one product and one size above to compare it with the other sizes of that product.'};
  const base=data.cohorts.filter(r=>matches(r,{...f,size:''}));
  const selected=summarize(base.filter(r=>r.size===f.size));
  const peers=summarize(base.filter(r=>r.size!==f.size));
  const productName=base[0]?.product_name||data.cohorts.find(r=>r.product_id===f.product)?.product_name||f.product;
  const sizes=['XS','S','M','L','XL'].filter(s=>s!==f.size);
  if(!selected.sold||!peers.sold)return {status:'unavailable',selected,peers,productName,sizes,message:!selected.sold?'The selected size has no sold units in this period. A comparison cannot be calculated.':'The other sizes have no sold units in this period. A benchmark cannot be calculated.'};
  return {status:'available',selected,peers,productName,sizes,differencePp:selected.rate-peers.rate};
}

// Disjoint month/product/size aggregates preserve the approved sales-line model.
export function productDiagnostics(data,f){
 const rows=data.cohorts.filter(r=>matches(r,f));
 const totals=summarize(rows);
 const products=group(rows,'product_id').sort((a,b)=>b.returned-a.returned||b.sold-a.sold||a.name.localeCompare(b.name));
 const sizes=f.size?[f.size]:['XS','S','M','L','XL'];
 const cells=products.flatMap(p=>sizes.map(size=>({product_id:p.product_id,product_name:p.product_name,size,...summarize(rows.filter(r=>r.product_id===p.product_id&&r.size===size))})));
 return {totals,products,cells,sizes};
}

export const REASON_GROUPS=['Fit','Quality','Preference','Expectations','Unknown'];
export function reasonDiagnostics(data,f){
 const cohort=data.cohorts.filter(r=>matches(r,f)),rows=data.reasons.filter(r=>matches(r,f));
 const totals=summarize(cohort);
 const codes=[...new Set(rows.map(r=>r.reason_code))];
 const reasons=codes.map(code=>{const items=rows.filter(r=>r.reason_code===code);return {code,name:items[0].reason_label,group:items[0].reason_group,returned:items.reduce((n,r)=>n+Number(r.returned),0)};}).sort((a,b)=>b.returned-a.returned||a.code.localeCompare(b.code));
 const monthly=MONTHS.filter(m=>m>=f.start&&m<=f.end).map(month=>{const selected=rows.filter(r=>r.month===month),base=selected.reduce((n,r)=>n+Number(r.returned),0);return {month,returned:base,groups:REASON_GROUPS.map(name=>({name,returned:selected.filter(r=>r.reason_group===name).reduce((n,r)=>n+Number(r.returned),0)}))};});
 const months=monthly.map(r=>r.month),n=Math.floor(months.length/2);
 const period=ms=>{const selected=cohort.filter(r=>ms.includes(r.month)),t=summarize(selected);return {months:ms,...t,fitPerSold:t.sold?100*t.fit/t.sold:null,otherPerSold:t.sold?100*(t.returned-t.fit)/t.sold:null,products:group(selected,'product_id').sort((a,b)=>b.sold-a.sold)};};
 const comparison=n?{first:period(months.slice(0,n)),last:period(months.slice(-n)),omitted:months.length%2?[months[n]]:[]}:null;
 return {totals,reasons,monthly,comparison};
}
