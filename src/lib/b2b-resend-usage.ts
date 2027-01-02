// Server-side read only. No provider mutation or secret in returned evidence.
type Window={used:number;limit:number|null;resetsAt:string|null};
export type ResendUsage={daily:Window;monthly:Window;contacts:{used:number;limit:number|null}};
const integer=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0;
const isLimit=(x:unknown):x is number|null=>x===null||integer(x);
function windowValue(x:any,now:number):Window{
 if(!x||!integer(x.used)||!isLimit(x.limit)||!integer(x.sent)||!integer(x.received)||x.sent+x.received!==x.used)throw Error("Invalid usage window");
 const resetsAt=x.resets_at;
 if((resetsAt!==null&&typeof resetsAt!=="string")||(x.limit!==null&&(typeof resetsAt!=="string"||!(Date.parse(resetsAt)>now))))throw Error("Invalid usage reset");
 return {used:x.used,limit:x.limit,resetsAt};
}
export function parseResendUsage(value:any,now=Date.now()):ResendUsage{
 if(value?.object!=="usage"||!integer(value.contacts?.used)||!isLimit(value.contacts?.limit))throw Error("Invalid usage snapshot");
 return {daily:windowValue(value.emails?.daily,now),monthly:windowValue(value.emails?.monthly,now),contacts:{used:value.contacts.used,limit:value.contacts.limit}};
}
export async function readResendUsage(key:string|undefined|null,request:typeof fetch=fetch):Promise<ResendUsage|null>{
 if(!key?.trim())return null;
 try{
  const r=await request("https://api.resend.com/usage",{method:"GET",headers:{Authorization:"Bearer "+key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4000)});
  return r.ok?parseResendUsage(await r.json()):null;
 }catch{return null}
}
export function usageAllowsBatch(usage:ResendUsage|null,batch:number,reserve:number){
 if(!usage||!integer(batch)||batch<1||batch>10||!integer(reserve)||reserve<1)return false;
 const remaining=(window:Window)=>window.limit===null?Infinity:Math.max(0,window.limit-window.used);
 // Conservatively protect the transactional reserve for an entire 31-day cycle.
 return remaining(usage.daily)>=reserve+batch&&remaining(usage.monthly)>=reserve*31+batch;
}
