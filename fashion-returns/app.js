import {MONTHS,analyze,validate,sizePeerComparison,productDiagnostics,reasonDiagnostics,REASON_GROUPS} from './model.js';
const $=id=>document.getElementById(id);
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=value=>Number(value).toLocaleString('en-US');
const pct=value=>value===null?'N/A':`${value.toFixed(2)}%`;
const usd=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(value);
const monthName=(month,short=false)=>new Date(`${month}-01T12:00:00Z`).toLocaleDateString('en-GB',{month:short?'short':'long',...(short?{}:{year:'numeric'}),timeZone:'UTC'});
let data=null,source='',retrievedAt='',view='overview',comparisonMode='prior-month';
let reasonEvidence={code:'',group:'',month:''};
let overviewEntry=null;
const clearEvidence=()=>{reasonEvidence={code:'',group:'',month:''};};
const filters={start:MONTHS[0],end:MONTHS.at(-1),category:'',product:'',size:''};
const definitions={
  rate:['Unit return rate','Returned units ÷ sold units × 100, for the selected original sales cohort. Only deliveries with a complete 30-day return window are eligible. Returns must occur 1–30 days after delivery and by 9 November 2026. Unknown reasons stay included. An empty sold-unit denominator displays N/A. Rates are recomputed from totals, never averaged.'],
  returned:['Returned units','Sum of accepted returned units linked to the selected original sales cohort, including later return dates within the approved observation window. Return records are aggregated by sales line before joining sold units, preventing double counting. Zero means no accepted returned units in the selection.'],
  refunds:['Refunded amount (USD)','Sum of product-price refunds attributable to the selected original sales cohort. Excludes tax, shipping and handling costs. This is a refund measure, not lost profit or cash flow by refund date. Empty selections show $0.00.'],
  fit:['Fit-related share','Units reported as Too small or Too large ÷ all returned units × 100. Unknown reasons remain in the denominator. No returned units means N/A. Reported reasons do not establish causation. This measure is not changed by a local reason selection.']
};
for(const id of ['start','end'])$(id).innerHTML=MONTHS.map(m=>`<option value="${m}">${monthName(m,true)} ${m.slice(0,4)}</option>`).join('');
$('start').value=filters.start;$('end').value=filters.end;
function setBusy(busy){
  $('reload').disabled=busy;
  $('reload').textContent=busy?'Loading…':'Refresh data ↻';
  $('reset').disabled=busy||!data;
  $('content').setAttribute('aria-busy',String(busy));
  document.querySelectorAll('#filters select,#comparison-mode').forEach(el=>el.disabled=busy||!data);
  const compare=$('compare-size-shortcut'),clear=$('clear-item-selection');
  if(compare)compare.disabled=busy||!data||!filters.product||!filters.size;
  if(clear)clear.disabled=busy||!data||(!filters.product&&!filters.size);
  if(busy){
    $('source-status').textContent=data?'Updating data… Showing the last validated results.':'Loading and validating data…';
    if(!data)$('content').innerHTML='<p class="loading" role="status">Loading the approved data foundation… Please wait.</p>';
  }
}
function focusHeading(){ $('page-title').focus({preventScroll:true}); window.scrollTo({top:0,behavior:'instant'}); }
function notice(message){$('notice').textContent=message;$('notice').hidden=!message;}
function setupOptions(){
  const categories=[...new Set(data.cohorts.map(r=>r.category))].sort();
  $('category').innerHTML='<option value="">All categories</option>'+categories.map(c=>`<option>${esc(c)}</option>`).join('');
  $('category').value=filters.category;
  updateProducts();$('size').innerHTML='<option value="">All sizes</option>'+['XS','S','M','L','XL'].map(s=>`<option>${s}</option>`).join('');$('size').value=filters.size;
}
function updateProducts(){const products=[...new Map(data.cohorts.filter(r=>!filters.category||r.category===filters.category).map(r=>[r.product_id,r])).values()].sort((a,b)=>a.product_name.localeCompare(b.product_name));if(filters.product&&!products.some(p=>p.product_id===filters.product))filters.product='';$('product').innerHTML='<option value="">All products</option>'+products.map(p=>`<option value="${esc(p.product_id)}">${esc(p.product_name)}</option>`).join('');$('product').value=filters.product;}
function restoreUrl(){overviewEntry=history.state?.overviewEntry||null;const p=new URLSearchParams(location.hash.slice(1));comparisonMode=p.get('comparison')==='size-peers'?'size-peers':'prior-month';for(const k of ['start','end'])if(MONTHS.includes(p.get(k)))filters[k]=p.get(k);if(filters.start>filters.end)filters.end=filters.start;for(const k of ['category','product','size'])filters[k]=p.get(k)||'';if(!data.cohorts.some(r=>r.category===filters.category))filters.category='';if(!data.cohorts.some(r=>r.product_id===filters.product))filters.product='';if(!['XS','S','M','L','XL'].includes(filters.size))filters.size='';view=['overview','products','reasons','price','records'].includes(p.get('view'))?p.get('view'):'overview';reasonEvidence={code:p.get('evidenceReason')||'',group:REASON_GROUPS.includes(p.get('evidenceGroup'))?p.get('evidenceGroup'):'',month:MONTHS.includes(p.get('evidenceMonth'))?p.get('evidenceMonth'):''};restoreRecordsUrl(p);$('start').value=filters.start;$('end').value=filters.end;}
function saveUrl(push=false){const p=new URLSearchParams({view,comparison:comparisonMode,...Object.fromEntries(Object.entries(filters).filter(([,v])=>v))});if(view==='reasons'){if(reasonEvidence.code)p.set('evidenceReason',reasonEvidence.code);if(reasonEvidence.group)p.set('evidenceGroup',reasonEvidence.group);if(reasonEvidence.month)p.set('evidenceMonth',reasonEvidence.month);}if(view==='records')saveRecordsUrl(p);const url=`${location.pathname}${location.search}#${p}`;history[push&&location.hash!==`#${p}`?'pushState':'replaceState']({overviewEntry},'',url);}
function kpis(t){return `<section class="kpis" aria-label="Key performance indicators">${[
  ['rate','Unit return rate',pct(t.rate),`${num(t.returned)} / ${num(t.sold)} sold units`,'products'],
  ['returned','Returned units',num(t.returned),'Within the selected sales cohort','products'],
  ['refunds','Refunded amount',usd(t.refunds),'USD · Product refunds, not profit loss','products'],
  ['fit','Fit-related share',pct(t.fitShare),`${num(t.fit)} / ${num(t.returned)} returned units`,'reasons']
].map(([key,title,value,note,target],i)=>`<article class="card kpi ${i===0?'primary':''}"><div class="kpi-label">${title}<button class="help" data-help="${key}" aria-label="Definition: ${title}">?</button></div><div class="kpi-value ${key==='refunds'?'money':''}" data-kpi="${key}">${view==='overview'?`<button class="kpi-finding" data-finding="${key}" aria-haspopup="dialog" aria-label="Actions for ${title}: ${value}">${value}</button>`:value}</div><p class="kpi-note">${note}</p><button class="ai-explain" data-ai-explain="${key}" aria-haspopup="dialog" aria-label="Explain this value with AI: ${title} ${value}">✦ Explain this value</button><button class="kpi-link" data-view="${target}">${target==='products'?'View product performance':'Explore return reasons'} ↗</button></article>`).join('')}</section>`;}
function priorMonthComparison(a){
  const c=a.current,p=a.previous;
  if(!p||c.rate===null||p.rate===null)return `<strong>${monthName(c.month)}: ${pct(c.rate)}</strong><small>Prior-month comparison unavailable: ${!p?'the previous month is outside source coverage.':'one cohort has no sold units.'} No target has been invented.</small>`;
  const d=c.rate-p.rate;
  return `<p class="comparison-title">LATEST MONTH VS PRIOR MONTH</p><div class="comparison-grid"><div><span>${monthName(c.month)}</span><strong>${pct(c.rate)}</strong><small>${num(c.returned)} / ${num(c.sold)} sold</small></div><div><span>${monthName(p.month)}</span><strong>${pct(p.rate)}</strong><small>${num(p.returned)} / ${num(p.sold)} sold</small></div><div><span>Change</span><strong>${d>0?'+':''}${d.toFixed(2)} <em>pp</em></strong><small>percentage points</small></div></div><p class="comparison-basis">Same category, product and size filters · complete 30-day observation windows.</p>${aiChangeButton()}`;
}
function sizeComparison(){
  const b=sizePeerComparison(data,filters);
  const basis=`Internal synthetic benchmark · ${monthName(filters.start)}–${monthName(filters.end)} · same product and eligibility rules. Rates are ratios of sums, not averages of size rates.`;
  if(b.status==='choose')return `<p class="comparison-title">SIZE VS OTHER SIZES</p><p class="comparison-message">${esc(b.message)}</p><p class="comparison-basis">Choose a product and a size to define the reference. No industry target is assumed.</p>`;
  if(b.status==='unavailable')return `<p class="comparison-title">${esc(b.productName)} · SIZE VS OTHER SIZES</p><p class="comparison-message">Comparison unavailable: ${esc(b.message)}</p><p class="comparison-basis">Zero sold-unit denominators produce N/A, not 0%. ${basis}</p>`;
  const d=b.differencePp;
  return `<p class="comparison-title">${esc(b.productName)} · FULL SELECTED PERIOD</p><div class="comparison-grid"><div><span>Selected size ${esc(filters.size)}</span><strong>${pct(b.selected.rate)}</strong><small>${num(b.selected.returned)} / ${num(b.selected.sold)} sold</small></div><div><span>Other sizes</span><strong>${pct(b.peers.rate)}</strong><small>${num(b.peers.returned)} / ${num(b.peers.sold)} sold</small></div><div><span>Selected − others</span><strong>${d>0?'+':''}${d.toFixed(2)} <em>pp</em></strong><small>percentage points</small></div></div><p class="comparison-basis">${basis}<br>Reference: ${esc(b.sizes.join(', '))}; size ${esc(filters.size)} is excluded. Both returned and sold units are pooled across the other sizes.<br>This flags a size to investigate; different buyers and sample sizes can affect rates. It does not prove a sizing problem.</p>`;
}
function comparison(a){return `<div class="comparison-control"><label for="comparison-mode">COMPARISON MODE</label><select id="comparison-mode" ${$('reload').disabled?'disabled':''}><option value="prior-month" ${comparisonMode==='prior-month'?'selected':''}>Latest month vs prior month</option><option value="size-peers" ${comparisonMode==='size-peers'?'selected':''}>Selected size vs other sizes</option></select></div><div id="comparison-result" role="status" aria-live="polite" aria-atomic="true">${comparisonMode==='size-peers'?sizeComparison():priorMonthComparison(a)}</div>`;}
function trend(a){const w=620,h=260,L=40,R=14,T=20,B=60;const points=a.monthly;const ymax=Math.max(35,Math.ceil(Math.max(...points.map(p=>p.rate??0))/10)*10);const x=i=>points.length===1?(L+w-R)/2:L+i*(w-L-R)/(points.length-1);const y=v=>T+(ymax-v)*(h-T-B)/ymax;
  // Split at missing cohorts rather than draw a line through missing rates.
  let paths=[],path='';for(let i=0;i<points.length;i++){const p=points[i];if(p.rate===null){if(path)paths.push(path);path='';}else path+=`${path?' L':'M'}${x(i)},${y(p.rate)}`;}if(path)paths.push(path);
  const ticks=Array.from({length:Math.floor(ymax/10)+1},(_,i)=>i*10);
  return `<svg class="trend" viewBox="0 0 ${w} ${h}" role="group" aria-label="Monthly unit return rate. Use the labeled month buttons to inspect a month."><title>Monthly unit return rate by original sale month</title>${ticks.map(v=>`<line x1="${L}" x2="${w-R}" y1="${y(v)}" y2="${y(v)}" stroke="#e4dfe6"/><text x="${L-10}" y="${y(v)+4}" text-anchor="end" fill="#716977" font-size="10">${v}%</text>`).join('')}${paths.map(d=>`<path d="${d}" fill="none" stroke="#665078" stroke-width="3"/>`).join('')}${points.map((p,i)=>`${p.rate!==null?`<g class="point" tabindex="0" role="button" data-month="${p.month}" aria-label="${monthName(p.month)}: ${pct(p.rate)}, ${p.returned} returned, ${p.sold} sold. Open product breakdown"><title>${monthName(p.month)}: ${pct(p.rate)} · ${p.returned} returned / ${p.sold} sold</title><circle class="focus-ring" cx="${x(i)}" cy="${y(p.rate)}" r="11"/><circle class="point-dot" cx="${x(i)}" cy="${y(p.rate)}" r="${i===points.length-1?5:3.5}"/></g>`:''}<text class="month-tick month-${i} ${i===points.length-1?'last-month':''}" x="${x(i)}" y="${h-32}" text-anchor="middle" fill="#716977" font-size="10">${monthName(p.month,true)}</text>${i===0||p.month.endsWith('-01')?`<text class="year-tick" x="${x(i)}" y="${h-7}" text-anchor="middle" fill="#716977" font-size="9">${p.month.slice(0,4)}</text>`:''}`).join('')}</svg>`;
}
function categories(a){const max=Math.max(35,Math.ceil(Math.max(...a.categories.map(c=>c.rate??0))/10)*10);return `<div class="category-list">${a.categories.map(c=>`<button class="category-row" data-category="${esc(c.name)}" aria-label="Explore ${esc(c.name)}: ${pct(c.rate)}, ${c.returned} returned of ${c.sold} sold"><span class="category-header"><span>${esc(c.name)} ↗</span><span>${pct(c.rate)}</span></span><span class="track"><span class="bar" style="width:${(c.rate??0)/max*100}%"></span>${a.totals.rate!==null?`<span class="reference" style="left:${a.totals.rate/max*100}%"></span>`:''}</span><small>${num(c.returned)} returned / ${num(c.sold)} sold</small></button>`).join('')}</div><div class="category-axis"><span>0%</span><span>${max/2}%</span><span>${max}%</span></div><p class="legend"><span></span> Overall selected-cohort rate: ${pct(a.totals.rate)}<br>Compare rates alongside sales and return volumes.</p><button class="chart-action" data-view="products">Explore products & sizes →</button>`;}
function trendSummary(a){const values=a.monthly.filter(m=>m.rate!==null).map(m=>m.rate);return values.length?`Monthly rates range from ${pct(Math.min(...values))} to ${pct(Math.max(...values))}. Exact counts and percentages are available in the table below.`:'No monthly rates can be calculated for these filters.';}
function selectionActions(){
  const ready=Boolean(filters.product&&filters.size),busy=$('reload').disabled;
  return `<section class="selection-actions" aria-label="Actions for the selected product and size"><div><strong>Actions for this selection</strong><p id="selection-action-help">${ready?'Compare this size with the other sizes of the same product.':'Choose one product and one size above to enable comparison.'}</p><p id="clear-item-help">Clearing product and size keeps your sales period and category.</p></div><button class="button" id="compare-size-shortcut" data-compare-size aria-describedby="selection-action-help" ${!ready||busy?'disabled':''}>${ready?`Compare ${esc(filters.size)} with other sizes`:'Compare a size'} →</button><button class="button secondary" id="clear-item-selection" data-clear-item aria-describedby="clear-item-help" ${(!filters.product&&!filters.size)||busy?'disabled':''}>Clear product & size</button></section>`;
}
function overview(a){return `${selectionActions()}<section id="ai-suggest" class="card ai-suggest" aria-label="AI suggestions" aria-live="polite"></section>${kpis(a.totals)}${findingsCard()}${whatIfCard()}${a.totals.sold?`<section class="charts"><article class="card chart-card"><h2>How is the return rate changing?</h2><p class="chart-sub">Monthly unit return rate (%) · original sale month</p>${trend(a)}<p class="chart-summary">${trendSummary(a)}</p><details class="monthly-data"><summary>Read monthly values · accessible table</summary><div class="table-scroll" tabindex="0" role="region" aria-label="Monthly values; scroll horizontally if needed"><table><caption>Original sale month · sold and returned units · unit return rate (%)</caption><thead><tr><th>SALE MONTH</th><th>SOLD</th><th>RETURNED</th><th>RATE</th></tr></thead><tbody>${a.monthly.map(m=>`<tr><td>${monthName(m.month)}</td><td class="number">${num(m.sold)}</td><td class="number">${num(m.returned)}</td><td class="number">${pct(m.rate)}</td></tr>`).join('')}</tbody></table></div></details><p class="chart-detail" id="point-detail">Select a month to explore its products and sizes.</p><div class="comparison">${comparison(a)}</div></article><article class="card chart-card"><h2>Where should I look next?</h2><p class="chart-sub">Unit return rate by category · full selected period</p>${categories(a)}</article></section>`:`<section class="card empty"><h2>No sales match these filters</h2><p>Totals are zero; rates are N/A because there is no denominator.<br>Broaden the period or reset your filters.</p><button class="button" data-reset>Reset filters</button></section>`}<section class="actions"><article class="card"><h2>Investigate product and size performance</h2><p>Compare rates and volumes before choosing which products to review.</p><button class="button" data-view="products">Open Products & sizes →</button></article><article class="card"><h2>Understand the reported reasons</h2><p>Explore fit, quality and expectations. Unknown reasons remain visible.</p><button class="button secondary" data-view="reasons">Open Return reasons →</button></article></section>`;}
function rememberOverview(){if(view==='overview')overviewEntry={filters:{...filters},comparisonMode};}
function returnOverview(){
 if(overviewEntry){Object.assign(filters,overviewEntry.filters);comparisonMode=overviewEntry.comparisonMode;setupOptions();$('start').value=filters.start;$('end').value=filters.end;}
 clearEvidence();view='overview';render({push:true});focusHeading();
}
function journeyScope(){return `<section class="journey-scope" aria-label="Filter scope and navigation"><p><strong>Shared across all screens:</strong> original sale period, category, product and size. Rates always use returned / sold units.</p><p>${view==='overview'?'Choose Products & sizes to locate the pattern, or Return reasons to test an explanation.':`Back to overview restores your starting filters and comparison mode. Sidebar Overview does the same. <button data-view="${view==='products'?'reasons':'products'}" class="text-button">${view==='products'?'Continue to Return reasons':'Continue to Products & sizes'} →</button>`}</p><p>Reset all filters clears global and local selections for the current journey. ${view==='reasons'?'Local reason/month selections apply only to evidence inside the shared cohort; they never change headline KPIs. Changing a global filter clears the local selection.':''}</p></section>`;}

