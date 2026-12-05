// Isolated worker: reads an already accepted job, never creates or charges one.
"use strict";
const {createClient}=require("@supabase/supabase-js"),{downloadApprovedVideo}=require("./business-video-result-download.cjs"),{createHash}=require("node:crypto");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",branch="feat/studio-live-video-settings-20261129";
const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const digest=b=>createHash("sha256").update(b).digest("hex");
function statusPath(op,providerId){if(!id(providerId))throw Error("invalid_receipt");if(op==="avatar_video")return "/v3/videos/"+providerId;if(op==="audio_lipsync")return "/v3/lipsyncs/"+providerId;throw Error("operation_unverified");}
function readStatus(raw,op,providerId){
 const d=raw?.data;if(!d||typeof d!=="object")throw Error("status_unverified");
 const rid=op==="avatar_video"?(d.video_id??d.id):(d.lipsync_id??d.id);
 if(rid!==providerId)throw Error("receipt_mismatch");
 if(d.status==="failed")return {state:"provider_failure_review"};
 if(["pending","processing","queued","waiting","rendering"].includes(d.status))return {state:"processing"};
 if(d.status!=="completed"||typeof d.video_url!=="string")throw Error("result_unverified");
 return {state:"completed",url:d.video_url};
}
async function bounded(res,max){const rd=res.body?.getReader();if(!rd)throw Error("body_missing");let n=0,chunks=[];try{for(;;){const x=await rd.read();if(x.done)break;n+=x.value.length;if(n>max)throw Error("response_limit");chunks.push(Buffer.from(x.value));}}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}return Buffer.concat(chunks,n);}
function checked(r){if(r.error||!r.data)throw Error("storage_or_db_unverified");return r.data;}
async function run(e=process.env){
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!==branch||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_HEYGEN_MEDIA_RESULT_ENABLED!=="1")return {state:"disabled"};
 const job=e.STUDIO_HEYGEN_MEDIA_APPROVED_JOB_ID,owner=e.STUDIO_MEDIA_DELIVERY_TEST_USER_ID,host=e.STUDIO_HEYGEN_REVIEWED_RESULT_HOST;
 if(!uuid(job)||!uuid(owner)||!host||!e.HEYGEN_API_KEY||!e.STUDIO_AGENT_TEST_SERVICE_KEY)return {state:"configuration_missing"};
 const db=createClient(origin,e.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const j=checked(await db.from("studio_media_rehearsal_jobs").select("id,user_id,project_id,operation,approval_hash,provider_request_id,state,identity_binding").eq("id",job).eq("user_id",owner).eq("state","claimed").single());
 const a=checked(await db.from("studio_media_dispatch_attempts").select("provider,provider_request_id,state").eq("job_id",job).single());
 if(a.provider!=="heygen"||a.state!=="accepted"||a.provider_request_id!==j.provider_request_id)throw Error("receipt_unverified");
 const rights=async()=>{checked(await db.from("studio_projects").select("id").eq("id",j.project_id).eq("user_id",owner).single());if(j.identity_binding){const x=checked(await db.rpc("studio_get_character_voice_binding",{p_user:owner,p_project:j.project_id,p_binding:j.identity_binding,p_approval:j.approval_hash}));if(!Array.isArray(x)||x.length!==1)throw Error("identity_changed");}};
 await rights();
 const res=await fetch("https://api.heygen.com"+statusPath(j.operation,j.provider_request_id),{method:"GET",headers:{"X-Api-Key":e.HEYGEN_API_KEY,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000),cache:"no-store"});
 if(!res.ok){await res.body?.cancel();return {state:"status_review_required"};}
 const status=readStatus(JSON.parse((await bounded(res,65536)).toString("utf8")),j.operation,j.provider_request_id);
 if(status.state!=="completed")return {state:status.state};
 const bucket=checked(await db.storage.getBucket("studio-media-results-private"));if(bucket.public!==false)throw Error("private_bucket_required");
 const bytes=await downloadApprovedVideo(status.url,host);
 const {verifyVideoEditSource}=await import("./studio-video-edit-source-proof.mjs");
 const proof=await verifyVideoEditSource(bytes,{ffmpeg:e.FFMPEG_PATH||"ffmpeg",ffprobe:e.FFPROBE_PATH||"ffprobe",requireAudio:true,includeMediaDetails:true});
 if(proof.sha256!==digest(bytes)||proof.bytes!==bytes.length||proof.duration_ms<250||proof.duration_ms>30000)throw Error("decode_unverified");
 await rights();
 const path=owner+"/"+j.project_id+"/"+job+"/"+proof.sha256+".mp4",store=db.storage.from("studio-media-results-private");
 const put=await store.upload(path,bytes,{contentType:"video/mp4",cacheControl:"0",upsert:false});
 if(put.error)throw Error("upload_review_required");
 const saved=checked(await store.download(path));if(saved.size!==bytes.length||digest(Buffer.from(await saved.arrayBuffer()))!==proof.sha256)throw Error("readback_unverified");
 const signed=new URL(checked(await store.createSignedUrl(path,60)).signedUrl);
 if(signed.origin!==origin||signed.pathname!=="/storage/v1/object/sign/studio-media-results-private/"+path||signed.searchParams.getAll("token").length!==1||!signed.searchParams.get("token")||[...signed.searchParams.keys()].some(k=>k!=="token"))throw Error("signature_unverified");
 const fetched=await fetch(signed,{redirect:"error",signal:AbortSignal.timeout(15000)});if(!fetched.ok||digest(await bounded(fetched,bytes.length))!==proof.sha256)throw Error("signed_readback_unverified");
 await rights();
 const recorded=await db.rpc("studio_media_record_verified_artifact",{p_user:owner,p_job:job,p_approval:j.approval_hash,p_provider_id:j.provider_request_id,p_sha:proof.sha256,p_bytes:proof.bytes,p_mime:"video/mp4",p_duration_ms:proof.duration_ms});
 if(recorded.error||recorded.data!==true)throw Error("artifact_record_review_required");
 return {state:"artifact_review",bytes:proof.bytes,durationMs:proof.duration_ms,width:proof.width,height:proof.height,technicalDecodePassed:true,signedReadback:true,semanticReviewRequired:true,settlementReady:false};
}
module.exports={statusPath,readStatus,run};
if(require.main===module)run().then(x=>console.log("HEYGEN_MEDIA_RESULT "+JSON.stringify(x))).catch(()=>{console.log("HEYGEN_MEDIA_RESULT review_required");process.exitCode=1;});
