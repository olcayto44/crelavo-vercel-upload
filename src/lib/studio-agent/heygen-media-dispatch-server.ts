import "server-only";
import {createClient} from "@supabase/supabase-js";
import {z} from "zod";
import {requireCurrentHeyGenPublicIdentity} from "./heygen-current-identity";
import {prepareHeyGenMedia,submitHeyGenMediaOnce} from "./heygen-media-approval-transport";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const scope=z.object({owner:z.string().uuid(),projectId:z.string().uuid(),jobId:z.string().uuid(),planHash:z.string().regex(/^[a-f0-9]{64}$/),quoteHash:z.string().regex(/^[a-f0-9]{64}$/),tariffVersion:z.string(),credits:z.number().int().positive(),maximumMicroUSD:z.number().int().positive(),operation:z.enum(["avatar_video","audio_lipsync"])});
// Internal isolated worker bridge only. No client route or automatic execution.
// The prepared dispatch hash must already have been stored by a trusted
// review service. A provider-side spending guard is still required before
// enabling this bridge, and the flag remains disabled by default.
export async function executeReviewedHeyGenMedia(raw:unknown,reference:unknown){
 const e=process.env;
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!=="feat/studio-live-video-settings-20261129"||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_HEYGEN_MEDIA_TEST_ENABLED!=="1"||e.STUDIO_HEYGEN_MEDIA_DISPATCH_REVIEWED!=="1"||!e.STUDIO_AGENT_TEST_SERVICE_KEY||!e.HEYGEN_API_KEY)throw Error("media_bridge_disabled");
 const a=scope.parse(raw);
 if(e.STUDIO_HEYGEN_MEDIA_APPROVED_JOB_ID!==a.jobId)throw Error("job_not_operator_approved");
 const db=createClient(origin,e.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{autoRefreshToken:false,persistSession:false}});
 const result=await db.from("studio_media_rehearsal_jobs").select("id,user_id,project_id,operation,approval_hash,tariff_version,credits,max_micro_usd,state").eq("id",a.jobId).eq("user_id",a.owner).eq("project_id",a.projectId).eq("state","reserved").maybeSingle();
 const j=result.data;
 if(result.error||!j||j.operation!==a.operation||j.approval_hash!==a.planHash||j.tariff_version!==a.tariffVersion||j.credits!==a.credits||j.max_micro_usd!==a.maximumMicroUSD)throw Error("reserved_job_unverified");
 const reserved={owner:a.owner,projectId:a.projectId,jobId:a.jobId,planHash:a.planHash,quoteHash:a.quoteHash,tariffVersion:a.tariffVersion,credits:a.credits,maximumMicroUSD:a.maximumMicroUSD,state:"reserved"};
 const prepared=prepareHeyGenMedia(raw,reserved,reference);
 const journal=await db.from("studio_media_dispatch_attempts").select("request_hash,provider,state").eq("job_id",a.jobId).maybeSingle();
 if(journal.error||journal.data?.state!=="prepared"||journal.data.provider!=="heygen"||journal.data.request_hash!==prepared.requestHash)throw Error("dispatch_review_unverified");
 if(a.operation==="avatar_video")await requireCurrentHeyGenPublicIdentity(raw,e.HEYGEN_API_KEY);
 // Recheck spending controls before the durable claim; a flag is not billing evidence.
 const walletResponse=await fetch("https://api.heygen.com/v3/users/me",{method:"GET",headers:{"X-Api-Key":e.HEYGEN_API_KEY,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(10000),cache:"no-store"});
 if(!walletResponse.ok){await walletResponse.body?.cancel();throw Error("wallet_read_unverified");}
 const reader=walletResponse.body?.getReader();if(!reader)throw Error("wallet_body_missing");
 let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>65536)throw Error("wallet_response_limit");chunks.push(x.value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const account=JSON.parse(Buffer.concat(chunks).toString("utf8"))?.data,w=account?.wallet;
 if(account?.billing_type!=="wallet"||w?.currency!=="usd"||w?.auto_reload?.enabled!==false||typeof w.remaining_balance!=="number"||!Number.isFinite(w.remaining_balance)||w.remaining_balance<a.maximumMicroUSD/1000000)throw Error("prepaid_wallet_guard_denied");
 const claim=async(hash:string)=>{
  if(hash!==prepared.requestHash)return false;
  const r=await db.rpc("studio_media_claim_dispatch",{p_user:a.owner,p_job:a.jobId,p_approval:a.planHash,p_hash:hash,p_provider:"heygen"});
  return !r.error&&r.data===true;
 };
 const receipt=await submitHeyGenMediaOnce(raw,reserved,reference,e.HEYGEN_API_KEY,claim);
 const providerId=receipt.state==="provider_accepted"&&typeof receipt.providerRequestId==="string"?receipt.providerRequestId:null;
 try{
  const r=await db.rpc("studio_media_record_dispatch",{p_user:a.owner,p_job:a.jobId,p_approval:a.planHash,p_hash:prepared.requestHash,p_provider_id:providerId});
  if(r.error||r.data!==true)return {state:"reconciliation_required",mayRetry:false,settlementReady:false};
 }catch{return {state:"reconciliation_required",mayRetry:false,settlementReady:false};}
 return {state:providerId?"provider_accepted":"reconciliation_required",mayRetry:false,settlementReady:false};
}
