import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {storeSpaceArtifact} from "./space-design-storage.server";
import {assessSpaceGeometry,type SpaceGeometryReview} from "./space-design-quality";
import {createHash} from "node:crypto";
type Job={userId:string;jobId:string;requestHash:string};
type Result={bytes:Buffer;original:Buffer;design:Buffer;review:SpaceGeometryReview};
export async function processSpaceJob(job:Job,produce:()=>Promise<Result>){
 const db=supabaseAdmin();
 const transition=async(action:string,sha?:string)=>{
 const {data,error}=await db.rpc("space_design_wallet_transition",{p_user:job.userId,p_job:job.jobId,p_action:action,p_hash:job.requestHash,...(sha?{p_sha:sha}:{})});
 if(error)throw Error("wallet_"+action+"_failed");
 return data;
 };
 const claimed=await transition("claim");
 if(claimed?.state!=="claimed"||claimed?.idempotent)throw Error("claim_not_acquired");
 try{
 const result=await produce();
 const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
 if(!assessSpaceGeometry(result.review,hash(result.original),hash(result.design)).approved)throw Error("geometry_rejected");
 // Only a trusted internal producer may provide output and review. No customer input here.
 const {data,error}=await db.from("space_design_jobs").update({quality_approved:true}).eq("id",job.jobId).eq("user_id",job.userId).eq("request_hash",job.requestHash).eq("state","claimed").select("id").single();
 if(error||!data)throw Error("quality_record_failed");
 const artifact=await storeSpaceArtifact(job.userId,job.jobId,result.bytes);
 const captured=await transition("capture",artifact.sha);
 if(captured?.state!=="captured")throw Error("capture_unconfirmed");
 const published=await db.rpc("space_design_publish_bound_output",{p_user:job.userId,p_job:job.jobId});
 return {state:"captured",assetId:artifact.sha,projectPublished:!published.error};
 }catch{
 // A provider call or capture may have succeeded despite a lost response.
 // Never automatically refund ambiguous work; reconcile authoritative records.
 try{await transition("reconcile");}catch{/* durable job remains for reconciliation */}
 throw Error("space_job_requires_reconciliation");
 }
}
// Not a queue consumer. Requires reviewed RPC grants, trusted producers and reconciliation worker.
