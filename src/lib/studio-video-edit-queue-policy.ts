// Read-only queue planning. No wallet writes, provider calls or lease acquisition.
import {z} from "zod";
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
const positive=z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const reservation=z.object({id:uuid,user_id:uuid,project_id:uuid,state:z.string(),operation:z.string(),target:z.string().nullable(),estimated_micro_usd:positive,created_at:z.string()});
const attempt=z.object({reservation_id:uuid,request_hash:hash,state:z.string(),provider_task_id:uuid.nullable()});
const release=z.object({reservation_id:uuid,request_hash:hash,max_micro_usd:positive,expires_at:z.string()});
export function planVideoEditQueue(raw:unknown,owner:string,nowMs=Date.now()){
 uuid.parse(owner);if(!Number.isSafeInteger(nowMs)||nowMs<0)throw Error("Invalid queue clock");
 const data=z.array(z.strictObject({reservation,attempt:attempt.nullable(),release:release.nullable()})).max(20).parse(raw);
 const seen=new Set<string>();
 const jobs=data.map(({reservation:r,attempt:a,release:l})=>{
  if(r.user_id!==owner||seen.has(r.id)||a&&a.reservation_id!==r.id||l&&l.reservation_id!==r.id)throw Error("Queue scope mismatch");
  seen.add(r.id);
  const created=Date.parse(r.created_at);if(!Number.isFinite(created)||created>nowMs)throw Error("Queue timestamp invalid");
  let action:"terminal"|"manual_review"|"poll_original"|"await_release"|"await_explicit_submit"="manual_review";
  if(["settled","refunded","cancelled"].includes(r.state))action="terminal";
  else if(r.state==="reserved"&&r.operation==="upscale"&&["1080p","2k","4k"].includes(r.target||"")){
   if(a){
    // A claimed or ambiguous attempt is never resubmitted automatically.
    if(a.provider_task_id&&["submitted","processing","completed_review","failed_review"].includes(a.state))action="poll_original";
   }else if(!l||!Number.isFinite(Date.parse(l.expires_at))||Date.parse(l.expires_at)<=nowMs||l.max_micro_usd<r.estimated_micro_usd)action="await_release";
   else action="await_explicit_submit";
  }
  return {id:r.id,action,createdAtMs:created,mayAutoSubmit:false as const};
 }).sort((a,b)=>a.createdAtMs-b.createdAtMs||a.id.localeCompare(b.id));
 return {jobs,nextOriginalPoll:jobs.find(j=>j.action==="poll_original")?.id??null,dispatchEnabled:false as const,walletWrites:false as const};
}
