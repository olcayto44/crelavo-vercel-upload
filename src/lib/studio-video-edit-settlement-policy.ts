// Isolated worker settlement admission. SQL is still the authority for atomic wallet mutation.
import {z} from "zod";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const safe=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const receipt=z.strictObject({state:z.literal("receipt"),taskId:uuid,actualMicroUSD:safe,evidence:z.string().regex(/^fal-billing-event:[a-f0-9]{64}$/),unit:z.string().nullable(),quantity:z.number().nonnegative().nullable()});
const artifact=z.strictObject({sha256:sha,bytes:z.number().int().min(32).max(50000000),width:z.number().int().positive().max(7680),height:z.number().int().positive().max(7680),durationMs:z.number().int().positive().max(7200000)});
const inputSchema=z.strictObject({reservationId:uuid,taskId:uuid,providerState:z.enum(["completed_review","failed_review"]),maxMicroUSD:safe.positive(),receipt,artifact:artifact.nullable()});
export function prepareVideoEditSettlement(raw:unknown){
 const p=inputSchema.parse(raw);
 if(p.receipt.taskId!==p.taskId)throw Error("SETTLEMENT_TASK_MISMATCH");
 if(p.providerState==="completed_review"){
  if(!p.artifact||p.receipt.actualMicroUSD<=0||p.receipt.actualMicroUSD>p.maxMicroUSD)throw Error("COST_OR_ARTIFACT_REVIEW_REQUIRED");
 }else if(p.artifact||p.receipt.actualMicroUSD!==0)throw Error("FAILURE_COST_REVIEW_REQUIRED");
 return {row:{reservation_id:p.reservationId,task_id:p.taskId,actual_micro_usd:p.receipt.actualMicroUSD,evidence:p.receipt.evidence,outcome:p.providerState==="completed_review"?"delivered":"confirmed_failure"},expectedState:p.providerState==="completed_review"?"settled":"refunded",walletWrites:false as const};
}
export function validateVideoEditSettlementResult(raw:unknown,expected:"settled"|"refunded"){
 const r=z.object({state:z.string()}).parse(raw);
 if(r.state!==expected)throw Error("SETTLEMENT_RECONCILIATION_REQUIRED");
 return {state:expected,confirmed:true as const};
}
