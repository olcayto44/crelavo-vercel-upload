// Bounded operator-released production worker. No automatic admission or tariff changes.
import {upscaleProductionWorkerScope} from "../src/lib/studio-video-edit-worker-config.ts";
import {createClient} from "@supabase/supabase-js";
import {prepareVideoEditAttempt,submitVideoEditOnce,pollVideoEditOriginal} from "../src/lib/studio-video-edit-fal-transport.ts";
import {readVideoEditBillingReceipt} from "../src/lib/studio-video-edit-fal-billing.ts";
import {prepareVideoEditSettlement,validateVideoEditSettlementResult} from "../src/lib/studio-video-edit-settlement-policy.ts";
import {stageVideoEditSource,stageVideoEditResult,downloadFalVideoEditResult} from "./studio-video-edit-media-worker.mjs";
const e=process.env,origin="https://yahegfagwxvixjnybkaw.supabase.co";
const checked=(r,label)=>{if(r.error||r.data==null)throw Error(label);return r.data;};
async function main(){
 if(e.CRELAVO_UPSCALE_WORKER_RELEASE!=="1"){console.log("UPSCALE_WORKER_DISABLED");return;}
 if(!upscaleProductionWorkerScope(e)||e.CRELAVO_UPSCALE_MEDIA_ENABLED!=="1"||e.CRELAVO_UPSCALE_PROVIDER_ENABLED!=="1"||e.CRELAVO_UPSCALE_BILLING_ENABLED!=="1"||!e.SUPABASE_SERVICE_ROLE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY)throw Error("PRODUCTION_SCOPE_REQUIRED");
 const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 for(const bucket of ["studio-private","studio-video-edit-transfer","studio-video-edit-results"]){const b=checked(await db.storage.getBucket(bucket),"PRIVATE_BUCKET_REQUIRED");if(b.public!==false)throw Error("PRIVATE_BUCKET_REQUIRED");}
 // Existing reservations only; admission remains an explicit verified customer action.
 const rows=checked(await db.from("studio_video_edit_reservations").select("id,user_id,project_id,source_sha256,quote_hash,operation,target,state,estimated_micro_usd,tariff_id,tariff_version,billable_seconds").eq("state","reserved").eq("operation","upscale").order("created_at").limit(21),"QUEUE_READ_REQUIRED");
 if(rows.length>20)throw Error("QUEUE_REVIEW_REQUIRED");
 for(const r of rows){
  const [ar,lr,tr]=await Promise.all([
   db.from("studio_video_edit_attempts").select("request_hash,state,provider_task_id,created_at").eq("reservation_id",r.id).maybeSingle(),
   db.from("studio_video_edit_releases").select("request_hash,max_micro_usd,expires_at").eq("reservation_id",r.id).maybeSingle(),
   db.from("studio_video_edit_tariffs").select("enabled,operation,model,version,max_seconds,target").eq("id",r.tariff_id).maybeSingle()
  ]);
  if(ar.error||lr.error||tr.error)throw Error("EVIDENCE_READ_REQUIRED");
  const a=ar.data,l=lr.data,t=tr.data;
  if(!["1080p","2k","4k"].includes(r.target)||r.billable_seconds>5||Number(r.estimated_micro_usd)>144000||Number(r.estimated_micro_usd)<=0)throw Error("BUDGET_REVIEW");
  if(!t||t.operation!=="upscale"||t.model!=="fal-ai/bytedance-upscaler/upscale/video"||t.version!==r.tariff_version||t.target!==r.target)throw Error("TARIFF_REVIEW");
  const owner=r.user_id,id=r.id,opts={ffmpeg:e.FFMPEG_PATH,ffprobe:e.FFPROBE_PATH};
  const observe=async(hash,state,task)=>{if(checked(await db.rpc("studio_video_edit_live_observe",{p_user:owner,p_id:id,p_hash:hash,p_state:state,p_task:task}),"OBSERVE_FAILED")!==true)throw Error("OBSERVATION_REVIEW_REQUIRED");};
  if(!a){
   // Explicit release row and exact hash mandatory; no release creation here.
   // A reservation with no provider attempt must not hold customer credits forever.
   // The cancellation RPC re-locks the reservation and refuses to release funds
   // if another worker claimed it in the meantime. Never auto-refund submitted jobs.
   if(l&&Number.isFinite(Date.parse(l.expires_at))&&Date.parse(l.expires_at)<=Date.now()){
    const cancelled=checked(await db.rpc("studio_video_edit_live_cancel",{p_user:owner,p_id:id}),"EXPIRED_HOLD_REVIEW");
    if(!["cancelled","provider_review","reconcile_required"].includes(cancelled.state))throw Error("EXPIRED_HOLD_REVIEW");
    console.log("UPSCALE_EXPIRED_HOLD "+cancelled.state);return;
   }
   if(!t.enabled||t.max_seconds>5||!l||!Number.isFinite(Date.parse(l.expires_at))||Number(l.max_micro_usd)<Number(r.estimated_micro_usd)||Number(l.max_micro_usd)>144000)continue;
   const staged=await stageVideoEditSource(db,owner,id,opts),raw={reservationId:id,owner,projectId:r.project_id,sourceSha:r.source_sha256,quoteHash:r.quote_hash,operation:r.operation,target:r.target};
   const plan=prepareVideoEditAttempt(raw,staged.sourceUrl,origin);if(plan.requestHash!==l.request_hash)throw Error("RELEASE_HASH_MISMATCH");
   const out=await submitVideoEditOnce(raw,staged.sourceUrl,e.FAL_KEY,async hash=>checked(await db.rpc("studio_video_edit_live_claim",{p_user:owner,p_id:id,p_hash:hash,p_source_sha:staged.sourceSha}),"CLAIM_FAILED")===true);
   await observe(plan.requestHash,out.state,out.taskId);console.log("UPSCALE_SUBMISSION "+out.state);return;
  }
  if(!a.provider_task_id||!["submitted","processing","completed_review","failed_review"].includes(a.state))continue;
  const polled=await pollVideoEditOriginal(a.provider_task_id,e.FAL_KEY);
  if(polled.state!==a.state)await observe(a.request_hash,polled.state,a.provider_task_id);
  if(polled.state==="processing"){console.log("UPSCALE_PROCESSING");return;}
  let artifact=null;
  if(polled.state==="completed_review"){
   if(!polled.candidate)throw Error("OUTPUT_CANDIDATE_REQUIRED");
   artifact=await stageVideoEditResult(db,owner,id,a.provider_task_id,await downloadFalVideoEditResult(polled.candidate.video.url),opts);
  }
  const receipt=await readVideoEditBillingReceipt(a.provider_task_id,a.created_at,e.FAL_BILLING_KEY);
  if(receipt.state!=="receipt"){console.log("UPSCALE_BILLING_PENDING");return;}
  const settlement=prepareVideoEditSettlement({reservationId:id,taskId:a.provider_task_id,providerState:polled.state,maxMicroUSD:Number(r.estimated_micro_usd),receipt,artifact});
  const row=settlement.row;
  const ins=await db.from("studio_video_edit_cost_receipts").insert(row).select("reservation_id").single();
  if(ins.error){const current=checked(await db.from("studio_video_edit_cost_receipts").select("reservation_id,task_id,actual_micro_usd,evidence,outcome").eq("reservation_id",id).single(),"RECEIPT_REVIEW");if(Object.entries(row).some(([k,v])=>String(current[k])!==String(v)))throw Error("RECEIPT_CONFLICT");}
  const done=checked(await db.rpc("studio_video_edit_live_finish",{p_user:owner,p_id:id,p_task:a.provider_task_id}),"SETTLEMENT_REVIEW");
  console.log("UPSCALE_SETTLEMENT "+validateVideoEditSettlementResult(done,settlement.expectedState).state);return;
 }
 console.log("UPSCALE_IDLE_OR_REVIEW");
}
main().catch(e=>{console.error("Upscale worker: "+(/^[A-Z_]+$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1});
