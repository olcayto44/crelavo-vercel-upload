import {z} from "zod";
const row=z.object({production_id:z.string().uuid(),operation:z.string().regex(/^(text-[12]|image-[a-z][a-z0-9-]{0,48})$/),state:z.enum(["claimed","metered","uncertain"]),ceiling_micro_usd:z.number().int().min(1).max(50000),estimated_micro_usd:z.number().int().positive().nullable(),provider_request_id:z.string().regex(/^[A-Za-z0-9_-]{8,200}$/).nullable()});
export function summarizeWebsiteUsage(raw:unknown,expectedCount:number|null){
 if(!Array.isArray(raw)||expectedCount===null||raw.length!==expectedCount||!Number.isSafeInteger(expectedCount)||expectedCount<0)return null;
 const parsed=z.array(row).safeParse(raw);if(!parsed.success)return null;
 const ids=new Set<string>(),ops=new Set<string>(),jobs=new Set<string>();let estimate=0,unconfirmedCeiling=0,metered=0,unconfirmed=0;
 for(const r of parsed.data){
  const key=r.production_id+":"+r.operation;if(ops.has(key))return null;ops.add(key);jobs.add(r.production_id);
  if(r.state==="metered"){if(r.estimated_micro_usd===null||r.estimated_micro_usd>r.ceiling_micro_usd||!r.provider_request_id||ids.has(r.provider_request_id))return null;ids.add(r.provider_request_id);estimate+=r.estimated_micro_usd;metered++;}
  else{if(r.estimated_micro_usd!==null||r.provider_request_id!==null)return null;unconfirmedCeiling+=r.ceiling_micro_usd;unconfirmed++;}
 }
 return {jobs:jobs.size,metered,unconfirmed,estimatedMicroUSD:estimate,unconfirmedCeilingMicroUSD:unconfirmedCeiling,actualMicroUSD:null,netProfitMicroUSD:null};
}
