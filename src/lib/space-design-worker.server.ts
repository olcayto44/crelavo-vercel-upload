import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {storeSpaceArtifact} from "./space-design-storage.server";
import {assessSpaceGeometry,type SpaceGeometryReview} from "./space-design-quality";
import {createHash} from "node:crypto";
type Job={userId:string;jobId:string;requestHash:string;leaseToken:string};
type Result={bytes:Buffer;original:Buffer;design:Buffer;review:SpaceGeometryReview};
export async function processSpaceJob(job:Job,produce:()=>Promise<Result>){
 const db=supabaseAdmin();
 const scope={p_user:job.userId,p_job:job.jobId,p_hash:job.requestHash,p_token:job.leaseToken};
 const lease=await db.rpc("space_design_claim_leased",{p_user:job.userId,p_job:job.jobId,p_hash:job.requestHash,p_token:job.leaseToken});
 if(lease.error)throw Error("lease_claim_failed");
 const claimed=lease.data;
 if(claimed?.state!=="claimed"||claimed?.idempotent)throw Error("claim_not_acquired");
 try{
 const result=await produce();
 const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
 if(!assessSpaceGeometry(result.review,hash(result.original),hash(result.design)).approved)throw Error("geometry_rejected");
 // Only a trusted internal producer may provide output and review. No customer input here.
 const {error}=await db.rpc("space_design_record_leased_quality",{...scope,p_artifact:hash(result.bytes),p_original:hash(result.original),p_design:hash(result.design)});
 if(error)throw Error("quality_record_failed");
 const artifact=await storeSpaceArtifact(job.userId,job.jobId,result.bytes);
 const captured=await db.rpc("space_design_settle_leased",{...scope,p_sha:artifact.sha});
 if(captured.error||captured.data?.state!=="captured")throw Error("capture_unconfirmed");
 return {state:"captured",assetId:artifact.sha,projectPublished:true};
 }catch{
 // A provider call or capture may have succeeded despite a lost response.
 // Never automatically refund ambiguous work; reconcile authoritative records.
 try{await db.rpc("space_design_reconcile_leased",scope);}catch{/* durable job remains for reconciliation */}
 throw Error("space_job_requires_reconciliation");
 }
}
// Not a queue consumer. Requires reviewed RPC grants, trusted producers and reconciliation worker.
