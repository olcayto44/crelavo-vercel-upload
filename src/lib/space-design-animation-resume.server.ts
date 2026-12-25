import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {pollSpaceAnimation} from "./space-design-poyo-dispatch.server";
export async function resumeSpaceAnimationsOnce(){
 if(process.env.SPACE_DESIGN_WORKER_ENABLED!=="true")return {state:"disabled",jobs:[]};
 const key=process.env.POYO_API_KEY;
 if(!key)throw Error("provider_missing");
 const db=supabaseAdmin();
 const rows=await db.from("space_design_jobs").select("id,user_id,state").eq("action","animation").in("state",["claimed","reconcile_required"]).order("updated_at",{ascending:true}).limit(10);
 if(rows.error)throw Error("animation_queue_unavailable");
 const jobs=[];
 for(const job of rows.data||[]){
 try{
 const status=await pollSpaceAnimation(job.user_id,job.id,key);
 const saved=await db.rpc("space_design_animation_observe",{p_user:job.user_id,p_job:job.id,p_state:status.providerState,p_receipt:status.receiptSha,p_credits:status.reportedCredits});
 if(saved.error)throw Error("observation_unconfirmed");
 jobs.push({jobId:job.id,state:status.providerState});
 }catch{jobs.push({jobId:job.id,state:"reconcile_required"});}
 }
 return {state:"polled",jobs};
}
// Never resubmits or captures credits. Terminal observations are handed to settlement.
