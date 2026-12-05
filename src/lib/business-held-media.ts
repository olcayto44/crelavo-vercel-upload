import "server-only";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
export const heldMediaApproval=z.strictObject({requestId:z.string().uuid(),planHash:z.string().regex(/^[a-f0-9]{64}$/),confirmHold:z.literal(true)});
export type HeldApproval=z.infer<typeof heldMediaApproval>;
export function heldMediaPilotEnabled(owner:string){
 return process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_HELD_QUEUE_TEST_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_HELD_QUEUE_CANARY_ID===owner;
}
// Compare canonical JSON without relying on PostgreSQL jsonb field ordering.
function canonical(v:unknown):string{if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";if(v!==null&&typeof v==="object")return "{"+Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>JSON.stringify(k)+":"+canonical(x)).join(",")+"}";return JSON.stringify(v)??"null"}
export async function existingHeldMedia(owner:string,kind:"image"|"video",approval:HeldApproval,brief:unknown){
 if(!heldMediaPilotEnabled(owner))throw Error("queue_pilot_disabled");
 const r=await supabaseAdmin().from("business_media_queue").select("id,kind,plan_hash,brief,state").eq("user_id",owner).eq("request_id",approval.requestId).maybeSingle();
 if(r.error)throw Error("queue_status_unconfirmed");
 if(!r.data)return null;
 if(r.data.kind!==kind||r.data.plan_hash!==approval.planHash||canonical(r.data.brief)!==canonical(brief))throw Error("queue_request_conflict");
 return {queueId:r.data.id,state:r.data.state,dispatchEnabled:false as const};
}
export async function enqueueHeldMedia(input:{owner:string;kind:"image"|"video";approval:HeldApproval;brief:unknown;termId:string;period:number;tariff:string|null;maximumCost:number|null}){
 if(!heldMediaPilotEnabled(input.owner))throw Error("queue_pilot_disabled");
 const r=await supabaseAdmin().rpc("business_enqueue_media",{p_user:input.owner,p_request:input.approval.requestId,p_term:input.termId,p_period:input.period,p_kind:input.kind,p_hash:input.approval.planHash,p_brief:input.brief,p_tariff:input.tariff,p_max:input.maximumCost});
 if(r.error||typeof r.data!=="string")throw Error("queue_outcome_unconfirmed");
 const result=await existingHeldMedia(input.owner,input.kind,input.approval,input.brief);
 if(!result||result.queueId!==r.data)throw Error("queue_outcome_unconfirmed");
 return result;
}
