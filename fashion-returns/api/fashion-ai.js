// Week 4 "Explain with AI": the server recomputes the figures and asks Groq to explain them (key stays on the server).
let service;
module.exports=async function handler(req,res){
 res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const reply=(status,body)=>{res.statusCode=status;res.end(JSON.stringify(body));};
 try{
  const {createAiService}=await import('../server-lib/fashion-ai.mjs');
  const runClaude=async prompt=>{const {execFile}=await import('node:child_process');return new Promise((ok,fail)=>execFile(process.env.CLAUDE_BIN||'claude',['-p',prompt,'--output-format','text'],{timeout:90000,maxBuffer:1e6},(err,out)=>err?fail(err):ok(out)));};
  service??=createAiService({runClaude});
  if(req.method==='GET')return reply(200,service.status());
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return reply(405,{state:'rejected',message:'Use GET or POST.'});}
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return reply(403,{state:'rejected',message:'Origin not allowed.'});
  if(!(req.headers['content-type']||'').startsWith('application/json'))return reply(415,{state:'rejected',message:'Use application/json.'});
  let raw;if(req.body!==undefined)raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);else{let chunks=[],n=0;for await(const chunk of req){n+=chunk.length;if(n>16384)return reply(413,{state:'rejected',message:'Request too large.'});chunks.push(chunk);}raw=Buffer.concat(chunks).toString('utf8');}
  if(Buffer.byteLength(raw)>16384)return reply(413,{state:'rejected',message:'Request too large.'});
  let body;try{body=JSON.parse(raw);}catch{return reply(400,{state:'rejected',message:'Invalid JSON.'});}
  const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'anon').split(',')[0].trim();const r=body&&body.operation==='chat'?await service.chat(body,ip):await service.explain(body,ip);return reply(r.status,r.body);
 }catch{return reply(503,{state:'unavailable',message:'The AI service is unavailable. The dashboard figures are unaffected.'});}
};
