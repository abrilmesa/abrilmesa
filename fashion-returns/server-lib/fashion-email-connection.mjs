// Server-only email path (Week 3 Exercise 1): read-only inspect, one reviewed send, and provider readback.
// RESEND_API_KEY, LAB_EMAIL_TO and LAB_ACCESS_KEY live only in Vercel. The browser never chooses the recipient.
import {timingSafeEqual} from 'node:crypto';
import {resendConfigFromEnv,validateResendDestination,createResendEmail,verifyResendEmail} from './resend-email.mjs';
const requestPattern=/^fr-email-[a-f0-9-]{36}$/,recordPattern=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
export function createConnectionService({env=process.env,fetchImpl=fetch}={}){
 const config=resendConfigFromEnv(env),phrase=env.LAB_ACCESS_KEY;
 const missing=()=>['RESEND_API_KEY','LAB_EMAIL_TO','LAB_ACCESS_KEY'].filter(k=>!env[k]);
 const ready=()=>validateResendDestination(config)&&typeof phrase==='string'&&phrase.length>=32&&phrase.length<=256;
 const publicStatus=()=>({state:ready()?'configured':'not_configured',configured:ready(),missing:missing(),sender:'onboarding@resend.dev',providerVerified:false,sendEnabled:ready(),message:ready()?'Server settings are present. Enter your lab access phrase to perform a read-only provider check. No email has been sent.':`Missing or invalid server settings: ${missing().length?missing().join(', '):'check RESEND_API_KEY, LAB_EMAIL_TO and LAB_ACCESS_KEY formats'}. No email has been sent.`});
 const authorized=a=>{const s=typeof a==='string'&&a.startsWith('Bearer ')?a.slice(7):'';return Buffer.byteLength(s)===Buffer.byteLength(phrase)&&timingSafeEqual(Buffer.from(s),Buffer.from(phrase));};
 const guard=a=>!ready()?{status:503,body:publicStatus()}:!authorized(a)?{status:401,body:{state:'unauthorized',message:'Enter the correct lab access phrase. No provider request was made.'}}:null;
 const action=b=>{const keys=['operation','request_id','record_id','title','body',...(b&&b.operation==='verify'?['email_id']:[])];
  if(!b||Object.keys(b).sort().join()!==keys.sort().join()||!requestPattern.test(b.request_id||'')||!recordPattern.test(b.record_id||'')||typeof b.title!=='string'||typeof b.body!=='string'||!b.title.trim()||b.title.length>200||/[\r\n]/.test(b.title)||!b.body.trim()||b.body.length>6000)return null;
  return {requestId:b.request_id,recordId:b.record_id,title:b.title,body:b.body};};
 return {status:publicStatus,
  async inspect(body,authorization){
   if(!body||Object.keys(body).length!==1||body.operation!=='inspect')return {status:400,body:{state:'rejected',message:'Invalid operation. No email was sent.'}};
   const g=guard(authorization);if(g)return g;
   try{
    const response=await fetchImpl('https://api.resend.com/domains',{method:'GET',headers:{Authorization:`Bearer ${config.apiKey}`,Accept:'application/json'},signal:AbortSignal.timeout(10000),redirect:'error'});
    if(!response.ok)return {status:502,body:{state:'provider_rejected',providerHttpStatus:response.status,message:'Resend did not accept the read-only check. Check the key and Full access permission in your own server settings. No email was sent.'}};
    const result=await response.json();
    if(!Array.isArray(result.data))throw Error('Unexpected provider response');
    return {status:200,body:{state:'connection_verified',sender:'onboarding@resend.dev',permittedRecipient:config.to,checkedAt:new Date().toISOString(),providerVerified:true,sendEnabled:true,message:'Resend accepted a read-only API request. The only recipient is LAB_EMAIL_TO (fixed on the server). No email has been sent.'}};
   }catch{return {status:502,body:{state:'unavailable',message:'The read-only provider check could not be completed. No email was sent. Check the connection before trying again.'}};}
  },
  async send(body,authorization){
   const g=guard(authorization);if(g)return g;
   const a=action(body);if(!a||body.operation!=='send')return {status:400,body:{state:'rejected',message:'Invalid email request. No email was sent.'}};
   // One POST with a stable Idempotency-Key (24h at Resend): replaying the same request cannot send a second email. No automatic retry.
   const r=await createResendEmail(config,a,{fetchImpl});
   const code={accepted:201,rejected:502,invalid:400,unknown:502}[r.state]||502;
   return {status:code,body:{...r,sender:'onboarding@resend.dev',recipient:config.to,sentAt:r.state==='accepted'?new Date().toISOString():null,
    message:r.state==='accepted'?'Resend accepted the email. Acceptance is not inbox delivery: check the provider readback and your inbox.':r.state==='unknown'?'The result is uncertain. Check Resend Logs and your inbox before trying again; do not resend blindly.':'Resend rejected the request. No email was sent.'}};
  },
  // Read-only lookup by email ID (works after a page reload): field-by-field comparison, no content is re-sent.
  async lookup(body,authorization){
   const g=guard(authorization);if(g)return g;
   if(!body||Object.keys(body).sort().join()!=='email_id,operation,request_id'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(body.email_id||'')||!requestPattern.test(body.request_id||''))return {status:400,body:{state:'rejected',message:'Enter a valid email ID and request ID.'}};
   try{
    const r=await fetchImpl(`https://api.resend.com/emails/${body.email_id}`,{method:'GET',headers:{Authorization:`Bearer ${config.apiKey}`,Accept:'application/json'},signal:AbortSignal.timeout(10000),redirect:'error'});
    if(!r.ok)return {status:502,body:{state:'not_found',providerHttpStatus:r.status,message:`Resend did not return this email (HTTP ${r.status}).`}};
    const e=await r.json(),none=v=>v==null||(Array.isArray(v)&&!v.length);
    const checks={idMatches:e.id===body.email_id,senderIsLabSender:e.from==='onboarding@resend.dev',singleRecipientIsLabEmailTo:Array.isArray(e.to)&&e.to.length===1&&String(e.to[0]).toLowerCase()===config.to.toLowerCase(),noCcOrBcc:none(e.cc)&&none(e.bcc),requestMarkerInBody:typeof e.text==='string'&&e.text.includes(`[ie-lab-action:${body.request_id}]`)};
    const all=Object.values(checks).every(Boolean);
    return {status:200,body:{state:all?'matched':'mismatch',checks,subject:e.subject,createdAt:e.created_at,lastEvent:e.last_event,ccType:e.cc===null?'null':Array.isArray(e.cc)?'array':typeof e.cc,checkedAt:new Date().toISOString(),
     message:all?`Resend returned this email: sender, single recipient (LAB_EMAIL_TO), no cc/bcc and the request marker all match. Provider status: ${e.last_event}.`:'Some checks did not match; see the fields below.'}};
   }catch{return {status:502,body:{state:'unavailable',message:'The lookup could not be completed.'}};}
  },
  async verify(body,authorization){
   const g=guard(authorization);if(g)return g;
   const a=action(body);if(!a||body.operation!=='verify')return {status:400,body:{state:'rejected',message:'Invalid readback request.'}};
   const r=await verifyResendEmail(config,a,body.email_id,{fetchImpl});
   return {status:r.state==='matched'?200:r.state==='invalid'?400:502,body:{...r,checkedAt:new Date().toISOString(),
    code:r.code||null,message:r.state==='matched'?`Resend returned the same sender, single recipient, subject and body. Provider status: ${r.deliveryState}. Inbox receipt still needs a manual check.`:`Readback did not confirm the email (${r.code||r.state}${r.httpStatus?`, HTTP ${r.httpStatus}`:''}). Do not resend; use “Check a sent email by ID”.`}};
  }};
}