function products(a){
 const d=productDiagnostics(data,filters),t=d.totals,max=Math.max(1,...d.products.map(p=>p.returned));
 const selected=filters.product?data.cohorts.find(r=>r.product_id===filters.product):null;
 return `<div class="breadcrumb"><button data-return-overview>← Back to overview</button> / Products & sizes</div>
 <p class="diagnostic-note">Rank absolute contribution, then compare rates against sold units. All charts use the shared original-sale filters above. Reported patterns are associations, not proof of a sizing problem.</p>
 ${kpis(t)}
 ${aiInsightCard()}
 ${!t.sold?`<section class="card empty"><h2>No sales match these filters</h2><p>Rates are N/A because there is no sold-unit denominator. Broaden the period or reset filters.</p><button class="button" data-reset>Reset filters</button></section>`:`
 <section class="card diagnostic-section"><h2>Which products contribute most returns?</h2><p class="chart-sub">Ranked by returned units ↓ · share of ${num(t.returned)} selected-cohort returns · rate = returned / sold</p>
 <p class="chart-summary">Selected-cohort return rate: <strong>${pct(t.rate)}</strong>. A large contribution can reflect more sales; compare each rate with this cohort rate. Click a product to narrow the investigation.</p>
 <div class="product-ranking">${d.products.map(p=>`<button class="rank-row" data-product-select="${esc(p.product_id)}" aria-label="Select ${esc(p.product_name)}, ${p.returned} returned of ${p.sold} sold, ${pct(p.rate)}"><span class="rank-name">${esc(p.product_name)} <small>${esc(p.category||'Unknown category')}</small></span><span class="rank-track"><span style="width:${p.returned/max*100}%"></span></span><span class="rank-values"><strong>${num(p.returned)} returned</strong><small>${num(p.sold)} sold · ${pct(p.rate)}</small><small>${pct(t.returned?100*p.returned/t.returned:null)} of returns</small></span></button>`).join('')}</div>
 </section>
 <section class="card diagnostic-section"><h2>Which product and size combinations stand out?</h2><p class="chart-sub">Unit return rate (%) · every cell shows returned / sold units · darker = higher rate, fixed 0–100% scale</p>
 <p class="chart-summary">Counts remain visible for small groups; no group is excluded by sample size. Zero sales = N/A; sales with no returns = 0%. Unreported return reasons remain in all returned-unit totals. Select a cell to prepare its evidence context.</p>
 <div class="table-scroll heatmap-scroll" tabindex="0" role="region" aria-label="Product by size rates; scroll horizontally if needed"><table class="heatmap"><caption>Product × size · original sales cohort · keyboard-operable cells</caption><thead><tr><th scope="col">PRODUCT</th>${d.sizes.map(z=>`<th scope="col">${z}</th>`).join('')}</tr></thead><tbody>${d.products.map(p=>`<tr><th scope="row">${esc(p.product_name)}</th>${d.sizes.map(z=>{const c=d.cells.find(c=>c.product_id===p.product_id&&c.size===z);return `<td><button data-product-select="${esc(p.product_id)}" data-size-select="${z}" style="background:hsl(276 24% ${c.rate===null?97:97-c.rate*.42}%)" aria-label="Select ${esc(p.product_name)} size ${z}: ${pct(c.rate)}, ${c.returned} returned of ${c.sold} sold"><strong>${pct(c.rate)}</strong><small>${c.returned} / ${c.sold}</small></button></td>`;}).join('')}</tr>`).join('')}</tbody></table></div></section>
 <section class="card diagnostic-section"><h2>Reconciliation to the selected overview cohort</h2><p class="chart-sub">Product and size groups are disjoint. Recompute percentages from their totals.</p><dl class="reconcile"><div><dt>Sold units</dt><dd>${num(d.products.reduce((n,p)=>n+p.sold,0))} / ${num(t.sold)} overview</dd></div><div><dt>Returned units</dt><dd>${num(d.products.reduce((n,p)=>n+p.returned,0))} / ${num(t.returned)} overview</dd></div><div><dt>Recomputed rate</dt><dd>${pct(t.rate)} = ${num(t.returned)} / ${num(t.sold)}</dd></div></dl></section>`}
 <section class="card diagnostic-section evidence-selection" aria-label="Selection for future record detail"><h2>${selected?'Evidence selection prepared':'Choose a product or size to investigate'}</h2><p>${selected?`${esc(selected.product_name)} · ${filters.size?'Size '+esc(filters.size):'All sizes'} · ${monthName(filters.start)}–${monthName(filters.end)} · ${num(t.sales_lines)} sales lines, ${num(t.sold)} sold units and ${num(t.returned)} returned units.`:'Use a product bar or heatmap cell. The shared filter summary and URL will retain the selected product and size.'}</p><p>Record-detail handoff: eligible original sales lines, including lines without returns, then sale_line_id → linked returns. Choose one product and one size, then open record detail to read and correct individual sale lines through the protected server path.</p>${selected&&filters.size?`<div class="action-list" role="group" aria-label="Actions for this selection"><p class="action-scope"><strong>Acting on:</strong> ${esc(selected.product_name)} · Size ${esc(filters.size)} · ${monthName(filters.start)}–${monthName(filters.end)} · ${pct(t.rate)} (${num(t.returned)} / ${num(t.sold)})</p>
<div class="action-row"><button class="button" data-open-trello>Ask the team to investigate →</button><span><b>Trello · creates 1 card.</b> Opens a draft for this size you can edit; nothing is created until you review and confirm.</span></div>
<div class="action-row"><button class="button" data-explore="products">View supporting records →</button><span><b>Level 3 · read-only.</b> Every sales line behind this product and size, with search, sort and a record panel.</span></div>
<div class="action-row"><button class="button secondary" data-open-records>Check or correct a sale line →</button><span><b>Supabase · may change 1 number.</b> Read-only first; a change needs a reason, a preview of its effect and your confirmation, and is logged.</span></div>
<div class="action-row"><button class="button secondary" type="button" data-open-github>Report a data/app problem →</button><span><b>GitHub · opens 1 issue for developers.</b> For problems with the dashboard itself, not business follow-up. Reviewed before anything is opened.</span></div>
<div class="action-row"><button class="button secondary" data-download-selection>Download selection context</button><span><b>This device only.</b> Saves a JSON summary; nothing is sent.</span></div></div>`:selected?'<button class="button" data-download-selection>Download selection context</button> <span class="action-note">Choose one size to see follow-up actions.</span>':''} <button class="button secondary" data-view="reasons">Explore reported reasons →</button></section>`;
}
const reasonColors={Fit:'#665078',Quality:'#a9775b',Preference:'#466e73',Expectations:'#596a39',Unknown:'#77717b'};
const signed=value=>`${value>0?'+':''}${value.toFixed(2)} pp`;
function cohortExplanation(d){
 const c=d.comparison;
 if(!c)return '<p class="chart-summary">Select at least two sale months to compare equal-length early and late cohorts. No time explanation can be tested with one month.</p>';
 const x=c.first,y=c.last,range=t=>`${monthName(t.months[0],true)} ${t.months[0].slice(0,4)}–${monthName(t.months.at(-1),true)} ${t.months.at(-1).slice(0,4)}`;
 const valid=x.sold&&y.sold;
 const mix=[...new Set([...x.products,...y.products].map(r=>r.product_id))].map(id=>{const a=x.products.find(r=>r.product_id===id),b=y.products.find(r=>r.product_id===id);return {id,name:a?.product_name||b?.product_name,first:a?.sold||0,last:b?.sold||0};});
 return `<section class="card diagnostic-section explanation"><h2>Does a change in Fit share explain the return-rate change?</h2><p><strong>Hypothesis:</strong> A shift toward Fit-related returns may explain the later cohort’s change in overall return rate. Check Fit returns per sold unit against other returns per sold unit; a changing reason share alone is insufficient evidence.</p><p class="chart-sub">Equal-length original-sale cohorts · same category/product/size filters · complete 30-day windows. ${c.omitted.length?`Middle month ${monthName(c.omitted[0])} omitted from this comparison only; charts and headline KPIs retain it.`:'Both halves cover the entire selected period.'}</p>
 <div class="table-scroll" tabindex="0" role="region" aria-label="Early and late cohort comparison"><table><caption>Fit share uses returned units; reason-specific incidence uses sold units.</caption><thead><tr><th scope="col">MEASURE</th><th scope="col">EARLY: ${range(x)}</th><th scope="col">LATE: ${range(y)}</th><th scope="col">LATE − EARLY</th></tr></thead><tbody>
 ${[['Sold units',num(x.sold),num(y.sold),'—'],['Returned units',num(x.returned),num(y.returned),'—'],['Overall return rate',`${pct(x.rate)} (${x.returned}/${x.sold})`,`${pct(y.rate)} (${y.returned}/${y.sold})`,valid?signed(y.rate-x.rate):'N/A'],['Fit share of returns',`${pct(x.fitShare)} (${x.fit}/${x.returned})`,`${pct(y.fitShare)} (${y.fit}/${y.returned})`,x.fitShare!==null&&y.fitShare!==null?signed(y.fitShare-x.fitShare):'N/A'],['Fit returns / sold',`${pct(x.fitPerSold)} (${x.fit}/${x.sold})`,`${pct(y.fitPerSold)} (${y.fit}/${y.sold})`,valid?signed(y.fitPerSold-x.fitPerSold):'N/A'],['Other + unreported returns / sold',`${pct(x.otherPerSold)} (${x.returned-x.fit}/${x.sold})`,`${pct(y.otherPerSold)} (${y.returned-y.fit}/${y.sold})`,valid?signed(y.otherPerSold-x.otherPerSold):'N/A']].map(r=>`<tr>${r.map((v,i)=>i?`<td>${v}</td>`:`<th scope="row">${v}</th>`).join('')}</tr>`).join('')}
 </tbody></table></div>
 <p class="observed"><strong>Observed:</strong> ${valid&&x.fitShare!==null&&y.fitShare!==null?`Fit share changes by ${signed(y.fitShare-x.fitShare)}, while the overall return rate changes by ${signed(y.rate-x.rate)}. Fit returns per sold unit change by ${signed(y.fitPerSold-x.fitPerSold)}; other and unreported returns per sold unit change by ${signed(y.otherPerSold-x.otherPerSold)}. Countercheck: other and unreported reasons also change, so a Fit-only explanation is incomplete. A change in composition alone does not establish a change in overall return risk.`:'At least one cohort lacks sales or returns. The hypothesis comparison is unavailable; no missing rate is replaced by zero.'}</p>
 <details class="monthly-data"><summary>Check visible confounding: product sales mix</summary><p class="chart-summary">Different product weights can change pooled rates. These shares use sold units, not returns. Filter to one product/size for a narrower comparison; this still does not control buyer differences.</p><div class="table-scroll"><table><thead><tr><th>PRODUCT</th><th>EARLY SOLD / TOTAL</th><th>LATE SOLD / TOTAL</th></tr></thead><tbody>${mix.map(r=>`<tr><td>${esc(r.name)}</td><td>${r.first}/${x.sold} · ${pct(x.sold?100*r.first/x.sold:null)}</td><td>${r.last}/${y.sold} · ${pct(y.sold?100*r.last/y.sold:null)}</td></tr>`).join('')}</tbody></table></div></details>
 <p><strong>Limitation:</strong> Reported reasons are not verified fit measurements; unreported reasons and changing product/size mix can affect comparisons. The dataset is synthetic. <strong>Next evidence:</strong> inspect the underlying returns, size measurements and buyer feedback, then evaluate any size-guide change with a controlled comparison.</p></section>`;
}
function reasonMixChart(d){
 const W=760,H=285,L=38,T=30,B=58,plot=H-T-B,bw=Math.min(42,(W-L-10)/Math.max(1,d.monthly.length)*.65),step=(W-L-10)/Math.max(1,d.monthly.length);
 return `<svg class="reason-mix" viewBox="0 0 ${W} ${H}" role="group" aria-label="Reported reason composition by original sale month. Each segment is a selectable evidence filter; exact values are in the table below."><title>Monthly reason mix; percentage of returned units, not return rate</title>${[0,50,100].map(n=>`<line x1="${L}" x2="${W-5}" y1="${T+plot*(1-n/100)}" y2="${T+plot*(1-n/100)}" stroke="#e4dfe6"/><text x="${L-6}" y="${T+plot*(1-n/100)+4}" text-anchor="end" font-size="11" fill="#655b6e">${n}%</text>`).join('')}${d.monthly.map((m,i)=>{let accumulated=0;const x=L+step*(i+.5)-bw/2;return `<text x="${x+bw/2}" y="17" text-anchor="middle" font-size="11" fill="#655b6e">n=${m.returned}</text>${m.returned?m.groups.filter(g=>g.returned).map(g=>{const h=g.returned/m.returned*plot,y=T+plot-accumulated-h;accumulated+=h;return `<g class="mix-segment" tabindex="0" role="button" data-evidence-month="${m.month}" data-evidence-group="${g.name}" aria-label="${monthName(m.month)} ${g.name}: ${g.returned} of ${m.returned} returned units, ${pct(100*g.returned/m.returned)}. Select evidence"><title>${monthName(m.month)} · ${g.name}: ${g.returned}/${m.returned} · ${pct(100*g.returned/m.returned)}</title><rect x="${x}" y="${y}" width="${bw}" height="${h}" fill="${reasonColors[g.name]}"/></g>`;}).join(''):`<text x="${x+bw/2}" y="${T+plot/2}" text-anchor="middle" font-size="10" fill="#655b6e">No returns</text>`}<text x="${x+bw/2}" y="${H-32}" text-anchor="middle" font-size="11" fill="#655b6e">${monthName(m.month,true)}</text><text x="${x+bw/2}" y="${H-14}" text-anchor="middle" font-size="10" fill="#655b6e">${m.month.slice(0,4)}</text>`;}).join('')}</svg>`;
}
function reasons(a){
 const d=reasonDiagnostics(data,filters),t=d.totals,max=Math.max(1,...d.reasons.map(r=>r.returned));
 const evidence=data.reasons.filter(r=>matchesReasonEvidence(r));const count=evidence.reduce((n,r)=>n+Number(r.returned),0),selected=Boolean(reasonEvidence.code||reasonEvidence.group||reasonEvidence.month);
 return `<div class="breadcrumb"><button data-return-overview>← Back to overview</button> / Return reasons & cohort mix</div><p class="diagnostic-note">What was reported, and how does its composition vary over sale cohorts? Shared filters apply to every cohort calculation. Local evidence selections below never change headline KPIs.</p>${kpis(t)}
 <div class="local-context" role="status"><strong>Local evidence filter:</strong> ${selected?`${reasonEvidence.month?monthName(reasonEvidence.month):'All selected months'} · ${esc(reasonEvidence.code?d.reasons.find(r=>r.code===reasonEvidence.code)?.name||reasonEvidence.code:reasonEvidence.group||'All reasons')} · ${num(count)} returned units <button class="text-button" data-clear-evidence>Clear local filter</button>`:'None selected.'} <span>Headline cohort stays ${num(t.returned)} returned / ${num(t.sold)} sold.</span></div>
 ${!t.returned?'<section class="card empty"><h2>No returns in this sales cohort</h2><p>Reason shares and composition are N/A. Sold-unit totals and the headline return-rate rules remain unchanged.</p></section>':`
 <section class="card diagnostic-section"><h2>What reasons were reported?</h2><p class="chart-sub">Returned units ↓ · shares of all ${num(t.returned)} returned units, including Not reported</p><div class="product-ranking">${d.reasons.map(r=>`<button class="rank-row" data-evidence-reason="${esc(r.code)}" aria-label="Select reported reason ${esc(r.name)}: ${r.returned} of ${t.returned} returns"><span class="rank-name">${esc(r.name)}<small>${esc(r.group)}</small></span><span class="rank-track"><span style="width:${r.returned/max*100}%;background:${reasonColors[r.group]}"></span></span><span class="rank-values"><strong>${num(r.returned)} returned</strong><small>${pct(100*r.returned/t.returned)} of all returns</small></span></button>`).join('')}</div></section>
 <section class="card diagnostic-section"><h2>Does the mix of reasons change over time?</h2><p class="chart-sub">100% of each original sale month's returned units · n = returned-unit base · no return-date grouping</p><div class="reason-legend">${REASON_GROUPS.map(g=>`<span><i style="background:${reasonColors[g]}"></i>${g}</span>`).join('')}</div><div class="mix-scroll" tabindex="0" role="region" aria-label="Monthly reason composition chart; scroll horizontally if needed">${reasonMixChart(d)}</div><p class="chart-summary">These columns show composition, not the probability of a return. Equal heights can represent different counts. Select a colored segment for its evidence context.</p><details class="monthly-data"><summary>Read exact monthly counts and percentages</summary><div class="table-scroll"><table><caption>Percentages use all returned units in that sale month. No returns = N/A.</caption><thead><tr><th>SALE MONTH</th><th>ALL RETURNS</th>${REASON_GROUPS.map(g=>`<th>${g.toUpperCase()}</th>`).join('')}</tr></thead><tbody>${d.monthly.map(m=>`<tr><th scope="row">${monthName(m.month)}</th><td>${m.returned}</td>${m.groups.map(g=>`<td>${g.returned} · ${pct(m.returned?100*g.returned/m.returned:null)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></section>`}
 ${cohortExplanation(d)}
 <section class="card diagnostic-section evidence-selection" id="reason-evidence" tabindex="-1" aria-label="Local reason evidence selection"><h2>${selected?'Local evidence selection':'Select a reason or a month/group segment'}</h2><p>${selected?`${reasonEvidence.month?monthName(reasonEvidence.month):'All selected sale months'} · ${esc(reasonEvidence.code?d.reasons.find(r=>r.code===reasonEvidence.code)?.name||reasonEvidence.code:reasonEvidence.group||'All reported reasons')} · ${num(count)} returned units in matching aggregates.`:'No local evidence filter. Headline KPIs always describe the full shared cohort.'}</p><p>Shared cohort: ${num(t.returned)} returned / ${num(t.sold)} sold. Local evidence selection does not alter either denominator. Use “View matching return records” to see each return_id with its original sale_line_id.</p>${selected?'<button class="button secondary" data-clear-evidence>Clear evidence selection</button>':''} ${selected?'<button class="button" data-explore="reasons">View matching return records →</button>':''} <button class="button secondary" data-view="products">Compare products & sizes →</button></section>`;
}
function matchesReasonEvidence(r){return (r.month>=filters.start&&r.month<=filters.end)&&(!filters.category||r.category===filters.category)&&(!filters.product||r.product_id===filters.product)&&(!filters.size||r.size===filters.size)&&(!reasonEvidence.code||r.reason_code===reasonEvidence.code)&&(!reasonEvidence.group||r.reason_group===reasonEvidence.group)&&(!reasonEvidence.month||r.month===reasonEvidence.month);}
function render({push=false}={}){if(!data)return;const a=analyze(data,filters);$('content').innerHTML=journeyScope()+(view==='overview'?overview(a):view==='products'?products(a):view==='price'?priceView(a):view==='records'?recordsView(a):reasons(a));const names={overview:['LEVEL 1 · EXECUTIVE OVERVIEW','Returns overview','Understand the trend. Choose where to investigate.'],products:['LEVEL 2 · PRODUCT DIAGNOSIS','Products & sizes','Compare rates with the volumes behind them.'],reasons:['LEVEL 2 · REASON & COHORT DIAGNOSIS','Return reasons & cohort mix','Separate the observed pattern from a possible explanation.'],records:['LEVEL 3 · RECORD DETAIL','Supporting records','Check the records behind the number you selected.'],price:['LEVEL 2 · PRICE & DISCOUNT DIAGNOSIS','Price & discount','Check whether discounting, not the product, explains the returns.']};$('level-label').textContent=names[view][0];$('page-title').innerHTML=names[view][1]+'<span>.</span>';$('page-subtitle').textContent=names[view][2];document.querySelectorAll('nav [data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});$('context').textContent=`Sales: ${monthName(filters.start)} – ${monthName(filters.end)} · ${filters.category||'All categories'} · ${$('product').selectedOptions[0]?.textContent||'All products'} · ${filters.size?`Size ${filters.size}`:'All sizes'} · ${num(a.totals.sales_lines)} sales lines · ${num(a.totals.sold)} sold units`;$('source-status').textContent=source==='supabase'?'● Connected to Supabase · foundation v1.1':'● LOCAL PREVIEW · validated synthetic snapshot';$('freshness').textContent=`Foundation validated ${data.validated_on} · Historical observation cutoff ${data.business_as_of} · ${source==='supabase'?'Last successful data read':'Local preview loaded'} ${new Date(retrievedAt).toLocaleString('en-GB',{timeZoneName:'short'})}. No scheduled refresh.${data.practice_edits?.edit_count?` Includes ${data.practice_edits.edit_count} logged synthetic practice edit(s): ${data.practice_edits.eligible_units_delta>0?'+':''}${data.practice_edits.eligible_units_delta} sold units vs foundation v1.1 (last ${data.practice_edits.last_edited_at}).`:''}`;saveUrl(push);if(view==='overview')loadSuggestion();}
async function load({focusAfter=false}={}){const hadData=Boolean(data);setBusy(true);notice('');let phase='request';try{
  const snapshot=new URLSearchParams(location.search).get('preview')==='snapshot';
  const cfg=window.FASHION_CONFIG||{};let response;
  if(snapshot){response=await fetch('./data/validated-snapshot.json',{cache:'no-store'});}else{if(!cfg.supabaseUrl||!cfg.publishableKey)throw Error('Supabase connection is not configured. Add the project URL and public publishable key to config.js.');response=await fetch(`${cfg.supabaseUrl.replace(/\/$/,'')}/rest/v1/rpc/fashion_dashboard_v1`,{method:'POST',headers:{apikey:cfg.publishableKey,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(20000)});}
  if(!response.ok){let message='';try{const e=await response.json();message=e.message||e.msg||'';}catch{}throw Error(`Data request failed (${response.status}). ${message.includes('fashion_dashboard_v1')?'Run 05-dashboard-read-api.sql in your fashion-returns Supabase SQL Editor.':message||'Check the Supabase connection and try again.'}`);}
  phase='validation';const candidate=validate(await response.json());data=candidate;source=snapshot?'snapshot':'supabase';retrievedAt=new Date().toISOString();restoreUrl();setupOptions();render();if(snapshot)notice('Local preview using the validated synthetic snapshot. This is not a live Supabase connection. Remove ?preview=snapshot to use Supabase.');
}catch(error){
  const timeout=error.name==='TimeoutError';
  const reason=phase==='validation'?'The new response did not pass data validation.':timeout?'The data service took too long to respond.':'The data service could not be reached.';
  if(data){
    notice(`Refresh failed. ${reason} Showing the last successfully read, validated data. Its read time has not changed. Try Refresh data again.`);
    $('source-status').textContent='Refresh failed · last validated results retained';
  }else{
    $('content').innerHTML=`<section class="error" role="alert"><h2>Data could not be loaded</h2><p>${reason} Check your connection and try again.</p><p>No metrics are shown until a complete response has been validated.</p><button class="button" data-retry>Try again</button></section>`;
    $('source-status').textContent='Data unavailable · retry needed';
    $('freshness').textContent='No successful data read yet.';
  }
}finally{setBusy(false);if(focusAfter){if(data&&!hadData)focusHeading();else $('reload').focus();}}}
function reset(){overviewEntry=null;clearEvidence();comparisonMode='prior-month';Object.assign(filters,{start:MONTHS[0],end:MONTHS.at(-1),category:'',product:'',size:''});for(const key of ['start','end','category','size'])$(key).value=filters[key];updateProducts();render();}
document.addEventListener('change',e=>{if(e.target.id!=='comparison-mode'||!data)return;comparisonMode=e.target.value==='size-peers'?'size-peers':'prior-month';render();$('comparison-mode')?.focus();});
$('filters').addEventListener('submit',e=>e.preventDefault());$('filters').addEventListener('change',e=>{if(!data)return;const key=e.target.id;if(!Object.hasOwn(filters,key))return;clearEvidence();filters[key]=e.target.value;if(filters.start>filters.end){if(key==='start')filters.end=filters.start;else filters.start=filters.end;$('start').value=filters.start;$('end').value=filters.end;}if(key==='category')updateProducts();render();});$('reset').onclick=()=>data&&reset();$('reload').onclick=()=>load({focusAfter:true});
document.addEventListener('click',e=>{const b=e.target.closest('[data-help],[data-view],[data-category],[data-month],[data-reset],[data-retry],[data-compare-size],[data-clear-item],[data-product-select],[data-return-overview],[data-download-selection],[data-evidence-reason],[data-evidence-group],[data-clear-evidence]');if(!b)return;
 if(b.hasAttribute('data-evidence-reason')||b.hasAttribute('data-evidence-group')||b.hasAttribute('data-clear-evidence')){reasonEvidence=b.hasAttribute('data-clear-evidence')?{code:'',group:'',month:''}:b.hasAttribute('data-evidence-reason')?{code:b.dataset.evidenceReason,group:'',month:''}:{code:'',group:b.dataset.evidenceGroup,month:b.dataset.evidenceMonth};render();$('reason-evidence').focus();return;}
 if(b.hasAttribute('data-return-overview')||b.dataset.view==='overview'){if(!data)return;e.preventDefault();returnOverview();return;}
 if(b.hasAttribute('data-product-select')){clearEvidence();filters.product=b.dataset.productSelect;if(b.dataset.sizeSelect)filters.size=b.dataset.sizeSelect;setupOptions();render();focusHeading();return;}
 if(b.hasAttribute('data-download-selection')){const packet={contract:data.contract,source_type:'synthetic',selection:{...filters},grain:'Eligible original sale line including non-returned lines',next_record_key:'sale_line_id',record_access:'Not implemented in this exercise',totals:analyze(data,filters).totals};const url=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='fashion-evidence-selection.json';link.click();URL.revokeObjectURL(url);return;}
 if((b.dataset.view||b.dataset.category||b.dataset.month)&&!data)return;
 const previousView=view;
 if(b.dataset.view||b.dataset.category||b.dataset.month){e.preventDefault();rememberOverview();}
 if(b.hasAttribute('data-compare-size')){if(!data||!filters.product||!filters.size)return;comparisonMode='size-peers';render();$('comparison-mode')?.focus();return;}if(b.hasAttribute('data-clear-item')){if(!data)return;clearEvidence();filters.product='';filters.size='';comparisonMode='prior-month';$('product').value='';$('size').value='';render();focusHeading();return;}if(b.hasAttribute('data-retry'))return load({focusAfter:true});if(b.dataset.help){const [title,text]=definitions[b.dataset.help];$('metric-title').textContent=title;$('metric-definition').textContent=text;$('metric-dialog').showModal();return;}if(!data)return;if(b.hasAttribute('data-reset')){reset();focusHeading();return;}if(b.dataset.category){clearEvidence();filters.category=b.dataset.category;$('category').value=filters.category;updateProducts();view='products';}else if(b.dataset.month){clearEvidence();filters.start=b.dataset.month;filters.end=b.dataset.month;$('start').value=filters.start;$('end').value=filters.end;view='products';}else if(b.dataset.view)view=b.dataset.view;render({push:view!==previousView});focusHeading();});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.point,.mix-segment')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
document.addEventListener('focusin',e=>{const p=e.target.closest('[data-month]');if(p&&data){const m=analyze(data,filters).monthly.find(r=>r.month===p.dataset.month);if(m&&$('point-detail'))$('point-detail').textContent=`${monthName(m.month)}: ${pct(m.rate)} · ${num(m.returned)} returned / ${num(m.sold)} sold. Press Enter to explore.`;}});
window.addEventListener('hashchange',()=>{if(location.hash==='#main')return;if(data){restoreUrl();setupOptions();render();focusHeading();}});
load();

// Week3 Email checkpoint1: scope-aware entry and read-only connection inspection.
let findingSnapshot=null;
const emailEndpoint='/api/fashion-email';
function showFinding(key){
 const t=analyze(data,filters).totals;const values={rate:pct(t.rate),returned:num(t.returned),refunds:usd(t.refunds),fit:pct(t.fitShare)};
 findingSnapshot={key,metric:definitions[key][0],value:values[key],filters:{...filters},context:$('context').textContent,totals:t};
 $('finding-title').textContent=findingSnapshot.metric; $('finding-scope').textContent=`${findingSnapshot.value} · ${findingSnapshot.context}`;$('finding-menu').showModal();
}
function showConnectionStatus(result){
 $('email-status').textContent=result.message;$('email-checked').textContent=result.checkedAt?`Read-only check: ${result.checkedAt}`:'Provider authentication has not been verified.';
 $('lab-phrase-wrap').hidden=!result.configured&&result.state!=='connection_verified';
 if(result.state==='connection_verified'){$('lab-phrase-wrap').hidden=false;$('email-recipient').textContent=`Recipient (fixed on the server): ${result.permittedRecipient} · Sender: ${result.sender}`;emailState.recipient=result.permittedRecipient;emailState.verified=true;$('email-form').hidden=false;}
}
async function readEmailSettings(){
 $('email-status').textContent='Reading server configuration…';$('email-recipient').textContent='The permitted test recipient is configured privately as LAB_EMAIL_TO.';
 try{const response=await fetch(emailEndpoint,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error();const result=await response.json();showConnectionStatus(result);}
 catch{$('email-status').textContent='The connection endpoint is unavailable. Check the deployed Vercel project. No email has been sent.';}
}
async function inspectEmail(){
 $('email-check').disabled=true;
 try{const response=await fetch(emailEndpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${$('lab-phrase').value}`},body:JSON.stringify({operation:'inspect'}),signal:AbortSignal.timeout(15000)});const result=await response.json();showConnectionStatus(result);}
 catch{$('email-status').textContent='The read-only connection check could not be completed. No email has been sent.';}
 finally{$('email-check').disabled=false;}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-finding]');if(b&&data&&view==='overview')showFinding(b.dataset.finding);});
