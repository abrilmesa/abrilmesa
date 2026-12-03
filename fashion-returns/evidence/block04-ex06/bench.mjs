// Times fashion_explore_lines_v1 from this Mac (same HTTP call the app makes). 1 warm-up + 5 timed runs per scope.
const U='https://ssrrxhwxgjrpminymyvs.supabase.co/rest/v1/rpc/fashion_explore_lines_v1',H={apikey:'sb_publishable_FDezMvcf32vE4d5qP3-cow_rQkbv-c3','Content-Type':'application/json'};
const scopes=[['All data (6,229 lines)',{p_start:'2025-10',p_end:'2026-09'}],['Trousers (2,080 lines)',{p_start:'2025-10',p_end:'2026-09',p_category:'Trousers'}],['Cropped Trousers XL (40 lines)',{p_start:'2025-10',p_end:'2026-09',p_category:'Trousers',p_product:'P012',p_size:'XL'}]];
const out={};
for(const [name,args] of scopes){const t=[];let last;for(let i=0;i<6;i++){const s=performance.now();const r=await fetch(U,{method:'POST',headers:H,body:JSON.stringify(args)});last=await r.json();const ms=performance.now()-s;if(i>0)t.push(ms);if(!r.ok){console.log(name,'HTTP',r.status,JSON.stringify(last).slice(0,120));break;}}
 t.sort((a,b)=>a-b);out[name]={median_ms:Math.round(t[2]),min:Math.round(t[0]),max:Math.round(t[4]),total_rows:last.total_rows,sold:last.sold,returned:last.returned,rows_returned:last.rows?.length,bytes:JSON.stringify(last).length,
  checksum:last.rows?last.rows.reduce((h,r)=>h+r.sale_line_id+'|'+(r.reasons||'')+';',''):''};
 out[name].checksum=require_hash(out[name].checksum);console.log(name,JSON.stringify(out[name]));}
function require_hash(s){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return h;}
console.log(JSON.stringify(out));
