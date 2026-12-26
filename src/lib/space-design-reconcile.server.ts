import "server-only";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
type Scope={userId:string;jobId:string;requestHash:string};
type Evidence={outcome:"pending"|"unknown"|"confirmed_failed"|"confirmed_not_submitted"|"confirmed_success";receipt:Buffer;jobId:string;requestHash:string};
export async function reconcileSpaceFailure(scope:Scope,verify:()=>Promise<Evidence>){
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("state,request_hash").eq("id",scope.jobId).eq("user_id",scope.userId).single();
 if(job.error||job.data?.request_hash!==scope.requestHash||job.data?.state!=="reconcile_required")throw Error("reconciliation_scope_invalid");
 const e=await verify();
 if(e.jobId!==scope.jobId||e.requestHash!==scope.requestHash)throw Error("receipt_scope_mismatch");
 if(e.outcome!=="confirmed_failed"&&e.outcome!=="confirmed_not_submitted")return {state:"reconcile_required",outcome:e.outcome} as const;
 if(!Buffer.isBuffer(e.receipt)||!e.receipt.length||e.receipt.length>1048576)throw Error("receipt_invalid");
 const {data,error}=await db.rpc("space_design_confirm_failure",{p_user:scope.userId,p_job:scope.jobId,p_hash:scope.requestHash,p_receipt:createHash("sha256").update(e.receipt).digest("hex"),p_outcome:e.outcome});
 if(error||data?.state!=="refunded")throw Error("refund_unconfirmed");
 return {state:"refunded",released:data.released??null} as const;
}
// Only a trusted provider-specific verifier may supply evidence.
// No automatic refund for timeout, lost response, pending or successful provider result.
