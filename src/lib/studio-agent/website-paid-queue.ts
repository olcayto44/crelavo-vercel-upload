import {z} from "zod";
export const queueJobSchema=z.object({production_id:z.string().uuid(),user_id:z.string().uuid(),plan_hash:z.string().regex(/^[a-f0-9]{64}$/),credits:z.number().int().positive().max(100000),state:z.enum(["queued","waiting_credits"]),expires_at:z.string(),updated_at:z.string()});
export type QueueJob=z.infer<typeof queueJobSchema>;
type Result={status:number;payload:Record<string,unknown>};
type Next="waiting_credits"|"ready"|"review"|"expired";
type Deps={loadNext:()=>Promise<unknown>;claim:(job:QueueJob)=>Promise<boolean>;finish:(job:QueueJob,state:Next)=>Promise<boolean>;execute:(raw:{productionId:string;planHash:string},user:{id:string})=>Promise<Result>;now?:()=>number};
// No retry once a provider outcome could be uncertain. The paid coordinator
// independently validates current owner, approval, tariff and atomic credit hold.
export async function runWebsitePaidQueueOnce(d:Deps){
 const raw=await d.loadNext();if(raw===null)return {state:"idle"};
 const parsed=queueJobSchema.safeParse(raw);if(!parsed.success)throw Error("queue_record_invalid");
 const job=parsed.data,expires=Date.parse(job.expires_at),now=(d.now??Date.now)();
 if(!Number.isFinite(expires)||!Number.isFinite(Date.parse(job.updated_at)))throw Error("queue_date_invalid");
 if(!await d.claim(job))return {state:"claim_conflict"};
 let state:Next="review";
 if(expires<=now)state="expired";
 else{
  try{
   const result=await d.execute({productionId:job.production_id,planHash:job.plan_hash},{id:job.user_id});
   const p=result.payload;
   if(result.status===200&&p.ok===true&&p.productionId===job.production_id&&((p.state==="ready"&&p.charged===job.credits)||(p.state==="already_ready"&&p.charged===0)))state="ready";
   // Only the paid coordinator's explicit pre-provider insufficient-credit response permits a later attempt.
   else if(result.status===402&&p.ok===false&&p.code==="insufficient_credits"&&p.productionStarted===false)state="waiting_credits";
  }catch{/* leave outcome for reconciliation */}
 }
 if(!await d.finish(job,state))throw Error("queue_result_unconfirmed");
 return {state};
}
export function websitePaidQueueEnabled(env:NodeJS.ProcessEnv=process.env){
 return env.VERCEL_ENV==="production"&&env.STUDIO_V2_WEBSITE_PAID_QUEUE_ENABLED==="true"&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"&&!!env.CRON_SECRET?.trim();
}