$('share-finding').onclick=()=>{$('finding-menu').close();$('email-context').textContent=`${findingSnapshot.metric}: ${findingSnapshot.value}. ${findingSnapshot.context}. Synthetic data · foundation v1.1.`;resetEmail();emailDraft();$('email-connection').showModal();readEmailSettings();};
$('email-check').onclick=inspectEmail;$('email-refresh-status').onclick=readEmailSettings;
$('email-connection').addEventListener('close',()=>{$('lab-phrase').value='';});

// Week3 Email checkpoints 2–4: editable email, review/cancel, one confirmed send, provider readback.
let emailState={verified:false,recipient:null,review:null,result:null,requestId:null};
function emailMsg(m){$('email-status').textContent=m;}
async function emailPost(body){const r=await fetch(emailEndpoint,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json',Authorization:`Bearer ${$('lab-phrase').value}`},body:JSON.stringify(body)});return {ok:r.ok,status:r.status,body:await r.json().catch(()=>({}))};}
function resetEmail(){emailState={verified:false,recipient:null,review:null,result:null,requestId:null};$('email-form').hidden=true;$('email-review').innerHTML='';$('email-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=false);}
function emailRecordId(){const f=findingSnapshot.filters,c=v=>(v||'all').replace(/[^A-Za-z0-9_.-]/g,'-');return `fashion-returns:${findingSnapshot.key}:${f.start}_${f.end}:${c(f.category)}:${c(f.product)}:${c(f.size)}`;}
function emailDraft(){
 const f=findingSnapshot.filters,t=findingSnapshot.totals,period=`${monthName(f.start)}–${monthName(f.end)}`;
 const scope=[f.category||'All categories',f.product?(data.cohorts.find(r=>r.product_id===f.product)?.product_name||f.product):'all products',f.size?`size ${f.size}`:'all sizes'].join(' · ');
 const link=`${location.origin}/#${new URLSearchParams({view:'overview',start:f.start,end:f.end,...(f.category?{category:f.category}:{}),...(f.product?{product:f.product}:{}),...(f.size?{size:f.size}:{})})}`;
 const pe=data.practice_edits||{edit_count:0};
 $('email-subject').value=`Fashion Returns finding: ${findingSnapshot.metric} ${findingSnapshot.value} (${period}, ${scope})`;
 $('email-body').value=`Hello,

Sharing one finding from the Fashion Returns dashboard (synthetic training data, ${data.contract}).

Finding: ${findingSnapshot.metric} = ${findingSnapshot.value}
Scope: original sales ${period} · ${scope} · eligible deliveries with a complete 30-day return window
Figures: ${num(t.returned)} returned of ${num(t.sold)} sold units (${pct(t.rate)}) · refunds ${usd(t.refunds)} · fit-related share ${pct(t.fitShare)}
Data note: includes ${num(pe.edit_count)} logged synthetic practice edit(s) on sold units.

Open the same view: ${link}

Reported return reasons are customer-selected clues, not proven causes. No action is requested by this email; it is for information.`;
}
function reviewEmail(e){
 e.preventDefault();
 if(emailState.result){emailMsg('An email was already sent from this dialog. Check it instead of sending again.');return;}
 if(!emailState.verified){emailMsg('Check the connection first so you can see the fixed recipient.');return;}
 const title=$('email-subject').value.trim(),body=$('email-body').value.trim();
 if(!title||/[\r\n]/.test(title)||!body){emailMsg('Write a one-line subject and a message.');return;}
 emailState.requestId=emailState.requestId||`fr-email-${crypto.randomUUID()}`;emailState.review={title,body,recordId:emailRecordId()};
 $('email-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=true);
 $('email-review').innerHTML=`<section class="record-review" id="email-review-box" tabindex="-1" aria-label="Review before sending"><h3>Review before sending</h3><dl class="record-fields"><div><dt>From</dt><dd>onboarding@resend.dev</dd></div><div><dt>To (only recipient)</dt><dd><strong>${esc(emailState.recipient)}</strong></dd></div><div><dt>Source record</dt><dd><code>${esc(emailState.review.recordId)}</code></dd></div><div><dt>Request ID</dt><dd><code>${esc(emailState.requestId)}</code></dd></div></dl><p><strong>Subject:</strong> ${esc(title)}</p><pre class="trello-desc">${esc(body)}</pre><p>The server appends the source record and request ID. One email will be sent; the request ID is also the Resend idempotency key, so the same request cannot send twice.</p><div class="email-buttons"><button class="button secondary" id="email-cancel" type="button">Cancel · no email sent</button><button class="button" id="email-confirm" type="button">Send one email to ${esc(emailState.recipient)}</button></div></section>`;
 emailMsg('Review the exact recipient and content. No email has been sent yet.');$('email-review-box').focus();
}
function cancelEmail(){emailState.review=null;$('email-review').innerHTML='';$('email-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=false);emailMsg('Cancelled. No email was sent.');}
const emailPayload=op=>({operation:op,request_id:emailState.requestId,record_id:emailState.review.recordId,title:emailState.review.title,body:emailState.review.body});
async function confirmEmail(){
 if(!emailState.review||emailState.result)return;$('email-confirm').disabled=true;$('email-cancel').disabled=true;emailMsg('Sending…');
 try{const r=await emailPost(emailPayload('send'));
  if(r.body.state!=='accepted'){emailMsg(r.body.message||`Send failed (${r.status}).`);if(r.body.state==='rejected'||r.body.state==='invalid')$('email-cancel').disabled=false;return;}
  emailState.result=r.body;
  $('email-review').innerHTML=`<section class="record-card" aria-label="Sent email"><h3>Email accepted by Resend</h3><dl class="record-fields"><div><dt>Email ID</dt><dd><code>${esc(r.body.emailId)}</code></dd></div><div><dt>To</dt><dd>${esc(r.body.recipient)}</dd></div><div><dt>Sent</dt><dd>${esc(r.body.sentAt)}</dd></div><div><dt>Request ID</dt><dd><code>${esc(r.body.requestId)}</code></dd></div><div><dt>Source record</dt><dd><code>${esc(r.body.recordId)}</code></dd></div></dl><p>${esc(r.body.message)}</p><div class="email-buttons"><button class="button secondary" id="email-verify" type="button">Check with Resend (readback)</button></div><div id="email-verify-result"></div></section>`;
  emailMsg('Resend accepted one email. Now run the readback and check your inbox.');
 }catch{emailMsg('The result is uncertain. Check Resend Logs and your inbox before trying again.');}
}
async function verifyEmail(){
 $('email-verify').disabled=true;$('email-verify-result').textContent='Reading the email back from Resend…';
 try{const r=await emailPost({...emailPayload('verify'),email_id:emailState.result.emailId});
  $('email-lookup-id').value=emailState.result.emailId;$('email-lookup-req').value=emailState.requestId;
  $('email-verify-result').innerHTML=r.body.state==='matched'?`<dl class="record-fields"><div><dt>Readback</dt><dd>Matched: sender, single recipient, subject, body</dd></div><div><dt>Provider status</dt><dd>${esc(r.body.deliveryState)}</dd></div><div><dt>Checked</dt><dd>${esc(r.body.checkedAt)}</dd></div></dl><p>${esc(r.body.message)}</p>`:`<p>${esc(r.body.message||'Readback failed.')}</p>`;
 }catch{$('email-verify-result').textContent='Readback could not be completed. Check Resend Logs.';}
 finally{$('email-verify').disabled=false;}
}
document.addEventListener('click',e=>{
 if(e.target.closest('#email-cancel')){cancelEmail();return;}
 if(e.target.closest('#email-confirm')){confirmEmail();return;}
 if(e.target.closest('#email-verify')){verifyEmail();return;}
});
document.addEventListener('submit',e=>{if(e.target.id==='email-form')reviewEmail(e);});
async function lookupEmail(){
 const out=$('email-lookup-result');$('email-lookup').disabled=true;out.textContent='Looking up in Resend (read-only)…';
 try{const r=await emailPost({operation:'lookup',email_id:$('email-lookup-id').value.trim(),request_id:$('email-lookup-req').value.trim()});
  const c=r.body.checks;out.innerHTML=`<p>${esc(r.body.message||'')}</p>`+(c?`<dl class="record-fields"><div><dt>Subject</dt><dd>${esc(r.body.subject)}</dd></div><div><dt>Created</dt><dd>${esc(r.body.createdAt)}</dd></div><div><dt>Provider status</dt><dd>${esc(r.body.lastEvent)}</dd></div>${Object.entries(c).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${v?'Yes':'No'}</dd></div>`).join('')}<div><dt>Checked</dt><dd>${esc(r.body.checkedAt)}</dd></div></dl>`:'');
 }catch{out.textContent='The lookup could not be completed.';}
 finally{$('email-lookup').disabled=false;}
}
$('email-lookup').onclick=lookupEmail;


// Week3 Exercise 2: protected record read and justified units_sold writeback (server path /api/fashion-record).
const recordEndpoint='/api/fashion-record';
let recordState={scope:null,lines:[],record:null,review:null};
const recordAuth=()=>({Authorization:`Bearer ${$('record-phrase').value}`});
function recordStatus(message){$('record-status').textContent=message;}
async function recordFetch(url,options={}){
 const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000),...options,headers:{...(options.headers||{}),...recordAuth()}});
 let body={};try{body=await response.json();}catch{}
 return {ok:response.ok,status:response.status,body};
}
function openRecords(){
 if(!data||!filters.product||!filters.size)return;
 const p=data.cohorts.find(r=>r.product_id===filters.product);
 recordState={scope:{...filters,productName:p?.product_name||filters.product},lines:[],record:null,review:null};
 $('record-scope').textContent=`${recordState.scope.productName} · Size ${filters.size} · ${monthName(filters.start)}–${monthName(filters.end)} · eligible original sale lines (synthetic).`;
 $('record-lines').innerHTML='';$('record-detail').innerHTML='';recordStatus('Checking server settings…');
 $('record-dialog').showModal();
 fetch(recordEndpoint,{cache:'no-store'}).then(r=>r.json()).then(s=>recordStatus(s.message)).catch(()=>recordStatus('The record endpoint is unavailable. Check the deployed Vercel project.'));
}
async function loadLines(){
 const s=recordState.scope;if(!s)return;$('record-load-lines').disabled=true;recordStatus('Reading sale lines…');
 try{const q=new URLSearchParams({product:s.product,size:s.size,start:s.start,end:s.end});const r=await recordFetch(`${recordEndpoint}?${q}`);
  if(!r.ok){recordStatus(r.body.message||`Read failed (${r.status}).`);return;}
  recordState.lines=r.body.lines;const sold=r.body.lines.reduce((n,l)=>n+l.units_sold,0),ret=r.body.lines.reduce((n,l)=>n+Number(l.returned_units),0);
  recordStatus(`Read ${r.body.lines.length} sale lines from Supabase: ${num(sold)} sold units, ${num(ret)} returned units. Lines with 2+ units are listed first.`);
  const sorted=[...r.body.lines].sort((a,b)=>b.units_sold-a.units_sold||a.sale_date.localeCompare(b.sale_date));
  $('record-lines').innerHTML=`<div class="table-scroll" tabindex="0" role="region" aria-label="Sale lines"><table class="record-table"><caption>sale_line_id is the stable record identity.</caption><thead><tr><th scope="col">sale_line_id</th><th scope="col">Sale date</th><th scope="col">units_sold</th><th scope="col">Returned</th><th scope="col"><span class="sr-only">Action</span></th></tr></thead><tbody>${sorted.map(l=>`<tr><th scope="row">${esc(l.sale_line_id)}</th><td>${esc(l.sale_date)}</td><td>${num(l.units_sold)}</td><td>${num(l.returned_units)}</td><td><button class="text-button" data-record-id="${esc(l.sale_line_id)}">Open ${esc(l.sale_line_id)}</button></td></tr>`).join('')}</tbody></table></div>`;
 }catch{recordStatus('Sale lines could not be read. Nothing was changed.');}
 finally{$('record-load-lines').disabled=false;}
}
function recordView(rec){
 const last=rec.last_edit?`<p><strong>Last saved change:</strong> ${esc(rec.last_edit.old_value)} → ${esc(rec.last_edit.new_value)} at ${esc(rec.last_edit.edited_at)} · “${esc(rec.last_edit.reason)}” (${esc(rec.last_edit.label)})</p>`:'<p>No saved changes for this record.</p>';
 return `<section class="record-card" aria-label="Current record"><h3>${esc(rec.sale_line_id)} · ${esc(rec.product_name)} · Size ${esc(rec.size)}</h3><dl class="record-fields"><div><dt>units_sold (current)</dt><dd class="record-value">${num(rec.units_sold)}</dd></div><div><dt>Linked returns</dt><dd>${num(rec.linked_returns)}</dd></div><div><dt>Net unit price</dt><dd>${usd(rec.net_unit_price_usd)}</dd></div><div><dt>Sales amount</dt><dd>${usd(rec.sales_amount_usd)}</dd></div><div><dt>Order / line</dt><dd>${esc(rec.order_id)} · ${esc(rec.order_line_number)}</dd></div><div><dt>Sale / delivered</dt><dd>${esc(rec.sale_date)} · ${esc(rec.delivered_date)}</dd></div><div><dt>Revision</dt><dd>${num(rec.revision)}</dd></div><div><dt>Read from Supabase</dt><dd>${esc(rec.read_at)}</dd></div></dl>${last}
 <form id="record-edit" class="record-edit"><h3>Propose a change</h3><label for="record-new">New units_sold (integer ${Math.max(1,rec.linked_returns)}–20, must differ)</label><input id="record-new" type="number" inputmode="numeric" min="${Math.max(1,rec.linked_returns)}" max="20" step="1" required><label for="record-reason">Reason (10–500 characters; label it as a synthetic practice adjustment)</label><textarea id="record-reason" rows="3" minlength="10" maxlength="500" required></textarea><button class="button" type="submit">Review change →</button></form></section>`;
}
async function openRecord(id){
 recordStatus(`Reading ${id}…`);
 try{const r=await recordFetch(`${recordEndpoint}?id=${encodeURIComponent(id)}`);
  if(!r.ok){recordStatus(r.body.message||`Read failed (${r.status}).`);return;}
  recordState.record=r.body.record;recordState.review=null;
  recordStatus(`Read ${id} from Supabase at ${r.body.record.read_at}. Current units_sold = ${r.body.record.units_sold}.`);
  $('record-detail').innerHTML=recordView(r.body.record);$('record-detail').querySelector('h3')?.scrollIntoView({block:'nearest'});
 }catch{recordStatus('The record could not be read. Nothing was changed.');}
}
function predict(rec,newUnits){
 const delta=newUnits-rec.units_sold;
 const all={start:MONTHS[0],end:MONTHS.at(-1),category:'',product:'',size:''};
 const cell={...all,product:rec.product_id,size:rec.size};
 const row=(label,t)=>{const after=t.sold+delta;return `<tr><th scope="row">${label}</th><td>${num(t.sold)} → <strong>${num(after)}</strong></td><td>${pct(t.rate)} → <strong>${pct(after?t.returned/after*100:null)}</strong></td><td>${num(t.returned)} (unchanged)</td></tr>`;};
 return `<div class="table-scroll" tabindex="0" role="region" aria-label="Predicted effect"><table class="record-table"><caption>Predicted effect, full period Oct 2025–Sep 2026 (only eligible lines count).</caption><thead><tr><th scope="col">Scope</th><th scope="col">Sold units</th><th scope="col">Unit return rate</th><th scope="col">Returned units</th></tr></thead><tbody>${row('Overview · all products',analyze(data,all).totals)}${row(`${esc(rec.product_name)} · ${esc(rec.size)} (heatmap cell)`,analyze(data,cell).totals)}</tbody></table></div><p><strong>Should change:</strong> sold units and unit return rate in these scopes, the ${esc(rec.sale_date.slice(0,7))} monthly point, and this line's sales amount (${usd(rec.sales_amount_usd)} → ${usd(newUnits*rec.net_unit_price_usd)}). <strong>Should stay unchanged:</strong> returned units, refunded amount, fit-related share, reason mix, number of sales lines and all other products/sizes.</p>`;
}
function reviewChange(e){
 e.preventDefault();const rec=recordState.record;if(!rec)return;
 const newUnits=Number($('record-new').value),reason=$('record-reason').value.trim(),min=Math.max(1,rec.linked_returns);
 if(!Number.isInteger(newUnits)||newUnits<min||newUnits>20||newUnits===rec.units_sold){recordStatus(`Enter a whole number from ${min} to 20 that differs from ${rec.units_sold}.`);$('record-new').focus();return;}
 if(reason.length<10){recordStatus('Write a reason of at least 10 characters.');$('record-reason').focus();return;}
 recordState.review={newUnits,reason};
 $('record-detail').insertAdjacentHTML('beforeend',`<section class="record-review" id="record-review" tabindex="-1" aria-label="Review before saving"><h3>Review before saving</h3><dl class="record-fields"><div><dt>Record</dt><dd>public.sales · ${esc(rec.sale_line_id)}</dd></div><div><dt>Field</dt><dd>units_sold (and derived sales_amount_usd)</dd></div><div><dt>Old → new</dt><dd><strong>${num(rec.units_sold)} → ${num(newUnits)}</strong></dd></div><div><dt>Expected revision</dt><dd>${num(rec.revision)}</dd></div></dl><p><strong>Reason:</strong> ${esc(reason)}</p>${predict(rec,newUnits)}<p>Saving only succeeds if Supabase still has units_sold = ${num(rec.units_sold)} and revision ${num(rec.revision)}; otherwise you'll see a conflict and the latest value.</p><div class="email-buttons"><button class="button secondary" id="record-cancel" type="button">Cancel · nothing saved</button><button class="button" id="record-confirm" type="button">Confirm and save to Supabase</button></div></section>`);
 $('record-edit').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=true);
 recordStatus('Review the exact change. Nothing has been saved yet.');$('record-review').focus();
}
async function confirmChange(){
 const rec=recordState.record,rv=recordState.review;if(!rec||!rv)return;$('record-confirm').disabled=true;$('record-cancel').disabled=true;recordStatus('Saving…');
 try{const r=await recordFetch(recordEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'update_units_sold',sale_line_id:rec.sale_line_id,expected_units:rec.units_sold,expected_revision:rec.revision,new_units:rv.newUnits,reason:rv.reason})});
  if(r.status===409){recordState.record=r.body.current;recordState.review=null;$('record-detail').innerHTML=recordView(r.body.current);recordStatus(`Conflict: ${rec.sale_line_id} changed since you read it (now units_sold = ${r.body.current.units_sold}, revision ${r.body.current.revision}). Nothing was overwritten. Reconsider before proposing again.`);return;}
  if(!r.ok){recordStatus(r.body.message||`Save failed (${r.status}). Nothing was saved.`);$('record-confirm').disabled=false;$('record-cancel').disabled=false;return;}
  recordState.record=r.body.record;recordState.review=null;$('record-detail').innerHTML=recordView(r.body.record);
  recordStatus(`Saved: ${rec.sale_line_id} units_sold ${rec.units_sold} → ${r.body.record.units_sold} (revision ${r.body.record.revision}, ${r.body.record.last_edit?.edited_at}). Refreshing dashboard data from Supabase…`);
  await load();recordStatus(`Saved and dashboard re-read from Supabase. ${rec.sale_line_id}: units_sold ${rec.units_sold} → ${r.body.record.units_sold}, revision ${r.body.record.revision}. Close this dialog to check the changed figures.`);
 }catch{recordStatus('The save request could not be completed. Read the record again before retrying.');}
}
function cancelChange(){recordState.review=null;$('record-review')?.remove();$('record-edit')?.querySelectorAll('input,textarea,button').forEach(x=>x.disabled=false);recordStatus('Cancelled. Nothing was saved.');$('record-new')?.focus();}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-open-records]')){openRecords();return;}
 const rid=e.target.closest('[data-record-id]');if(rid){openRecord(rid.dataset.recordId);return;}
 if(e.target.closest('#record-cancel')){cancelChange();return;}
 if(e.target.closest('#record-confirm')){confirmChange();return;}
});
document.addEventListener('submit',e=>{if(e.target.id==='record-edit')reviewChange(e);});
$('record-load-lines').onclick=loadLines;
$('record-dialog').addEventListener('close',()=>{$('record-phrase').value='';recordState.review=null;});

