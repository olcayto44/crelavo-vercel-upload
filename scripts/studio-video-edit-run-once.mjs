// Explicit isolated single-reservation worker. Does not poll a shared queue.
import {createClient} from "@supabase/supabase-js";
import {prepareVideoEditAttempt,submitVideoEditOnce,pollVideoEditOriginal} from "../src/lib/studio-video-edit-fal-transport.ts";
import {readVideoEditBillingReceipt} from "../src/lib/studio-video-edit-fal-billing.ts";
import {planVideoEditQueue} from "../src/lib/studio-video-edit-queue-policy.ts";
import {prepareVideoEditSettlement,validateVideoEditSettlementResult} from "../src/lib/studio-video-edit-settlement-policy.ts";
import {stageVideoEditSource,stageVideoEditResult,downloadFalVideoEditResult} from "./studio-video-edit-media-worker.mjs";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const checked=(r,label)=>{if(r.error||r.data==null)throw Error(label);return r.data;};
async function main(){
 const env=process.env,mode=process.argv[2],owner=env.STUDIO_VIDEO_EDIT_FIXTURE_OWNER_ID,id=env.STUDIO_VIDEO_EDIT_RESERVATION_ID;
 if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!==origin||env.STUDIO_VIDEO_EDIT_ISOLATED_RUN_ONCE!=="1"||!uuid.test(owner||"")||(mode!=="queue-check"&&!uuid.test(id||""))||!env.SUPABASE_SERVICE_ROLE_KEY||!["prepare","submit","poll","queue-check"].includes(mode))throw Error("ISOLATED_RUN_ONCE_REQUIRED");
 const db=createClient(origin,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 if(mode==="queue-check"){
  // Only the configured isolated owner, with all dispatch gates off.
  if(env.STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED!=="0")throw Error("QUEUE_CHECK_REQUIRES_DISABLED_PROVIDER");
  const rows=checked(await db.from("studio_video_edit_reservations").select("id,user_id,project_id,state,operation,target,estimated_micro_usd,created_at").eq("user_id",owner).eq("state","reserved").order("created_at",{ascending:true}).order("id",{ascending:true}).limit(21),"QUEUE_READ_REQUIRED");
  if(rows.length>20)throw Error("QUEUE_LIMIT_REVIEW_REQUIRED");
  const joined=[];
  for(const reservation of rows){
   const [a,l]=await Promise.all([db.from("studio_video_edit_attempts").select("reservation_id,request_hash,state,provider_task_id").eq("reservation_id",reservation.id).maybeSingle(),db.from("studio_video_edit_releases").select("reservation_id,request_hash,max_micro_usd,expires_at").eq("reservation_id",reservation.id).maybeSingle()]);
   if(a.error||l.error)throw Error("QUEUE_EVIDENCE_REQUIRED");
   joined.push({reservation:{...reservation,estimated_micro_usd:Number(reservation.estimated_micro_usd)},attempt:a.data,release:l.data?{...l.data,max_micro_usd:Number(l.data.max_micro_usd)}:null});
  }
  const plan=planVideoEditQueue(joined,owner);
  const counts={};for(const j of plan.jobs)counts[j.action]=(counts[j.action]||0)+1;
  console.log("VIDEO_EDIT_QUEUE_CHECK "+JSON.stringify({jobs:plan.jobs.length,counts,originalPollAvailable:!!plan.nextOriginalPoll,paidRequests:0,walletWrites:false,dispatchEnabled:false}));return;
 }

 const r=checked(await db.from("studio_video_edit_reservations").select("id,user_id,project_id,source_sha256,quote_hash,operation,target,state,estimated_micro_usd").eq("id",id).eq("user_id",owner).single(),"RESERVATION_REQUIRED");
 if(r.state!=="reserved"||!["enhance","upscale"].includes(r.operation))throw Error("RESERVATION_NOT_RELEASED");
 const raw={reservationId:id,owner,projectId:r.project_id,sourceSha:r.source_sha256,quoteHash:r.quote_hash,operation:r.operation,target:r.target};
 const readAttempt=()=>db.from("studio_video_edit_attempts").select("request_hash,state,provider_task_id,created_at").eq("reservation_id",id).maybeSingle();
 const before=await readAttempt();if(before.error)throw Error("ATTEMPT_READ_FAILED");
 const observe=async(hash,state,task)=>{const ok=checked(await db.rpc("studio_video_edit_test_observe",{p_user:owner,p_id:id,p_hash:hash,p_state:state,p_task:task}),"OBSERVE_FAILED");if(ok!==true)throw Error("OBSERVATION_REVIEW_REQUIRED");};
 const opts={ffmpeg:env.FFMPEG_PATH,ffprobe:env.FFPROBE_PATH};
 if(mode!=="poll"){
  if(before.data)throw Error("ATTEMPT_EXISTS_NO_RESUBMISSION");
  if(mode==="submit"&&(env.STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED!=="1"||!env.FAL_KEY))throw Error("PROVIDER_DISABLED");
  const staged=await stageVideoEditSource(db,owner,id,opts),plan=prepareVideoEditAttempt(raw,staged.sourceUrl);
  if(mode==="prepare"){console.log(JSON.stringify({state:"prepared",requestHash:plan.requestHash}));return;}
  const result=await submitVideoEditOnce(raw,staged.sourceUrl,env.FAL_KEY,async hash=>{
   return checked(await db.rpc("studio_video_edit_test_claim",{p_user:owner,p_id:id,p_hash:hash,p_source_sha:staged.sourceSha}),"CLAIM_FAILED")===true;
  });
  await observe(plan.requestHash,result.state,result.taskId);
  console.log(JSON.stringify({state:result.state}));return;
 }
 const a=before.data;
 if(!a?.provider_task_id||!["submitted","processing","completed_review","failed_review"].includes(a.state)||!env.FAL_KEY)throw Error("ORIGINAL_TASK_REVIEW_REQUIRED");
 const polled=await pollVideoEditOriginal(a.provider_task_id,env.FAL_KEY);
 if(polled.state!==a.state)await observe(a.request_hash,polled.state,a.provider_task_id);
 if(polled.state==="processing"){console.log('{"state":"processing"}');return;}
 let artifact=null;
 if(polled.state==="completed_review"){
  if(!("candidate" in polled))throw Error("OUTPUT_CANDIDATE_REQUIRED");
  const bytes=await downloadFalVideoEditResult(polled.candidate.video.url);
  artifact=await stageVideoEditResult(db,owner,id,a.provider_task_id,bytes,opts);
 }
 if(!env.FAL_BILLING_KEY||env.STUDIO_VIDEO_EDIT_BILLING_TEST_ENABLED!=="1"){console.log('{"state":"billing_review_required"}');return;}
 const receipt=await readVideoEditBillingReceipt(a.provider_task_id,a.created_at,env.FAL_BILLING_KEY);
 if(receipt.state!=="receipt"){console.log('{"state":"billing_pending"}');return;}
 const settlement=prepareVideoEditSettlement({reservationId:id,taskId:a.provider_task_id,providerState:polled.state,maxMicroUSD:Number(r.estimated_micro_usd),receipt,artifact});
 const row=settlement.row;
 const inserted=await db.from("studio_video_edit_cost_receipts").insert(row).select("reservation_id").single();
 if(inserted.error){
  const existing=checked(await db.from("studio_video_edit_cost_receipts").select("reservation_id,task_id,actual_micro_usd,evidence,outcome").eq("reservation_id",id).single(),"RECEIPT_WRITE_FAILED");
  if(Object.entries(row).some(([key,value])=>String(existing[key])!==String(value)))throw Error("RECEIPT_CONFLICT");
 }
 // A verified file, observed original task and receipt are mandatory. DB rechecks all transaction guards.
 const finished=checked(await db.rpc("studio_video_edit_test_finish",{p_user:owner,p_id:id,p_task:a.provider_task_id}),"FINISH_REVIEW_REQUIRED");
 const confirmed=validateVideoEditSettlementResult(finished,settlement.expectedState);
 console.log(JSON.stringify({state:confirmed.state}));
}
main().catch(e=>{console.error("Isolated edit worker: "+(/^[A-Za-z_]+(?:_HTTP_[0-9]{3})?$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1;});
