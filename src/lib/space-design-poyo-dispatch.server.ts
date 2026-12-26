import "server-only";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {readPoyoCreated,readPoyoStatus,poyoStatusUrl,requirePoyoCommercialActivation,type preparePoyoMagi} from "./model-poyo-task-contract";
const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
export async function submitSpaceAnimation(userId:string,jobId:string,request:ReturnType<typeof preparePoyoMagi>,apiKey:string){
 if(process.env.SPACE_DESIGN_WORKER_ENABLED!=="true")throw Error("worker_disabled");
 requirePoyoCommercialActivation();
 if(request.url!=="https://api.poyo.ai/api/generate/submit"||request.body.model!=="magi-2"||!apiKey)throw Error("invalid_provider_request");
 const db=supabaseAdmin(),body=JSON.stringify(request.body),hash=sha(body);
 const intent=await db.rpc("space_design_animation_intent",{p_user:userId,p_job:jobId,p_payload:hash});
 if(intent.error||intent.data!==true)throw Error("submission_intent_conflict_reconcile");
 const response=await fetch(request.url,{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body,redirect:"error",signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error("provider_submission_requires_reconciliation");
 const raw=await response.text();
 if(raw.length>100000)throw Error("provider_receipt_too_large");
 const taskId=readPoyoCreated(JSON.parse(raw));
 const receipt=await db.rpc("space_design_animation_receipt",{p_user:userId,p_job:jobId,p_payload:hash,p_task:taskId,p_receipt:sha(raw)});
 if(receipt.error)throw Error("provider_receipt_requires_reconciliation");
 return {taskId};
}
export async function pollSpaceAnimation(userId:string,jobId:string,apiKey:string){
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("id").eq("id",jobId).eq("user_id",userId).eq("action","animation").in("state",["claimed","reconcile_required"]).single();
 if(job.error||!job.data||!apiKey)throw Error("animation_scope_denied");
 const task=await db.from("space_design_animation_tasks").select("provider_task_id").eq("job_id",jobId).single();
 const id=task.data?.provider_task_id;
 if(task.error||!id)throw Error("provider_task_missing");
 const response=await fetch(poyoStatusUrl(id),{headers:{Authorization:"Bearer "+apiKey},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error("provider_status_unavailable");
 const raw=await response.text();
 if(raw.length>100000)throw Error("provider_status_too_large");
 return {...readPoyoStatus(JSON.parse(raw),id),receiptSha:sha(raw)};
}
// Submission remains fail-closed until commercial entitlement, rate and media staging are verified.
