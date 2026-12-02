import "server-only";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {heldMediaPilotEnabled} from "@/lib/business-held-media";
import {creativeVideoInput} from "@/lib/business-video-bridge";
import {centralVideoQuote} from "@/lib/studio-agent/central-video-policy";
import {prepareBusinessVideoAttempt} from "@/lib/business-video-attempt-contract";
import {businessImagePlan} from "@/lib/business-image-plan";
import {businessVideoPlanIdentity,businessImagePeriodIdentity} from "@/lib/business-queue-identity";
import {creativePackages} from "@/lib/ecommerce-creative-packages";
const schema=z.object({queueId:z.string().uuid(),jobId:z.string().uuid(),termId:z.string().uuid(),period:z.number().int().min(0).max(11),kind:z.enum(["image","video"]),planHash:z.string().regex(/^[a-f0-9]{64}$/),brief:z.unknown(),packageId:z.enum(["starter","growth","premium"]),cap:z.number().int().positive(),estimate:z.number().int().positive(),evidence:z.string().optional(),tariff:z.unknown().optional(),dispatchEnabled:z.literal(false)});
export async function prepareBusinessQueueForWorker(owner:string,queueId:string){
 if(!heldMediaPilotEnabled(owner))throw Error("queue_pilot_disabled");
 const r=await supabaseAdmin().rpc("business_preflight_held_media",{p_user:owner,p_queue:queueId});
 if(r.error)throw Error(["queue_not_available","creative_term_inactive","business_payment_journal_review_required","creative_media_cost_limit","creative_media_budget_unapproved","creative_video_budget_unapproved","creative_video_cost_limit","creative_image_budget_unapproved","creative_image_cost_limit","creative_image_tariff_changed","creative_reservation_inactive","queue_job_review_required","brand_not_found"].includes(r.error.message)?r.error.message:"queue_preflight_unavailable");
 const a=schema.parse(r.data);if(a.queueId!==queueId)throw Error("queue_identity_changed");
 let model:string,estimate:number,planHash:string,configured:boolean;
 if(a.kind==="video"){
  const brief=creativeVideoInput.parse(a.brief),pack=creativePackages.find(p=>p.id===a.packageId);
  if(!pack||brief.duration<pack.minSeconds||brief.duration>pack.maxSeconds||!a.evidence)throw Error("queue_plan_changed");
  const central=centralVideoQuote({modelId:"magi-2",packId:"controlled_1080p_video_test",...brief},owner,0);
  const attempt=prepareBusinessVideoAttempt(owner,brief);
  if(central.providerCostMicroUSD===null||central.providerCostMicroUSD!==attempt.estimateMicroUSD)throw Error("queue_tariff_changed");
  model=central.modelId;estimate=attempt.estimateMicroUSD;configured=central.providerConfigured;
  planHash=businessVideoPlanIdentity(a.termId,a.period,central.planHash,a.cap,a.evidence,estimate);
 }else{
  // One allowance is already reserved. Do not count it twice when rebuilding the immutable quote.
  const q=businessImagePlan(a.brief,owner,1,a.tariff);
  if(!q.eligibleForReview||q.maximumProviderMicroUSD===null)throw Error("queue_tariff_changed");
  model=q.model;estimate=q.maximumProviderMicroUSD;configured=!!process.env.MINIMAX_API_KEY?.trim();
  planHash=businessImagePeriodIdentity(q.planHash,a.termId,a.period,a.cap);
 }
 if(planHash!==a.planHash||estimate!==a.estimate)throw Error("queue_plan_changed");
 if(!configured)throw Error("provider_not_configured");
 return {queueId,jobId:a.jobId,planHash:a.planHash,brief:a.brief,kind:a.kind,model,estimateMicroUSD:estimate,planVerified:true,paymentJournalVerified:true,reservationVerified:true,dispatchEnabled:false as const,providerCalled:false as const};
}

export async function preflightBusinessQueue(owner:string,queueId:string){
 const {jobId,planHash,brief,...safe}=await prepareBusinessQueueForWorker(owner,queueId);return safe;
}
