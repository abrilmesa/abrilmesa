// Week 4 "AI proposes, you approve": rule check + Groq proposal (check), human decision (decide), approval log (history).
let service;
module.exports=async function handler(req,res){
 res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const reply=(status,body)=>{res.statusCode=status;res.end(JSON.stringify(body));};
 try{
  if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405,{state:'rejected',message:'Use POST.'});}
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return reply(403,{state:'rejected',message:'Origin not allowed.'});
  if(!(req.headers['content-type']||'').startsWith('application/json'))return reply(415,{state:'rejected',message:'Use application/json.'});
  let raw;if(req.body!==undefined)raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);else{let chunks=[],n=0;for await(const chunk of req){n+=chunk.length;if(n>32768)return reply(413,{state:'rejected',message:'Request too large.'});chunks.push(chunk);}raw=Buffer.concat(chunks).toString('utf8');}
  let body;try{body=JSON.parse(raw);}catch{return reply(400,{state:'rejected',message:'Invalid JSON.'});}
  if(!service){
   const {createSuggestService}=await import('../server-lib/fashion-suggest.mjs');
   const [{createTrelloService},{createConnectionService},{createGitHubService}]=await Promise.all([import('../server-lib/fashion-trello.mjs'),import('../server-lib/fashion-email-connection.mjs'),import('../server-lib/fashion-github.mjs')]);
   service=createSuggestService({services:{trello:()=>createTrelloService(),email:()=>createConnectionService(),github:()=>createGitHubService()}});
  }
  const op=body&&body.operation;
  const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'anon').split(',')[0].trim();
  const r=op==='check'?await service.check(body,ip):op==='decide'?await service.decide(body,req.headers.authorization,require('../server-lib/lab-auth.js').actorFor(req)):op==='history'?await service.history(req.headers.authorization):{status:400,body:{state:'rejected',message:'Unknown operation.'}};
  return reply(r.status,r.body);
 }catch{return reply(503,{state:'unavailable',message:'AI suggestions are unavailable. Nothing was run.'});}
};
