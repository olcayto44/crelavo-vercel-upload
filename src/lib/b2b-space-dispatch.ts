// Provider checks are deliberately fail-closed, with no automatic resend.
export const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
const mailbox=(v:unknown):v is string=>typeof v==="string"&&v===v.trim().toLowerCase()&&/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(v)&&v.length<=254;
const api="https://api.resend.com";
type Fetcher=typeof fetch;
async function get(path:string,key:string,request:Fetcher){
 const r=await request(api+path,{headers:{Authorization:"Bearer "+key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4000)});
 if(!r.ok)throw Error("Provider check unavailable");
 return r.json();
}
function list(r:any){
 if(r?.object!=="list"||r.has_more!==false||!Array.isArray(r.data))throw Error("Incomplete provider list");
 return r.data as any[];
}
export async function readSpaceSuppressions(key:string,request:Fetcher=fetch){
 const rows=list(await get("/suppressions?limit=100",key,request));
 const excluded=new Set<string>();
 for(const row of rows){
  if(!mailbox(row?.email))throw Error("Invalid suppression");
  excluded.add(row.email);
 }
 return excluded;
}
export async function spaceProviderConsent(email:string,topic:string,key:string,request:Fetcher=fetch){
 if(!mailbox(email)||!uuid(topic))return false;
 const path="/contacts/"+encodeURIComponent(email);
 const contact=await get(path,key,request);
 if(contact?.object!=="contact"||contact.email!==email||contact.unsubscribed!==false)return false;
 const topics=list(await get(path+"/topics",key,request));
 const match=topics.filter(t=>t?.id===topic);
 return match.length===1&&match[0].subscription==="opt_in";
}
export type SpaceMail={recipient:string;mail_subject:string;mail_body:string;token:string};
export function validSpaceMail(m:any):m is SpaceMail{
 return !!m&&mailbox(m.recipient)&&uuid(m.token)&&typeof m.mail_subject==="string"&&m.mail_subject.trim().length>0&&m.mail_subject.length<=200&&!/[\r\n]/.test(m.mail_subject)&&typeof m.mail_body==="string"&&m.mail_body.trim().length>0&&m.mail_body.length<=20000;
}
export async function sendSpaceMail(job:string,mail:SpaceMail,from:string,key:string,request:Fetcher=fetch){
 if(!uuid(job)||!validSpaceMail(mail)||!/^space@crelavo\.com$/.test(from))throw Error("Invalid dispatch");
 const url="https://www.crelavo.com/api/b2b/space-unsubscribe?token="+mail.token;
 const r=await request(api+"/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(5000),headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"space-"+job},body:JSON.stringify({
 from,to:[mail.recipient],subject:mail.mail_subject,text:mail.mail_body+"\n\nCrelavo Space Design · Unsubscribe / Abonelikten çık: "+url,
 headers:{"List-Unsubscribe":"<"+url+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}
 })});
 if(!r.ok)return null;
 const data=await r.json();
 return uuid(data?.id)?data.id:null;
}
