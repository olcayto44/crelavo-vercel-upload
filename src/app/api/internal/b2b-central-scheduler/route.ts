import {readResendUsage,usageAllowsBatch} from "@/lib/b2b-resend-usage";
import {randomUUID} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {schedulerAuthorized,schedulerProduction,schedulerPlan,SCHEDULER_HEADER} from "@/lib/b2b-central-scheduler";
import {GET as businessWorker} from "../b2b-email/route";
import {GET as spaceWorker} from "../b2b-space-email/route";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=150;
const json=(body:Record<string,unknown>,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(req:Request){
 if(!schedulerAuthorized(req))return json({ok:false},401);
 if(!schedulerProduction(req))return json({ok:false},403);
 if(process.env.B2B_CENTRAL_SCHEDULER_ENABLED!=="true"||process.env.B2B_SHARED_CAPACITY_ENABLED!=="true")return json({skipped:"disabled"});
 if(process.env.B2B_EMAIL_ENABLED!=="true"&&process.env.B2B_SPACE_EMAIL_ENABLED!=="true")return json({skipped:"senders_disabled"});
 const token=randomUUID();
 let db:ReturnType<typeof supabaseAdmin>|undefined,acquired=false;
 try{
  db=supabaseAdmin();
  const lease=await db.rpc("b2b_central_scheduler_acquire",{p_token:token});
  if(lease.error)throw lease.error;
  if(lease.data!==true)return json({skipped:"lease_or_database_disabled"});
  acquired=true;
  const result=await db.rpc("b2b_growth_schedule_snapshot");
  if(result.error)throw result.error;
  const plan=schedulerPlan(result.data);
  const jobs=[{name:"business",enabled:plan.business&&process.env.B2B_EMAIL_ENABLED==="true",run:businessWorker,path:"b2b-email"},
  {name:"space",enabled:plan.space&&process.env.B2B_SPACE_EMAIL_ENABLED==="true",run:spaceWorker,path:"b2b-space-email"}];
  const ran:string[]=[];
  // No parallel provider bursts or automatic retries. A failed/ambiguous outcome
  // stops the tick; existing worker reservations/consent are still authoritative.
  for(const job of jobs){
   if(!job.enabled)continue;
   const guard=await db.rpc("b2b_central_scheduler_lease_valid",{p_token:token});
   if(guard.error||guard.data!==true)return json({ok:false,ran},503);
   const limit=await db.from("b2b_growth_capacity_policy").select("transactional_reserve").eq("singleton",true).maybeSingle();
   if(limit.error||!limit.data)return json({ok:false,ran,reason:"quota_policy_unconfirmed"},503);
   const usage=await readResendUsage(process.env.RESEND_B2B_READ_API_KEY||process.env.RESEND_API_KEY);
   if(!usageAllowsBatch(usage,job.name==="business"?10:3,limit.data.transactional_reserve))return json({ok:false,ran,reason:"provider_quota_unconfirmed_or_low"},503);
   const workerReq=new Request(new URL("/api/internal/"+job.path,req.url),{headers:{authorization:req.headers.get("authorization")!,[SCHEDULER_HEADER]:token}});
   const response=await job.run(workerReq);
   ran.push(job.name);
   if(!response.ok)return json({ok:false,ran},503);
  }
  return json({ok:true,openMarkets:plan.openMarkets,ran});
 }catch{return json({ok:false},503);}
 finally{
  if(acquired&&db){try{await db.rpc("b2b_central_scheduler_release",{p_token:token});}catch{/* Expiry recovers a crashed tick; never retry dispatch. */}}
 }
}