// Week3 Exercise 3: finding → reviewed Trello card (server path /api/fashion-trello).
const trelloEndpoint='/api/fashion-trello';
let trelloState={context:null,destination:null,review:null,card:null,requestId:null};
const trelloAuth=()=>({Authorization:`Bearer ${$('trello-phrase').value}`});
function trelloStatus(m){$('trello-status').textContent=m;}
async function trelloPost(body){const r=await fetch(trelloEndpoint,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json',...trelloAuth()},body:JSON.stringify(body)});let b={};try{b=await r.json();}catch{}return {ok:r.ok,status:r.status,body:b};}
function trelloDraft(){
 const all={start:filters.start,end:filters.end,category:'',product:'',size:''};
 const sel=analyze(data,filters).totals,prod=analyze(data,{...all,product:filters.product}).totals,overall=analyze(data,all).totals;
 const name=data.cohorts.find(r=>r.product_id===filters.product)?.product_name||filters.product;
 const period=`${monthName(filters.start)}–${monthName(filters.end)}`;
 const link=`${location.origin}/#${new URLSearchParams({view:'products',start:filters.start,end:filters.end,product:filters.product,size:filters.size})}`;
 trelloState.context={name,size:filters.size,period,sel,prod,overall,link};
 const title=`Investigate high returns: ${name} size ${filters.size} (${pct(sel.rate)} unit return rate)`;
 const inScope=r=>r.month>=filters.start&&r.month<=filters.end&&r.product_id===filters.product;
 const mix=rows=>{const by={};let n=0;for(const r of rows){by[r.reason_group]=(by[r.reason_group]||0)+Number(r.returned);n+=Number(r.returned);}return {by,n};};
 const selMix=mix(data.reasons.filter(r=>inScope(r)&&r.size===filters.size)),otherMix=mix(data.reasons.filter(r=>inScope(r)&&r.size!==filters.size));
 const share=(m,g)=>m.n?`${(100*(m.by[g]||0)/m.n).toFixed(1)}% (${m.by[g]||0}/${m.n})`:'N/A';
 const groups=[...new Set([...Object.keys(selMix.by),...Object.keys(otherMix.by)])].sort((a,b)=>(selMix.by[b]||0)-(selMix.by[a]||0));
 const desc=`**Evidence (Fashion Returns dashboard, synthetic data, ${data.contract||'foundation-v1.1'})**
- Scope: ${name} · size ${filters.size} · original sales ${period} · eligible deliveries with a complete 30-day return window
- Unit return rate: ${pct(sel.rate)} (${num(sel.returned)} returned / ${num(sel.sold)} sold units, ${num(sel.sales_lines)} sales lines)
- Same product, all sizes: ${pct(prod.rate)} (${num(prod.returned)} / ${num(prod.sold)}) · All products: ${pct(overall.rate)} (${num(overall.returned)} / ${num(overall.sold)})
- Reported reason groups, size ${filters.size} vs other sizes of this product:
${groups.map(g=>`  - ${g}: ${share(selMix,g)} vs ${share(otherMix,g)}`).join('\n')}
- Small group (${num(sel.sold)} sold units): one or two returns move the rate by several points. Reported reasons are customer-selected clues, not verified causes.
- Dashboard view: ${link}

**Requested next step (bounded)**
For ${name} size ${filters.size} only, in ${period}: review the ${num(sel.returned)} returned units' reason details and any return comments, the ${filters.size} size-chart measurements versus the other sizes, the product page description and photos, and any supplier or warehouse damage notes. Decide whether a specific issue explains the gap versus the other sizes, or whether it is within normal variation for a group this small.

**Suggested owner (role):** Trousers category / merchandising lead, with QA for the quality-related returns.

**Useful response (reply on this card within 10 working days)**
1. What you checked. 2. Finding: a specific issue with supporting evidence, or "no clear cause / small-sample variation". 3. Recommended action (e.g. size-chart fix, product-page note, supplier or packaging check, keep monitoring, or no action) with an owner and target date.`;
 $('trello-card-title').value=title;$('trello-card-desc').value=desc;
 $('trello-scope').textContent=`${name} · Size ${filters.size} · ${period} · ${pct(sel.rate)} (${num(sel.returned)}/${num(sel.sold)}) vs ${pct(prod.rate)} for the product and ${pct(overall.rate)} overall.`;
}
function destinationView(d,t){return `<dl class="record-fields trello-dest"><div><dt>Board</dt><dd>${esc(d.boardName)}</dd></div><div><dt>Destination list</dt><dd><strong>${esc(d.listName)}</strong></dd></div><div><dt>List ID</dt><dd>${esc(d.listId)}</dd></div>${t?`<div><dt>Token expires</dt><dd>${esc(t.expires)}</dd></div><div><dt>Token permissions</dt><dd>${esc(t.permissions.join(', ')||'n/a')}</dd></div>`:''}</dl>`;}
function openTrello(){
 if(!data||!filters.product||!filters.size)return;
 trelloState={context:null,destination:null,review:null,card:null};$('trello-destination').innerHTML='';$('trello-review').innerHTML='';
 $('trello-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=false);
 trelloDraft();trelloStatus('Checking server settings…');$('trello-dialog').showModal();
 fetch(trelloEndpoint,{cache:'no-store'}).then(r=>r.json()).then(s=>trelloStatus(s.message)).catch(()=>trelloStatus('The Trello endpoint is unavailable. Check the deployed Vercel project.'));
}
async function inspectTrello(){
 $('trello-inspect').disabled=true;trelloStatus('Inspecting destination (read-only)…');
 try{const r=await trelloPost({operation:'inspect'});
  if(r.body.state==='list_needed'){trelloStatus(r.body.message);$('trello-destination').innerHTML=`<div class="table-scroll" tabindex="0" role="region" aria-label="Lists your token can reach"><table class="record-table"><caption>Token expires: ${esc(r.body.token.expires)} · permissions: ${esc(r.body.token.permissions.join(', '))}</caption><thead><tr><th scope="col">Board</th><th scope="col">List</th><th scope="col">List ID</th></tr></thead><tbody>${r.body.boards.flatMap(b=>b.lists.map(l=>`<tr><td>${esc(b.boardName)}</td><td>${esc(l.listName)}</td><td><code>${esc(l.listId)}</code></td></tr>`)).join('')}</tbody></table></div>`;return;}
  if(!r.ok){trelloStatus(r.body.message||`Check failed (${r.status}). No card was created.`);return;}
  trelloState.destination=r.body.destination;
  trelloStatus(`${r.body.message} Checked ${r.body.checkedAt}.`);$('trello-destination').innerHTML=destinationView(r.body.destination,r.body.token);
 }catch{trelloStatus('The destination check could not be completed. No card was created.');}
 finally{$('trello-inspect').disabled=false;}
}
function reviewTrello(e){
 e.preventDefault();
 if(trelloState.card){trelloStatus('A card was already created from this dialog. Open it instead of creating a duplicate.');return;}
 if(!trelloState.destination){trelloStatus('Check the destination first so you can review exactly where the card will go.');$('trello-inspect').focus();return;}
 const title=$('trello-card-title').value.trim(),desc=$('trello-card-desc').value.trim();
 if(!title||/[\r\n]/.test(title)||!desc){trelloStatus('Write a one-line title and a description.');return;}
 trelloState.requestId=trelloState.requestId||`fr-task-${crypto.randomUUID()}`;trelloState.review={title,desc};$('trello-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=true);
 $('trello-review').innerHTML=`<section class="record-review" id="trello-review-box" tabindex="-1" aria-label="Review before creating"><h3>Review before creating</h3>${destinationView(trelloState.destination)}<p><strong>Title:</strong> ${esc(title)}</p><pre class="trello-desc">${esc(desc)}</pre><p><strong>Request marker:</strong> <code>${esc(trelloState.requestId)}</code> (added to the card; the server returns an existing card with this marker instead of creating a duplicate).</p><p>One card will be created at the top of this list. Nothing is assigned; creation does not mean the task is done.</p><div class="email-buttons"><button class="button secondary" id="trello-cancel" type="button">Cancel · no card created</button><button class="button" id="trello-confirm" type="button">Create card in “${esc(trelloState.destination.listName)}”</button></div></section>`;
 trelloStatus('Review the exact destination and content. No card has been created yet.');$('trello-review-box').focus();
}
function cancelTrello(){trelloState.review=null;$('trello-review').innerHTML='';$('trello-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=false);trelloStatus('Cancelled. No card was created.');$('trello-card-title').focus();}
async function confirmTrello(){
 const rv=trelloState.review;if(!rv||trelloState.card)return;$('trello-confirm').disabled=true;$('trello-cancel').disabled=true;trelloStatus('Creating card…');
 try{const r=await trelloPost({operation:'create_card',expected_list_id:trelloState.destination.listId,request_id:trelloState.requestId,title:rv.title,description:rv.desc});
  if(r.body.state==='unknown'){trelloUnknown(r.body.message);return;}
  if(!r.ok){trelloStatus(r.body.message||`Creation failed (${r.status}). Check the board before retrying.`);$('trello-cancel').disabled=false;return;}
  trelloState.card=r.body.card;
  $('trello-review').innerHTML=`<section class="record-card" aria-label="Created card"><h3>${r.body.state==='already_created'?'Card already exists':'Card created'}</h3><dl class="record-fields"><div><dt>Card ID</dt><dd>${esc(r.body.card.id)}</dd></div><div><dt>Board / list</dt><dd>${esc(r.body.destination.boardName)} / ${esc(r.body.destination.listName)}</dd></div><div><dt>Created</dt><dd>${esc(r.body.createdAt)}</dd></div><div><dt>Request marker</dt><dd>${esc(r.body.requestId||trelloState.requestId)}</dd></div><div><dt>Result</dt><dd>${r.body.state==='already_created'?'Existing card returned (no duplicate)':'New card created'}</dd></div><div><dt>Content matches review</dt><dd>${r.body.card.name===rv.title&&r.body.card.desc.startsWith(rv.desc)?'Yes (title and description returned by Trello)':'No — compare in Trello'}</dd></div></dl><p><a class="button" href="${esc(r.body.card.url)}" target="_blank" rel="noopener">Open card in Trello ↗</a></p><p>${esc(r.body.message)}</p></section>`;
  trelloStatus(`Card created in ${r.body.destination.listName}. Open it in Trello to verify.`);
 }catch{trelloUnknown('Result unknown: the browser lost the connection before the server answered, so the card may or may not exist. Do not start a new draft.');}
}
// Uncertain result: keep the same request ID, check before any retry, never retry automatically.
function trelloUnknown(msg){
 trelloStatus(msg);
 $('trello-review').insertAdjacentHTML('beforeend',`<div class="record-card" id="trello-recovery" aria-label="Uncertain result"><h3>Result unknown · request ${esc(trelloState.requestId)}</h3><p>States: <b>accepted</b> = Trello answered 201 · <b>verified</b> = card found by this request ID · <b>failed</b> = clear refusal, nothing created · <b>unknown</b> = no clear answer (now).</p><button class="button" type="button" id="trello-check">Check Trello for this request · creates nothing</button><p id="trello-check-result" role="status" aria-live="polite"></p></div>`);
 $('trello-check').onclick=async()=>{$('trello-check').disabled=true;$('trello-check-result').textContent='Checking…';
  try{const c=await trelloPost({operation:'check_request',request_id:trelloState.requestId});$('trello-check-result').textContent=c.body.message||`Check failed (${c.status}).`;
   if(c.body.state==='verified_created'){trelloState.card=c.body.card;$('trello-check-result').insertAdjacentHTML('beforeend',` <a href="${esc(c.body.card.url)}" target="_blank" rel="noopener">Open card</a>`);}
   else if(c.body.state==='verified_not_created'){$('trello-confirm').disabled=false;$('trello-confirm').textContent='Retry with the same request ID';$('trello-cancel').disabled=false;}
   else $('trello-check').disabled=false;
  }catch{$('trello-check-result').textContent='Check could not complete. Still unknown; nothing was created by this check.';$('trello-check').disabled=false;}};
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-open-trello]')){openTrello();return;}
 if(e.target.closest('#trello-cancel')){cancelTrello();return;}
 if(e.target.closest('#trello-confirm')){confirmTrello();return;}
});
document.addEventListener('submit',e=>{if(e.target.id==='trello-form'){reviewTrello(e);}});
$('trello-inspect').onclick=inspectTrello;
$('trello-dialog').addEventListener('close',()=>{$('trello-phrase').value='';});

// Week3 Exercise 4: technical concern → reviewed GitHub issue (server path /api/fashion-github).
const githubEndpoint='/api/fashion-github';
let githubState={destination:null,review:null,issue:null,requestId:null};
function githubStatus(m){$('github-status').textContent=m;}
async function githubPost(body){const r=await fetch(githubEndpoint,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json',Authorization:`Bearer ${$('github-phrase').value}`},body:JSON.stringify(body)});return {ok:r.ok,status:r.status,body:await r.json().catch(()=>({}))};}
function githubDraft(){
 const all={start:filters.start,end:filters.end,category:'',product:'',size:''};
 const sel=analyze(data,filters).totals,overall=analyze(data,all).totals;
 const name=data.cohorts.find(r=>r.product_id===filters.product)?.product_name||filters.product;
 const period=`${monthName(filters.start)}–${monthName(filters.end)}`;
 const link=`${location.origin}/#${new URLSearchParams({view:'products',start:filters.start,end:filters.end,product:filters.product,size:filters.size})}`;
 const pe=data.practice_edits||{edit_count:0,eligible_units_delta:0};
 const title='Validation: dashboard reconciliation checks only portfolio totals, so offsetting unaudited unit changes would load';
 const body=`## Context
- Dashboard view: Products & sizes · ${name} · size ${filters.size} · original sales ${period} · ${pct(sel.rate)} (${num(sel.returned)} returned / ${num(sel.sold)} sold)
- Link: ${link}
- Source: Supabase RPC \`fashion_dashboard_v1\`, contract \`${data.contract}\`, synthetic data. All products in this period: ${pct(overall.rate)} (${num(overall.returned)} / ${num(overall.sold)}).
- Current state: ${num(pe.edit_count)} logged synthetic practice edit(s), audited sold-unit delta ${pe.eligible_units_delta>0?'+':''}${pe.eligible_units_delta} vs foundation v1.1${pe.last_edited_at?` (last ${pe.last_edited_at})`:''}.

## Corrected state vs remaining question
- **Done (Exercise 2):** S006132 \`units_sold\` 3 → 2 was saved through the guarded function and logged as practice edit 1. \`validate()\` was then changed to accept sold units = 7,257 + the audited delta, so the dashboard loads again. Live data reconciles today.
- **Still open:** that exception is checked only at portfolio level. This issue is about that remaining validation question, not about the S006132 edit.

## Observed behavior
\`validate()\` in \`fashion-returns/model.js\` accepts a response when the **portfolio totals** match frozen foundation v1.1 (6,229 lines, 1,660 returned, refunds, fit) and sold units equal 7,257 + the audited delta. It does not check where that delta sits.
Reproduced twice (2026-11-30) in a local, in-memory test on the live RPC response (no database write): moving 1 sold unit from Cropped Trousers · XL (Oct 2025) to P001 · L (Oct 2025) with **no audit entry** was **accepted**. The overall rate stayed 22.88%, but Cropped Trousers · XL changed from 46.67% (21/45) to 47.73% (21/44).

## Expected behavior
A change in a cohort's sold units should load only if an audited edit explains it **for that same cohort** (month × product × size). Otherwise the dashboard should keep the last validated screen, as it already does for any change in the totals.

## Supporting evidence
- View: Products & sizes · Cropped Trousers · XL (link above). Status line: "Includes 1 logged synthetic practice edit: -1 sold units vs foundation v1.1".
- Code: \`fashion-returns/model.js\` → \`validate()\` (practice-edit summary and frozen-total check).
- Write access today (read-only check of table grants): only \`postgres\` (SQL Editor / migrations) can \`UPDATE public.sales\`; \`service_role\` writes only through \`fashion_update_units_sold_v1\`, which logs every edit; \`anon\`/\`authenticated\` have no grants.
- Data checks on all 1,660 returns found no inconsistencies (0 returns before delivery or after 30 days, 0 refund mismatches, 0 missing reasons).

## Hypotheses (not verified)
- H1: the gap only matters for manual SQL or a future migration/import, because the app's own write path is audited. Unconfirmed: other tools or roles were not reviewed.
- H2: returning audited deltas per cohort from \`fashion_dashboard_v1\` would close the gap without changing the frozen totals. Untested.
- Not claimed: that any current figure is wrong.

## Requested investigation
1. Confirm whether offsetting unaudited changes can reach the RPC (which roles, tools or import scripts can update \`public.sales\` outside \`fashion_update_units_sold_v1\`).
2. Compare options, for example per-cohort audited deltas checked in \`validate()\`, a per-cohort checksum against the v1.1 snapshot, or a database-side check.
3. Reply with: whether the gap is real for this project, the recommended option and its trade-offs, and the tests to add. Please don't change code in this issue; a fix would be a separate, reviewed PR.`;
 $('github-issue-title').value=title;$('github-issue-body').value=body;
 $('github-scope').textContent=`${name} · Size ${filters.size} · ${period} · ${pct(sel.rate)} · ${num(pe.edit_count)} audited edit(s), delta ${pe.eligible_units_delta}.`;
}
function githubDestView(d){return `<dl class="record-fields trello-dest"><div><dt>Repository</dt><dd><strong>${esc(d.repository)}</strong> (${d.private?'private':'public'})</dd></div><div><dt>Issues enabled</dt><dd>${d.hasIssues?'Yes':'No'}</dd></div><div><dt>Open issues</dt><dd>${esc(d.openIssues)}</dd></div><div><dt>Token expires</dt><dd>${esc(d.tokenExpires)}</dd></div></dl>`;}
function openGithub(){
 if(!data||!filters.product||!filters.size)return;
 githubState={destination:null,review:null,issue:null,requestId:null};$('github-destination').innerHTML='';$('github-review').innerHTML='';
 $('github-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=false);
 githubDraft();githubStatus('Checking server settings…');$('github-dialog').showModal();
 fetch(githubEndpoint,{cache:'no-store'}).then(r=>r.json()).then(s=>githubStatus(s.message)).catch(()=>githubStatus('The GitHub endpoint is unavailable. Check the deployed Vercel project.'));
}
async function inspectGithub(){
 $('github-inspect').disabled=true;githubStatus('Inspecting repository (read-only)…');
 try{const r=await githubPost({operation:'inspect'});
  if(!r.ok){githubStatus(r.body.message||`Check failed (${r.status}). No issue was created.`);return;}
  githubState.destination=r.body.destination;
  githubStatus(`${r.body.message} Checked ${r.body.checkedAt}. Accepted permission for reading issues: ${r.body.issuesReadPermission}.`);$('github-destination').innerHTML=githubDestView(r.body.destination);
 }catch{githubStatus('The repository check could not be completed. No issue was created.');}
 finally{$('github-inspect').disabled=false;}
}
function reviewGithub(e){
 e.preventDefault();
 if(githubState.issue){githubStatus('An issue was already opened from this dialog. Open it instead of creating a duplicate.');return;}
 if(!githubState.destination){githubStatus('Check the repository first so you can review exactly where the issue will go.');$('github-inspect').focus();return;}
 const title=$('github-issue-title').value.trim(),body=$('github-issue-body').value.trim();
 if(!title||/[\r\n]/.test(title)||!body){githubStatus('Write a one-line title and a description.');return;}
 githubState.requestId=githubState.requestId||`fr-issue-${crypto.randomUUID()}`;githubState.review={title,body};$('github-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=true);
 $('github-review').innerHTML=`<section class="record-review" id="github-review-box" tabindex="-1" aria-label="Review before opening"><h3>Review before opening</h3>${githubDestView(githubState.destination)}<p><strong>Title:</strong> ${esc(title)}</p><pre class="trello-desc">${esc(body)}</pre><p><strong>Request marker:</strong> <code>${esc(githubState.requestId)}</code> (added to the issue; the server returns an existing issue with this marker instead of opening a duplicate).</p><p>One issue will be opened. No labels, assignees, branches or pull requests; no code changes.</p><div class="email-buttons"><button class="button secondary" id="github-cancel" type="button">Cancel · no issue opened</button><button class="button" id="github-confirm" type="button">Open issue in ${esc(githubState.destination.repository)}</button></div></section>`;
 githubStatus('Review the exact repository and content. No issue has been opened yet.');$('github-review-box').focus();
}
function cancelGithub(){githubState.review=null;$('github-review').innerHTML='';$('github-form').querySelectorAll('input,textarea,button').forEach(x=>x.disabled=false);githubStatus('Cancelled. No issue was opened.');}
async function confirmGithub(){
 const rv=githubState.review;if(!rv||githubState.issue)return;$('github-confirm').disabled=true;$('github-cancel').disabled=true;githubStatus('Opening issue…');
 try{const r=await githubPost({operation:'create_issue',expected_repo:githubState.destination.repository,request_id:githubState.requestId,title:rv.title,body:rv.body});
  if(!r.ok){githubStatus(r.body.message||`Creation failed (${r.status}). Check the repository before retrying.`);$('github-cancel').disabled=false;return;}
  githubState.issue=r.body.issue;const i=r.body.issue;
  $('github-review').innerHTML=`<section class="record-card" aria-label="Opened issue"><h3>${r.body.state==='already_created'?'Issue already exists':'Issue opened'}</h3><dl class="record-fields"><div><dt>Issue</dt><dd>#${esc(i.number)} · ${esc(i.state)}</dd></div><div><dt>Repository</dt><dd>${esc(r.body.destination.repository)}</dd></div><div><dt>Created</dt><dd>${esc(i.createdAt)}</dd></div><div><dt>Request marker</dt><dd>${esc(r.body.requestId)}</dd></div><div><dt>Result</dt><dd>${r.body.state==='already_created'?'Existing issue returned (no duplicate)':'New issue opened'}</dd></div><div><dt>Content matches review</dt><dd>${i.title===rv.title&&(i.body||'').startsWith(rv.body)?'Yes (title and body returned by GitHub)':'No — compare on GitHub'}</dd></div></dl><p><a class="button" href="${esc(i.url)}" target="_blank" rel="noopener">Open issue on GitHub ↗</a></p><p>${esc(r.body.message)}</p></section>`;
  githubStatus(`Issue #${i.number} opened. Open it on GitHub to verify.`);
 }catch{githubStatus('The request could not be completed. Check the repository issues before retrying to avoid a duplicate.');}
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-open-github]')){openGithub();return;}
 if(e.target.closest('#github-cancel')){cancelGithub();return;}
 if(e.target.closest('#github-confirm')){confirmGithub();return;}
});
document.addEventListener('submit',e=>{if(e.target.id==='github-form'){reviewGithub(e);}});
$('github-inspect').onclick=inspectGithub;
$('github-dialog').addEventListener('close',()=>{$('github-phrase').value='';});

// Week 4 · "Explain with AI" (Groq). The browser sends only the current filters; the SERVER recomputes the figures with
// model.js and asks Groq to explain them. Every number in the answer is checked against those figures.
const aiEndpoint='/api/fashion-ai';
const aiFilters=()=>({start:filters.start,end:filters.end,category:filters.category||'',product:filters.product||'',size:filters.size||''});
async function askAi(task,key){
 const r=await fetch(aiEndpoint,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(60000),headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'explain',task,filters:aiFilters(),...(key?{key}:{})})});
 const b=await r.json().catch(()=>({}));if(!r.ok)throw Error(b.message||`Explain with AI failed (${r.status}). The dashboard figures are unaffected.`);return b;
}
function aiAnswerHtml(b){const c=b.check;return `<p class="ai-badge">✦ AI · ${esc(b.provider==='groq'?'Groq':b.provider)} · ${esc(b.model)} · ${esc(new Date(b.generatedAt).toLocaleTimeString('en-GB'))}</p><div class="ai-text">${esc(b.text).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>')}</div><p class="${c.allMatch?'ai-ok':'ai-warn'}">${c.allMatch?`✓ All ${c.numbersUsed} numbers match the dashboard figures.`:`⚠ ${c.unknown.map(esc).join(', ')} not in the dashboard figures. Trust the figures, not the AI text.`}</p>`;}
function factsHtml(f){return f.map(x=>`<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('');}
// 1) Required: Explain with AI next to the latest-month vs prior-month figure.
function aiChangeButton(){return `<button class="ai-explain" data-ai-change aria-controls="ai-change-card">✦ Explain with AI</button><div id="ai-change-card" class="ai-answer" hidden aria-live="polite"></div>`;}
async function explainChange(){
 const card=$('ai-change-card');card.hidden=false;card.innerHTML='<p role="status">Explaining with AI…</p>';
 try{const b=await askAi('change');card.innerHTML=`<dl class="record-fields ai-facts">${factsHtml(b.facts.slice(1,5))}</dl>${aiAnswerHtml(b)}<p class="ai-foot">Figures recomputed on the server for the current filters. The reason is a hypothesis, not a proven cause.</p>`;}
 catch(e){card.innerHTML=`<p class="ai-warn" role="status">${esc(e.message)}</p>`;}
}
// 2) AI legend on each KPI ("Explain this value") and 3) AI insight on Products & sizes: same server path, shown in a dialog.
function aiInsightCard(){return `<section class="card ai-card" aria-label="AI insight"><div><p class="ai-badge">✦ AI insight · hybrid</p><h2>Which sizes deserve attention?</h2><p class="chart-sub">The ranking is calculated by the dashboard (deterministic). The AI only writes a short reading of it, and every number it uses is checked against the ranking.</p></div><button class="button" data-ai-insight aria-haspopup="dialog">Generate AI insight →</button></section>`;}
async function openAi(task,key){
 $('ai-title').textContent=task==='value'?`Explain this value · ${definitions[key][0]}`:'AI insight · sizes that stand out';
 $('ai-facts').innerHTML='';$('ai-result').innerHTML='<p role="status">Recomputing the figures and asking the AI…</p>';$('ai-dialog').showModal();
 try{const b=await askAi(task,key);$('ai-facts').innerHTML=factsHtml(b.facts);$('ai-result').innerHTML=`<section class="ai-answer">${aiAnswerHtml(b)}</section>`;}
 catch(e){$('ai-result').innerHTML=`<p class="ai-warn" role="status">${esc(e.message)}</p>`;}
}
document.addEventListener('click',e=>{
 if(!data)return;
 const x=e.target.closest('[data-ai-explain]');if(x){openAi('value',x.dataset.aiExplain);return;}
 if(e.target.closest('[data-ai-insight]')){openAi('insight');return;}
 if(e.target.closest('[data-ai-change]')){explainChange();return;}
});

// Week 4 · Ask your data. The browser sends only the question and the last three messages; the server adds the context,
// the instructions and the KPI table (computed with model.js) and asks Groq. The key never reaches the browser.
const askHistory=[];
function askAdd(role,html){const p=document.createElement('div');p.className=`ask-msg ${role}`;p.innerHTML=html;$('ask-log').append(p);$('ask-log').scrollTop=$('ask-log').scrollHeight;return p;}
$('ask-open').onclick=()=>{$('ask-panel').hidden=false;$('ask-open').setAttribute('aria-expanded','true');$('ask-input').focus();};
$('ask-close').onclick=()=>{$('ask-panel').hidden=true;$('ask-open').setAttribute('aria-expanded','false');$('ask-open').focus();};
$('ask-form').addEventListener('submit',async e=>{
 e.preventDefault();const q=$('ask-input').value.trim();if(!q)return;$('ask-input').value='';
 askAdd('user',esc(q));const wait=askAdd('assistant','<span class="ask-wait">Thinking…</span>');
 const messages=[...askHistory.slice(-3),{role:'user',content:q}];
 try{
  const r=await fetch(aiEndpoint,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(60000),headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'chat',messages})});
  const b=await r.json().catch(()=>({}));
  if(!r.ok){wait.innerHTML=`<span class="ai-warn">${esc(b.message||`The chat failed (${r.status}).`)}</span>`;return;}
  const c=b.check;
  wait.innerHTML=`${esc(b.text).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>')}<small class="${b.refused?'ask-refused':c.allMatch?'ai-ok':'ai-warn'}">${b.refused?(b.text.startsWith('That level')?'Level not in the data · no number invented':'Declined as instructed · no number given'):c.allMatch?`✓ ${c.numbersUsed} number(s) match the KPI table`:c.unknown.length?`⚠ ${c.unknown.map(esc).join(', ')} not in the KPI table`:`⚠ ${(c.rowMismatches||[]).map(m=>`${esc(m.number)} is the figure for ${esc(m.foundIn.join(' / '))}`).join('; ')}, not the row asked. Trust the dashboard, not this answer`} · ${esc(b.model)}</small>`;
  askHistory.push({role:'user',content:q},{role:'assistant',content:b.text.slice(0,600)});
 }catch{wait.innerHTML='<span class="ai-warn">No answer in time. Try again.</span>';}
});

// Week 4 · AI proposes, you approve. On every overview load the SERVER checks the rule; if it is met, Groq proposes ONE
// Session 3 action with a draft. Nothing runs until a person approves with the lab phrase; every decision is logged.
const suggestEndpoint='/api/fashion-suggest',actionNames={task:'Create a Trello task',email:'Send an email',issue:'Open a GitHub issue',numeric_change:'Change a numeric record'};
let suggest={key:'',data:null,decided:null};
async function sPost(body,auth){const r=await fetch(suggestEndpoint,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(60000),headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bearer ${auth}`}:{})},body:JSON.stringify(body)});return {status:r.status,ok:r.ok,body:await r.json().catch(()=>({}))};}
async function loadSuggestion(){
 const el=$('ai-suggest');if(!el)return;const key=`${filters.end}|${filters.category||''}`;
 if(suggest.key===key&&suggest.data){renderSuggestion();return;}
 suggest={key,data:null,decided:null};el.innerHTML=`<p class="ai-badge">✦ AI suggestions</p><p class="chart-sub">Checking the rule for ${esc(monthName(filters.end))}…</p>`;
 try{const r=await sPost({operation:'check',end:filters.end,category:filters.category||''});if(suggest.key!==key)return;suggest.data=r.ok?r.body:{error:r.body.message||'The rule check failed.'};}
 catch{suggest.data={error:'The rule check did not answer. Nothing was run.'};}
 renderSuggestion();
}
function renderSuggestion(){
 const el=$('ai-suggest');if(!el||!suggest.data)return;const d=suggest.data;
 const head=`<p class="ai-badge">✦ AI suggestions · rule checked on every load</p>`;
 if(d.error){el.innerHTML=`${head}<p class="ai-warn">${esc(d.error)}</p>`;return;}
 const rule=d.rule,rows=(rule.checks||[]).map(c=>`<li>${esc(c.category)}: ${pct(c.rate)} vs ${pct(c.baseRate)} (${c.relChange>0?'+':''}${c.relChange.toFixed(1)}%)${c.triggered?' <b>⚠ above rule</b>':''}</li>`).join('');
 const ruleText=`Rule: alert when a category's unit return rate in ${esc(monthName(rule.month))} is more than ${rule.threshold}% above its previous three months.`;
 if(rule.state==='not_enough_history'){el.innerHTML=`${head}<p class="chart-sub">${esc(rule.message)}</p>`;return;}
 if(rule.state==='ok'){el.innerHTML=`${head}<h2>No suggestion right now</h2><p class="chart-sub">${ruleText} No category meets it, so the AI was not asked and nothing is proposed.</p><ul class="suggest-checks">${rows}</ul>${logButton()}`;return;}
 const p=d.proposal;
 if(!p){el.innerHTML=`${head}<h2>Something needs attention</h2><p class="chart-sub">${ruleText}</p><ul class="suggest-checks">${rows}</ul><p class="ai-warn">${esc(d.proposalError||'No proposal.')}</p>`;return;}
 const dec=suggest.decided;
 el.innerHTML=`${head}<h2>Something needs attention: ${esc(p.category)}, ${esc(monthName(p.month))}</h2><p class="chart-sub">${ruleText}</p>
 <dl class="record-fields ai-facts">${p.facts.slice(2,6).map(f=>`<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>
 <div class="ai-answer"><p class="ai-badge">AI proposal · Groq · ${esc(p.model)} · nothing has run</p><p><b>Proposed action:</b> ${esc(actionNames[p.action])}</p><p class="chart-sub">${esc(p.reason)}</p>
 <p><b>${esc(p.title)}</b></p><div class="ai-text">${esc(p.draft).replace(/\n/g,'<br>')}</div>
 <p class="${p.check.allMatch?'ai-ok':'ai-warn'}">${p.check.allMatch?`✓ All ${p.check.numbersUsed} numbers in the draft match the figures.`:`⚠ ${p.check.unknown.map(esc).join(', ')} not in the figures — reject or check before approving.`}</p></div>
 ${dec?`<div class="${dec.ok?'suggest-done':'ai-warn'}" role="status">${dec.html}</div>`:`<div class="suggest-approve"><label for="s-approver">Your name (saved as the approver)</label><input id="s-approver" maxlength="60" autocomplete="name"><label for="s-phrase">Lab access phrase</label><input id="s-phrase" type="password" autocomplete="off" maxlength="256">
 <div class="email-buttons"><button class="button" id="s-approve" ${p.action==='numeric_change'?'disabled title="Numeric changes are never run from a suggestion"':''}>Approve and run</button><button class="button secondary" id="s-reject">Reject</button></div><p class="ai-foot">Only Approve runs the action (with your existing Session 3 code). Reject sends nothing. Both are logged with your name and the time.</p></div>`}${logButton()}`;
}
function logButton(){return `<details class="suggest-log"><summary>Approval log (who, when, which action)</summary><p class="ai-foot">Needs the lab phrase.</p><input id="s-log-phrase" type="password" autocomplete="off" maxlength="256" aria-label="Lab access phrase for the log"><button class="button secondary" id="s-log">Show log</button><div id="s-log-out"></div></details>`;}
async function decideSuggestion(decision){
 const d=suggest.data,approver=$('s-approver').value.trim(),phrase=$('s-phrase').value;
 if(approver.length<2){$('s-approver').focus();return;}
 $('s-approve').disabled=true;$('s-reject').disabled=true;
 try{const r=await sPost({operation:'decide',decision,approver,proposal:d.proposal,signature:d.signature},phrase);const b=r.body;
  const when=b.log?.decided_at?new Date(b.log.decided_at).toLocaleString('en-GB',{timeZoneName:'short'}):'';
  suggest.decided=r.status===401?null:{ok:r.ok,html:r.ok?(decision==='approve'?`✓ Approved by ${esc(b.log.approver)} on ${esc(when)} and run: ${esc(b.result.state)}${b.result.url?` · <a href="${esc(b.result.url)}" target="_blank" rel="noopener">open it ↗</a>`:''}`:`✓ Rejected by ${esc(b.log.approver)} on ${esc(when)}. Nothing was sent or created.`):esc(b.message||`Failed (${r.status}).`)};
  if(r.status===401){renderSuggestion();$('s-approver').value=approver;const w=document.createElement('p');w.className='ai-warn';w.textContent=b.message;$('ai-suggest').querySelector('.suggest-approve').append(w);return;}
 }catch{suggest.decided={ok:false,html:'No answer. Check the destination and the approval log before trying again.'};}
 renderSuggestion();
}
async function showSuggestLog(){
 const out=$('s-log-out');out.textContent='Loading…';
 try{const r=await sPost({operation:'history'},$('s-log-phrase').value);if(!r.ok){out.innerHTML=`<p class="ai-warn">${esc(r.body.message||'Failed.')}</p>`;return;}
  out.innerHTML=r.body.rows.length?`<table class="suggest-table"><thead><tr><th>When</th><th>Who</th><th>Decision</th><th>Action</th><th>Scope</th><th>Result</th></tr></thead><tbody>${r.body.rows.map(x=>`<tr><td>${esc(new Date(x.decided_at).toLocaleString('en-GB',{timeZoneName:'short'}))}</td><td>${esc(x.approver)}</td><td>${esc(x.decision)}</td><td>${esc(actionNames[x.action]||x.action)}</td><td>${esc(x.category)} · ${esc(x.month)}</td><td>${esc(x.result_state||'')}${x.result_url?` · <a href="${esc(x.result_url)}" target="_blank" rel="noopener">link</a>`:''}</td></tr>`).join('')}</tbody></table>`:'<p class="ai-foot">No decisions yet.</p>';}
 catch{out.innerHTML='<p class="ai-warn">Could not load the log.</p>';}
}
document.addEventListener('click',e=>{
 if(e.target.closest('#s-approve')){decideSuggestion('approve');return;}
 if(e.target.closest('#s-reject')){decideSuggestion('reject');return;}
 if(e.target.closest('#s-log')){showSuggestLog();return;}
});

// Session 2 · Block 3 extension: third diagnostic view. Question neither other view answers: is the return rate associated with
// price/discount (a possible confounder) rather than with the product and size? Data: public RPC fashion_price_bands_v1
// (same cohort model; discount = 1 − net unit price ÷ list price). Shares the global filters and KPI definition.
let priceData=null,priceState='idle';
async function loadPrice(){
 if(priceState==='loading'||priceData)return;priceState='loading';
 try{const cfg=window.FASHION_CONFIG||{};const r=await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/fashion_price_bands_v1`,{method:'POST',cache:'no-store',headers:{apikey:cfg.publishableKey,'Content-Type':'application/json'},body:'{}'});
  if(!r.ok)throw Error(`HTTP ${r.status}`);const d=await r.json();
  const sold=d.rows.reduce((n,x)=>n+Number(x.sold),0),ret=d.rows.reduce((n,x)=>n+Number(x.returned),0),all=analyze(data,{start:MONTHS[0],end:MONTHS.at(-1),category:'',product:'',size:''}).totals;
  if(sold!==all.sold||ret!==all.returned)throw Error('Price bands do not reconcile to the dashboard totals.');
  priceData=d;priceState='ready';}catch(e){priceState='error';priceData={error:e.message};}
 if(view==='price')render();
}
const BANDS=['Full price','1–10% off','11–20% off','Over 20% off'];
function priceView(a){
 const back=`<div class="breadcrumb"><button data-return-overview>← Back to overview</button> / Price & discount</div>`;
 if(!priceData||priceState!=='ready'){if(priceState==='idle')setTimeout(loadPrice);return `${back}<section class="card"><p role="status">${priceState==='error'?`Could not load price bands: ${esc(priceData?.error||'')}. <button class="text-button" data-price-retry>Try again</button>`:'Loading price bands…'}</p></section>`;}
 const f=filters,rows=priceData.rows.filter(r=>r.month>=f.start&&r.month<=f.end&&(!f.category||r.category===f.category)&&(!f.product||r.product_id===f.product)&&(!f.size||r.size===f.size));
 const agg=key=>{const m=new Map();for(const r of rows){const k=key(r);const g=m.get(k)||{sold:0,returned:0,lines:0,fit:0};g.sold+=Number(r.sold);g.returned+=Number(r.returned);g.lines+=Number(r.sales_lines);g.fit+=Number(r.fit);m.set(k,g);}return m;};
 const byBand=agg(r=>r.band),byCat=agg(r=>`${r.category}|${r.band}`),t=a.totals;
 const tot=[...byBand.values()].reduce((x,g)=>({sold:x.sold+g.sold,returned:x.returned+g.returned}),{sold:0,returned:0});
 const rate=g=>g&&g.sold?100*g.returned/g.sold:null,bands=BANDS.filter(b=>byBand.has(b)),max=Math.max(35,...bands.map(b=>rate(byBand.get(b))||0));
 const cats=[...new Set(rows.map(r=>r.category))].sort();
 const small=g=>g&&g.sold<100;
 if(!t.sold)return `${back}<section class="card empty"><h2>No sales match these filters</h2><p>Rates by price band are N/A. Broaden the period or reset filters.</p><button class="button" data-reset>Reset filters</button></section>`;
 const bars=bands.map(b=>{const g=byBand.get(b),r=rate(g);return `<div class="rank-row" role="listitem"><span class="rank-name">${esc(b)}<small>${num(g.lines)} sales lines${small(g)?' · small group':''}</small></span><span class="rank-track"><span style="width:${(r||0)/max*100}%"></span><i class="avg-mark" style="left:${t.rate/max*100}%" title="Selected cohort ${pct(t.rate)}"></i></span><span class="rank-values"><strong>${pct(r)}</strong><small>${num(g.returned)} / ${num(g.sold)} sold</small></span></div>`;}).join('');
 const table=`<div class="table-scroll" tabindex="0" role="region" aria-label="Unit return rate by category and price band"><table class="price-table"><caption>Unit return rate by category × price band · returned / sold units</caption><thead><tr><th scope="col">Category</th>${bands.map(b=>`<th scope="col">${esc(b)}</th>`).join('')}<th scope="col">Spread (max − min)</th></tr></thead><tbody>${cats.map(c=>{const rs=bands.map(b=>rate(byCat.get(`${c}|${b}`))).filter(x=>x!==null);return `<tr><th scope="row">${esc(c)}</th>${bands.map(b=>{const g=byCat.get(`${c}|${b}`);return `<td>${g?`<strong>${pct(rate(g))}</strong><small>${num(g.returned)} / ${num(g.sold)}${small(g)?' · small':''}</small>`:'–'}</td>`;}).join('')}<td>${rs.length>1?`${(Math.max(...rs)-Math.min(...rs)).toFixed(2)} pp`:'–'}</td></tr>`;}).join('')}</tbody></table></div>`;
 const full=rate(byBand.get('Full price')),disc=[...byBand.entries()].filter(([b])=>b!=='Full price').reduce((x,[,g])=>({sold:x.sold+g.sold,returned:x.returned+g.returned}),{sold:0,returned:0});
 const catRates=cats.map(c=>{const g=[...byCat.entries()].filter(([k])=>k.startsWith(c+'|')).reduce((x,[,v])=>({sold:x.sold+v.sold,returned:x.returned+v.returned}),{sold:0,returned:0});return [c,rate(g)];}).filter(([,r])=>r!==null);
 return `${back}<p class="diagnostic-note">Is the return rate associated with discounting rather than with the product and size? Products & sizes shows <em>where</em> returns concentrate and Return reasons shows <em>what customers reported</em>; neither shows price. Discount = 1 − net unit price ÷ list price, per sales line. Same cohort, filters and KPI definition as the overview.</p>
 ${kpis(t)}
 <section class="card diagnostic-section"><h2>Do discounted sales come back more often?</h2><p class="chart-sub">Unit return rate by price band · returned / sold units · vertical mark = selected cohort rate ${pct(t.rate)}</p><div class="product-ranking" role="list">${bars}</div>
 <p class="chart-summary">Reconciliation: price bands sum to ${num(tot.returned)} returned / ${num(tot.sold)} sold, ${tot.sold===t.sold&&tot.returned===t.returned?'equal to the overview totals ✓':'⚠ different from the overview totals'}. Full price ${pct(full)} vs discounted ${pct(rate(disc))} (${num(disc.returned)} / ${num(disc.sold)}), a gap of ${full!==null&&disc.sold?`${(full-rate(disc)).toFixed(2)} pp`:'N/A'}.</p></section>
 <section class="card diagnostic-section"><h2>Does the category gap survive at the same price?</h2><p class="chart-sub">Holding the price band constant · cells with fewer than 100 sold units are marked small</p>${cats.length?table:'<p>No categories in this selection.</p>'}</section>
 <section class="card diagnostic-section annotation"><h2>Observation vs. hypothesis</h2><p><strong>Observed:</strong> within this selection, rates differ ${full!==null&&disc.sold?`by ${Math.abs(full-rate(disc)).toFixed(2)} pp between full-price and discounted sales`:'little across price bands'}, while categories differ ${catRates.length>1?`by ${(Math.max(...catRates.map(x=>x[1]))-Math.min(...catRates.map(x=>x[1]))).toFixed(2)} pp`:'(one category selected)'}. Read each category row: if a category stays high in every band, discounting does not explain its rate.</p><p>${(()=>{const gap=full!==null&&disc.sold?Math.abs(full-rate(disc)):null;return gap===null?'<strong>Hypothesis “discounts drive returns”:</strong> cannot be tested here (no discounted or no full-price sales in this selection).':gap<3?`<strong>Hypothesis “discounts drive returns”: not supported in this selection</strong> (gap ${gap.toFixed(2)} pp, under 3 pp).`:`<strong>Hypothesis “discounts drive returns”: possible association in this selection</strong> (gap ${gap.toFixed(2)} pp). Check sample sizes before acting.`;})()} <strong>Limits:</strong> synthetic data; discount bands are small (11–20% off has far fewer units); discounts may target slow sellers, so price and product are not independent. <strong>Next evidence:</strong> the same comparison by product and size, and an A/B price test.</p><button class="button secondary" data-view="products">Back to where returns concentrate: Products & sizes →</button></section>`;
}

// Session 2 · Block 4: Level 3 record explorer. Read-only public RPCs over the same cohort model (synthetic data, no customer fields):
// fashion_explore_lines_v1 (View A: sales lines), fashion_explore_returns_v1 (View B: return records), fashion_explore_line_v1 (entity panel).
let rec={from:'products',month:'',group:'',code:'',id:'',q:'',sort:'date',dir:-1,page:1,only:false,data:null,key:'',state:'idle',error:'',entity:null};
function restoreRecordsUrl(p){if(view!=='records')return;rec.from=p.get('from')==='reasons'?'reasons':'products';rec.month=MONTHS.includes(p.get('rmonth'))?p.get('rmonth'):'';rec.group=REASON_GROUPS.includes(p.get('rgroup'))?p.get('rgroup'):'';rec.code=/^[A-Z]{2,12}$/.test(p.get('rcode')||'')?p.get('rcode'):'';rec.id=/^S\d{6}$/.test(p.get('id')||'')?p.get('id'):'';}
function saveRecordsUrl(p){p.set('from',rec.from);if(rec.month)p.set('rmonth',rec.month);if(rec.group)p.set('rgroup',rec.group);if(rec.code)p.set('rcode',rec.code);if(rec.id)p.set('id',rec.id);}
async function rpcPublic(fn,args){const cfg=window.FASHION_CONFIG||{};const r=await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${fn}`,{method:'POST',cache:'no-store',headers:{apikey:cfg.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(args)});if(!r.ok)throw Error(`Supabase HTTP ${r.status}`);return r.json();}
function recArgs(){const f=filters,m=rec.from==='reasons'&&rec.month;return rec.from==='products'?{p_start:f.start,p_end:f.end,p_category:f.category||'',p_product:f.product||'',p_size:f.size||''}:{p_start:m?rec.month:f.start,p_end:m?rec.month:f.end,p_category:f.category||'',p_product:f.product||'',p_size:f.size||'',p_group:rec.group||'',p_code:rec.code||''};}
const recKey=()=>rec.from+JSON.stringify(recArgs());
async function loadRecords(){const key=recKey();if(rec.key===key&&rec.state!=='idle')return;rec.key=key;rec.state='loading';rec.data=null;rec.page=1;
 try{const d=await rpcPublic(rec.from==='products'?'fashion_explore_lines_v1':'fashion_explore_returns_v1',recArgs());if(rec.key!==key)return;rec.data=d;rec.state='ready';}
 catch(e){if(rec.key!==key)return;rec.state='error';rec.error=e.message;}
 if(view==='records'){render();if(rec.id&&!rec.entity)openEntity(rec.id);}}
function openExplorer(from){rec={...rec,from,month:from==='reasons'?reasonEvidence.month:'',group:from==='reasons'?reasonEvidence.group:'',code:from==='reasons'?reasonEvidence.code:'',id:'',q:'',page:1,only:false,entity:null,key:'',state:'idle'};view='records';render({push:true});$('page-title').focus();}
function recordsBack(){if(rec.from==='reasons')reasonEvidence={code:rec.code,group:rec.group,month:rec.month};view=rec.from;render({push:true});$('page-title').focus();}
function recScopeChips(){const f=filters,prod=f.product?data.cohorts.find(r=>r.product_id===f.product)?.product_name:'';const reason=rec.code?(data.reasons.find(r=>r.reason_code===rec.code)?.reason_label||rec.code):'';
 return [rec.from==='reasons'&&rec.month?`Sale month ${monthName(rec.month)}`:`Sales ${monthName(f.start)}–${monthName(f.end)}`,f.category||'All categories',prod||'All products',f.size?`Size ${f.size}`:'All sizes',...(rec.from==='reasons'?[reason?`Reason: ${reason}`:rec.group?`Reason group: ${rec.group}`:'All reasons']:[]),`From: ${rec.from==='products'?'Products & sizes (View A)':'Return reasons (View B)'}`].map(c=>`<span class="rec-chip">${esc(c)}</span>`).join('');}
function recParent(){if(rec.from==='products')return analyze(data,filters).totals;
 const rows=data.reasons.filter(r=>(rec.month?r.month===rec.month:(r.month>=filters.start&&r.month<=filters.end))&&(!filters.category||r.category===filters.category)&&(!filters.product||r.product_id===filters.product)&&(!filters.size||r.size===filters.size)&&(!rec.group||r.reason_group===rec.group)&&(!rec.code||r.reason_code===rec.code));
 return {returned:rows.reduce((n,r)=>n+Number(r.returned),0)};}
function recordsView(){
 const parentName=rec.from==='products'?'Products & sizes':'Return reasons';
 const head=`<div class="breadcrumb"><button data-return-overview>Overview</button> / <button data-explore-back>${parentName}</button> / Records</div><div class="rec-scope" aria-label="Inherited scope">${recScopeChips()}</div><p><button class="button secondary" data-explore-back>← Back to ${parentName}</button></p>`;
 if(rec.state!=='ready'||rec.key!==recKey()){if(rec.key!==recKey()||rec.state==='idle')setTimeout(loadRecords);return `${head}<section class="card"><p role="status">${rec.state==='error'&&rec.key===recKey()?`Could not read the records (${esc(rec.error)}). <button class="text-button" data-rec-retry>Try again</button>`:'Reading records from Supabase…'}</p></section>`;}
 const d=rec.data,P=recParent(),lines=rec.from==='products';
 const ok=lines?(Number(d.sold)===P.sold&&Number(d.returned)===P.returned):Number(d.returned)===P.returned;
 const strip=lines?`<b>${num(d.total_rows)} sales lines</b> · ${num(d.sold)} sold · ${num(d.returned)} returned · <b>${pct(d.sold?100*d.returned/d.sold:null)}</b> ${ok?`= parent ${num(P.returned)} / ${num(P.sold)} = ${pct(P.rate)} ✓`:`⚠ parent shows ${num(P.returned)} / ${num(P.sold)}`}`
  :`<b>${num(d.total_rows)} return records</b> · ${num(d.returned)} returned units ${ok?`= parent segment ${num(P.returned)} ✓`:`⚠ parent segment shows ${num(P.returned)}`} · the cohort's sold denominator is unchanged`;
 return `${head}<section class="card rec-strip ${ok?'':'warn'}" role="status">${strip}${d.total_rows>d.cap?` · showing the first ${num(d.cap)} (narrow the filters to see all)`:''}</section>
 ${!d.total_rows?`<section class="card empty"><h2>No records in this scope</h2><p>The selection has no ${lines?'sales lines':'return records'}. Go back and choose another segment.</p></section>`:`<div class="rec-layout"><section class="card rec-main" aria-label="Records table">
 <div class="rec-toolbar"><label for="rec-q">Search ID</label><input id="rec-q" value="${esc(rec.q)}" placeholder="${lines?'S000330 or O00226':'R000762 or S002866'}" autocomplete="off">
 ${lines?`<label class="rec-check"><input type="checkbox" id="rec-only" ${rec.only?'checked':''}> Only lines with returns</label>`:''}
 <label for="rec-sort">Sort</label><select id="rec-sort">${(lines?[['date','Sale date'],['units','Units sold'],['returned','Returned units'],['price','Net price']]:[['date','Return date'],['days','Days after delivery'],['refund','Refund'],['product','Product']]).map(([v,l])=>`<option value="${v}" ${rec.sort===v?'selected':''}>${l}</option>`).join('')}</select>
 <button class="text-button" id="rec-dir">${rec.dir<0?'↓ newest/highest first':'↑ oldest/lowest first'}</button></div>
 <div class="rec-share"><button class="button secondary" data-rec-share>Copy share link</button><button class="button secondary" data-rec-csv>Download CSV · all ${num(d.total_rows)} ${lines?'lines':'returns'}</button><span id="rec-share-msg" role="status" aria-live="polite"></span></div>
 <div id="rec-table"></div></section><aside class="card rec-panel" id="rec-panel" aria-live="polite" tabindex="-1">${entityHtml()}</aside></div>`}`;
}
function recRows(){const d=rec.data,lines=rec.from==='products',q=rec.q.trim().toUpperCase();
 const rows=d.rows.filter(r=>(!q||r.sale_line_id.toUpperCase().startsWith(q)||(lines?r.order_id.toUpperCase().startsWith(q):r.return_id.toUpperCase().startsWith(q)))&&(!rec.only||Number(r.returned_units)>0));
 const key={date:r=>lines?r.sale_date:r.return_date,units:r=>Number(r.units_sold),returned:r=>Number(r.returned_units),price:r=>Number(r.net_unit_price_usd),days:r=>Number(r.days_after_delivery),refund:r=>Number(r.refund_usd),product:r=>`${r.product_name} ${r.size}`}[rec.sort]||(r=>lines?r.sale_date:r.return_date);
 return rows.sort((a,b)=>{const x=key(a),y=key(b);return (x<y?-1:x>y?1:0)*rec.dir||(lines?a.sale_line_id:a.return_id).localeCompare(lines?b.sale_line_id:b.return_id);});}
function renderRecTable(){const el=$('rec-table');if(!el||!rec.data)return;const lines=rec.from==='products',rows=recRows(),per=25,pages=Math.max(1,Math.ceil(rows.length/per));rec.page=Math.max(1,Math.min(rec.page,pages));const pg=rows.slice((rec.page-1)*per,rec.page*per);
 const q=rec.q.trim().toUpperCase(),looksId=/^S\d{6}$/.test(q);
 if(!rows.length){el.innerHTML=`<div class="rec-empty" role="status"><p><b>No records match “${esc(rec.q)}”${rec.only?' with returns':''}</b> in this scope (${num(rec.data.total_rows)} ${lines?'lines':'returns'}).</p>${looksId?`<p>${esc(q)} is not in this scope. <button class="text-button" data-rec-lookup="${esc(q)}">Look it up anyway</button></p>`:''}<button class="button secondary" data-rec-clear>Clear search</button></div>`;return;}
 el.innerHTML=`<p class="rec-count" role="status">${num(rows.length)} of ${num(rec.data.total_rows)} ${lines?'sales lines':'return records'} · page ${rec.page} of ${pages}</p><div class="table-scroll" tabindex="0" role="region" aria-label="Records"><table class="rec-table"><thead><tr>${(lines?['Sale line','Order','Sale date','Delivered','Units','Net price','Returned','Reason(s)']:['Return','Sale line','Return date','Days after delivery','Reason','Product · size','Units','Refund']).map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>
 ${pg.map(r=>{const sel=rec.entity?.line?.sale_line_id===r.sale_line_id?'sel':'';return lines?`<tr class="${sel}"><td><button class="rec-id" data-rec-open="${r.sale_line_id}">${r.sale_line_id}</button></td><td>${esc(r.order_id)}·${r.order_line_number}</td><td>${r.sale_date}</td><td>${r.delivered_date}</td><td>${num(r.units_sold)}</td><td>${usd(r.net_unit_price_usd)}${Number(r.net_unit_price_usd)<Number(r.list_price_usd)?' <small>disc.</small>':''}</td><td>${num(r.returned_units)}</td><td>${esc(r.reasons||'–')}</td></tr>`
  :`<tr class="${sel}"><td>${r.return_id}</td><td><button class="rec-id" data-rec-open="${r.sale_line_id}">${r.sale_line_id}</button></td><td>${r.return_date}</td><td>${r.days_after_delivery}</td><td>${esc(r.reason_label)} <small>(${esc(r.reason_group)})</small></td><td>${esc(r.product_name)} · ${r.size}</td><td>${num(r.returned_units)}</td><td>${usd(r.refund_usd)}</td></tr>`;}).join('')}</tbody></table></div>
 <div class="rec-pager"><button class="button secondary" data-rec-page="-1" ${rec.page<=1?'disabled':''}>‹ Prev</button><span>Page ${rec.page} of ${pages}</span><button class="button secondary" data-rec-page="1" ${rec.page>=pages?'disabled':''}>Next ›</button></div>`;}
function entityHtml(){const e=rec.entity;if(!e)return '<p class="ai-foot">Select a sale-line ID to see its record, linked returns and the rest of its order.</p>';if(e.loading)return '<p role="status">Reading the record…</p>';if(e.error)return `<p class="ai-warn">${esc(e.error)}</p>`;
 if(!e.found)return `<h3>Unknown record</h3><p class="ai-warn">No sales line with ID <b>${esc(e.sale_line_id)}</b> exists in the data. Check the ID; nothing was changed.</p>`;
 const l=e.line,disc=Number(l.list_price_usd)>0?100*(1-Number(l.net_unit_price_usd)/Number(l.list_price_usd)):0;
 return `<h3>${l.sale_line_id}</h3><dl class="rec-dl"><div><dt>Order</dt><dd>${esc(l.order_id)} · line ${l.order_line_number}</dd></div><div><dt>Product</dt><dd>${esc(l.product_name)} (${l.product_id}) · ${esc(l.category)} · size ${l.size}</dd></div>
 <div><dt>Price</dt><dd>${usd(l.net_unit_price_usd)} net · list ${usd(l.list_price_usd)}${disc>0.05?` · ${disc.toFixed(0)}% off`:' · full price'}</dd></div><div><dt>Dates</dt><dd>sold ${l.sale_date} · delivered ${l.delivered_date} · return window to ${l.window_end}</dd></div>
 <div><dt>Units</dt><dd>${num(l.units_sold)} sold · ${num(l.returned_units)} returned · refund ${usd(l.refund_usd)}</dd></div></dl>
 <h4>Linked returns (${e.returns.length})</h4>${e.returns.length?`<ul class="rec-list">${e.returns.map(r=>`<li><b>${r.return_id}</b> · ${r.return_date} (day ${r.days_after_delivery}) · ${num(r.returned_units)} unit · ${esc(r.reason_label)} (${esc(r.reason_group)}) · ${usd(r.refund_usd)}</li>`).join('')}</ul>`:'<p class="ai-foot">No returns: this line counts in sold units only.</p>'}
 <h4>Other lines in ${esc(l.order_id)} (${e.order_lines.length})</h4>${e.order_lines.length?`<ul class="rec-list">${e.order_lines.map(o=>`<li><button class="rec-id" data-rec-open="${o.sale_line_id}">${o.sale_line_id}</button> ${esc(o.product_name)} · ${o.size} · ${num(o.units_sold)} sold · ${num(o.returned_units)} returned</li>`).join('')}</ul>`:'<p class="ai-foot">Single-line order.</p>'}`;}
async function openEntity(id){rec.id=id;rec.entity={loading:true};if($('rec-panel'))$('rec-panel').innerHTML=entityHtml();saveUrl();
 try{rec.entity=await rpcPublic('fashion_explore_line_v1',{p_sale_line_id:id});}catch(e){rec.entity={error:`Could not read ${id} (${e.message}). Try again.`};}
 if($('rec-panel')){$('rec-panel').innerHTML=entityHtml();renderRecTable();}}
document.addEventListener('click',e=>{
 const x=e.target.closest('[data-explore]');if(x&&data){openExplorer(x.dataset.explore);return;}
 if(e.target.closest('[data-explore-back]')){recordsBack();return;}
 if(e.target.closest('[data-rec-retry]')){rec.state='idle';rec.key='';render();return;}
 const o=e.target.closest('[data-rec-open]');if(o){openEntity(o.dataset.recOpen);$('rec-panel')?.focus();return;}
 const lk=e.target.closest('[data-rec-lookup]');if(lk){openEntity(lk.dataset.recLookup);return;}
 if(e.target.closest('[data-rec-clear]')){rec.q='';rec.only=false;rec.page=1;render();return;}
 const pg=e.target.closest('[data-rec-page]');if(pg){rec.page+=Number(pg.dataset.recPage);renderRecTable();return;}
 const dir=e.target.closest('#rec-dir');if(dir){rec.dir*=-1;dir.textContent=rec.dir<0?'↓ newest/highest first':'↑ oldest/lowest first';renderRecTable();return;}
});
document.addEventListener('input',e=>{if(e.target.id==='rec-q'){rec.q=e.target.value;rec.page=1;renderRecTable();}});
document.addEventListener('change',e=>{if(e.target.id==='rec-sort'){rec.sort=e.target.value;renderRecTable();}if(e.target.id==='rec-only'){rec.only=e.target.checked;rec.page=1;renderRecTable();}});
new MutationObserver(()=>{if(view==='records'&&$('rec-table')&&!$('rec-table').childElementCount)renderRecTable();}).observe($('content'),{childList:true});

document.addEventListener('click',e=>{if(e.target.closest('[data-price-retry]')){priceState='idle';priceData=null;render();}});

// Session 2 · Block 4 extension: share link + CSV export of the selected records. The URL already holds view, filters, drillthrough
// source and reason selection; the CSV exports every record in scope (not only the visible page) with a declared-scope header.
function recScopeText(){return [...document.querySelectorAll('.rec-chip')].map(c=>c.textContent).join(' · ');}
function recCsv(){const d=rec.data,lines=rec.from==='products',q=v=>{const t=v===null||v===undefined?'':String(v);return /[",\n]/.test(t)?`"${t.replace(/"/g,'""')}"`:t;};
 const cols=lines?['sale_line_id','order_id','order_line_number','sale_date','delivered_date','product_id','product_name','category','size','units_sold','net_unit_price_usd','list_price_usd','returned_units','refund_usd','reasons']
  :['return_id','sale_line_id','return_date','sale_date','delivered_date','days_after_delivery','reason_code','reason_label','reason_group','product_id','product_name','category','size','returned_units','refund_usd'];
 const P=recParent(),head=[`# Fashion Returns · ${lines?'sales lines (View A)':'return records (View B)'} · SYNTHETIC training data (foundation v1.1) · no customer fields`,`# Scope: ${recScopeText()}`,
  lines?`# Totals: ${d.total_rows} lines · ${d.sold} sold · ${d.returned} returned · unit return rate ${pct(d.sold?100*d.returned/d.sold:null)} (parent ${P.returned}/${P.sold})`:`# Totals: ${d.total_rows} return records · ${d.returned} returned units (parent segment ${P.returned})`,
  `# Exported ${new Date().toISOString()} · share link: ${location.href}`];
 const rows=[...d.rows].sort((a,b)=>(lines?a.sale_line_id:a.return_id).localeCompare(lines?b.sale_line_id:b.return_id));
 return [...head,cols.join(','),...rows.map(r=>cols.map(c=>q(r[c])).join(','))].join('\n')+'\n';}
window.__recCsv=recCsv;
document.addEventListener('click',async e=>{
 if(e.target.closest('[data-rec-share]')){const url=location.href;let ok=false;try{await navigator.clipboard.writeText(url);ok=true;}catch{}
  $('rec-share-msg').innerHTML=`${ok?'Link copied.':'Copy this link:'} <code>${esc(url)}</code> · opens this same scope: ${esc(recScopeText())}`;return;}
 if(e.target.closest('[data-rec-csv]')&&rec.data){if(rec.data.total_rows>rec.data.rows.length){$('rec-share-msg').textContent=`This scope has ${rec.data.total_rows} records; only ${rec.data.rows.length} can be exported. Narrow the filters.`;return;}
  const blob=new Blob([recCsv()],{type:'text/csv'}),a=document.createElement('a'),f=filters;a.href=URL.createObjectURL(blob);
  a.download=`fashion-returns_${rec.from==='products'?'lines':'returns'}_${f.start}_${f.end}_${f.category||'all'}_${f.product||'all'}_${f.size||'all'}${rec.month?'_'+rec.month:''}${rec.group?'_'+rec.group:''}.csv`;a.click();URL.revokeObjectURL(a.href);
  $('rec-share-msg').textContent=`Downloaded ${a.download} · ${rec.data.total_rows} ${rec.from==='products'?'lines':'returns'} with the scope and totals in the header.`;}
});

// Session 2 · Block 5: findings & next steps, computed from the live data (fixed full-year scope) with a link to each evidence path.
function findingsCard(){
 if(!data)return '';const all={start:MONTHS[0],end:MONTHS.at(-1),category:'',product:'',size:''},T=f=>analyze(data,{...all,...f}).totals;
 const h1=T({end:'2026-03'}),h2=T({start:'2026-04'}),tr=T({category:'Trousers'}),tp=T({category:'Tops'}),dr=T({category:'Dresses'});
 const small=data.reasons.filter(r=>r.category==='Dresses'&&r.reason_code==='SMALL').reduce((n,r)=>n+Number(r.returned),0),large=data.reasons.filter(r=>r.category==='Dresses'&&r.reason_code==='LARGE').reduce((n,r)=>n+Number(r.returned),0);
 const pp=(a,b)=>`${a-b>0?'+':''}${(a-b).toFixed(2)} pp`;
 const item=(n,t,obs,hyp,act,links)=>`<li><p class="f-title"><span>${n}</span>${t}</p><p><b>Observed:</b> ${obs}</p><p><b>Hypothesis:</b> ${hyp}</p><p><b>Next step:</b> ${act}</p><p class="f-links">${links.map(([l,h])=>`<a href="#${h}">${l} →</a>`).join('')}</p></li>`;
 return `<section class="card findings" aria-label="Findings and next steps"><p class="ai-badge">Findings & next steps · scenario observations (synthetic data) · Oct 2025–Sep 2026</p><h2>What we found, and what to do first</h2><ol>
 ${item(1,'Dresses lean “Too small” · <em>do first</em>',`fit returns in Dresses are “Too small” ${small} vs “Too large” ${large} (${pct(100*small/(small+large))} of fit returns), in all 5 sizes.`,'some dresses run small vs their size chart (customer-selected reasons, not measurements).','dress fit pilot: measure 4 dresses vs the chart, add a fit note, compare with 2 unchanged dresses; success = −2 “Too small” returns per 100 sold vs comparison; guardrail “Too large” ≤ +1 per 100.',[['Dresses reasons','view=reasons&start=2025-10&end=2026-09&category=Dresses&evidenceReason=SMALL'],[`${small} return records`,'view=records&start=2025-10&end=2026-09&category=Dresses&from=reasons&rcode=SMALL']])}
 ${item(2,'Trousers return most · <em>next</em>',`Trousers ${pct(tr.rate)} (${num(tr.returned)}/${num(tr.sold)}) vs Tops ${pct(tp.rate)} (${pp(tr.rate,tp.rate)}); Dresses ${pct(dr.rate)}. Holds in both halves and every price band.`,'something specific to trousers (fit/cut, descriptions), not price or timing.','investigate the 4 highest-rate trousers product by product.',[['Price & discount check','view=price&start=2025-10&end=2026-09'],['Trousers products & sizes','view=products&start=2025-10&end=2026-09&category=Trousers']])}
 ${item(3,'Overall easing is uncertain · <em>monitor</em>',`${pct(h1.rate)} (Oct–Mar, ${num(h1.returned)}/${num(h1.sold)}) → ${pct(h2.rate)} (Apr–Sep, ${num(h2.returned)}/${num(h2.sold)}), ${pp(h2.rate,h1.rate)}; not statistically clear (p ≈ 0.20); Trousers flat.`,'real easing or noise.','no action; keep the AI-suggestion rule and review monthly.',[['First half','view=overview&start=2025-10&end=2026-03'],['Second half','view=overview&start=2026-04&end=2026-09']])}
 </ol></section>`;}

// Session 2 · Block 5 extension: what-if for the first recommendation (dress fit pilot). Baseline = OBSERVED (live data, Oct 2025–Sep 2026);
// assumptions are editable; outputs are SCENARIO projections, never shown as observed metrics.
const PILOT=['P003','P008','P004','P002'];let wi={prevent:25,over:10,scope:'pilot'};
function wiBase(scope){const ids=scope==='pilot'?PILOT:[...new Set(data.cohorts.filter(r=>r.category==='Dresses').map(r=>r.product_id))];
 const c=data.cohorts.filter(r=>ids.includes(r.product_id)),rs=data.reasons.filter(r=>ids.includes(r.product_id));
 const sum=(a,k)=>a.reduce((n,r)=>n+Number(r[k]),0);const sold=sum(c,'sold'),ret=sum(c,'returned'),ref=c.reduce((n,r)=>n+Number(r.refunds),0);
 return {ids,sold,ret,ref,small:sum(rs.filter(r=>r.reason_code==='SMALL'),'returned'),large:sum(rs.filter(r=>r.reason_code==='LARGE'),'returned'),rate:100*ret/sold,avgRefund:ref/ret};}
function wiProject(b,prevent,over){const prevented=b.small*prevent/100,newLarge=prevented*over/100,net=prevented-newLarge,ret=b.ret-net;
 return {prevented,newLarge,net,rate:100*ret/b.sold,pp:100*ret/b.sold-b.rate,refunds:net*b.avgRefund,smallPer100:100*(b.small-prevented)/b.sold,largePer100:100*(b.large+newLarge)/b.sold};}
function whatIfCard(){if(!data)return '';return `<section class="card whatif" id="whatif" aria-label="What-if scenario">${whatIfInner()}</section>`;}
function whatIfInner(){const b=wiBase(wi.scope),p=wiProject(b,wi.prevent,wi.over),names=b.ids.map(id=>data.cohorts.find(r=>r.product_id===id)?.product_name).join(', ');
 const grid=[10,25,40].map(a=>`<tr><th scope="row">${a}% prevented</th>${[0,10,30].map(o=>{const q=wiProject(b,a,o);return `<td class="${a===wi.prevent&&o===wi.over?'sel':''}">${pct(q.rate)} <small>(${q.pp.toFixed(2)} pp · ${q.net.toFixed(1)} units)</small></td>`;}).join('')}</tr>`).join('');
 return `<p class="ai-badge">What-if · dress fit pilot · <b>SCENARIO, not observed</b></p><h2>If the fit note works, how much could change?</h2>
 <div class="wi-grid"><div class="wi-base"><h3>Observed baseline <small>(live data, Oct 2025–Sep 2026)</small></h3><p>${esc(names)}</p><dl class="rec-dl">
 <div><dt>Sold</dt><dd>${num(b.sold)} units</dd></div><div><dt>Returned</dt><dd>${num(b.ret)} → <b>${pct(b.rate)}</b></dd></div><div><dt>Too small</dt><dd>${num(b.small)} (${(100*b.small/b.sold).toFixed(2)} per 100 sold)</dd></div><div><dt>Too large</dt><dd>${num(b.large)} (${(100*b.large/b.sold).toFixed(2)} per 100 sold)</dd></div><div><dt>Avg refund</dt><dd>${usd(b.avgRefund)}</dd></div></dl></div>
 <div class="wi-inputs"><h3>Assumptions <small>(editable)</small></h3>
 <label for="wi-prevent">A · share of “Too small” returns the note prevents: <b>${wi.prevent}%</b></label><input type="range" id="wi-prevent" min="0" max="60" step="5" value="${wi.prevent}">
 <label for="wi-over">B · of those, share who over-correct and return “Too large” instead: <b>${wi.over}%</b></label><input type="range" id="wi-over" min="0" max="50" step="5" value="${wi.over}">
 <label for="wi-scope">C · scope</label><select id="wi-scope"><option value="pilot" ${wi.scope==='pilot'?'selected':''}>Pilot: 4 dresses</option><option value="all" ${wi.scope==='all'?'selected':''}>All 8 dresses (roll-out)</option></select>
 <p class="wi-formula">Prevented = Too small × A · New “Too large” = Prevented × B · Net avoided = Prevented − New “Too large” · Projected rate = (Returned − Net avoided) ÷ Sold</p></div>
 <div class="wi-out"><h3>Projected outcome <small>(scenario)</small></h3><p class="wi-big">${pct(p.rate)} <small>vs ${pct(b.rate)} observed · ${p.pp.toFixed(2)} pp</small></p>
 <p>${p.net.toFixed(1)} fewer returned units a year · ≈ ${usd(p.refunds)} fewer refunds</p><p>“Too small” ${p.smallPer100.toFixed(2)} per 100 · “Too large” ${p.largePer100.toFixed(2)} per 100 <span class="${p.largePer100-100*b.large/b.sold>1?'ai-warn':'ai-ok'}">(guardrail +1.0: ${(p.largePer100-100*b.large/b.sold).toFixed(2)})</span></p></div></div>
 <h3>Sensitivity <small>(projected unit return rate · change · net units avoided)</small></h3><div class="table-scroll" tabindex="0" role="region" aria-label="Sensitivity table"><table class="price-table"><thead><tr><th></th><th>B = 0% over-correct</th><th>B = 10%</th><th>B = 30%</th></tr></thead><tbody>${grid}</tbody></table></div>
 <p class="ai-foot">Before acting we need real evidence: garment measurements vs the size chart, and the pilot's own “Too small” returns per 100 sold vs the comparison dresses once their 30-day windows close. These projections are arithmetic on assumptions, not forecasts.</p>`;}
document.addEventListener('input',e=>{if(['wi-prevent','wi-over'].includes(e.target.id)){wi[e.target.id==='wi-prevent'?'prevent':'over']=Number(e.target.value);const f=document.activeElement.id;$('whatif').innerHTML=whatIfInner();$(f)?.focus();}});
document.addEventListener('change',e=>{if(e.target.id==='wi-scope'){wi.scope=e.target.value;$('whatif').innerHTML=whatIfInner();$('wi-scope').focus();}});
window.__wi={wiBase,wiProject};
