// Scheduled production lane: only released reservations, exact provider task, immutable private output.
// No tariff activation, retry after unknown submission, or automatic semantic approval.
import {createClient} from "@supabase/supabase-js";
import {createHash} from "node:crypto";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {specialCustomerWorkerAllowed,prepareSpecialCustomerPayload,checkSpecialCustomerAccountRate,submitSpecialCustomerOnce,pollSpecialCustomerOriginal,readSpecialCustomerReceipt} from "../src/lib/studio-special-customer-transport.ts";
import {specialCustomerIdentity} from "../src/lib/studio-special-customer-contract.ts";
import {scribeWordsToCaptions} from "../src/lib/studio-video-edit-special-provider.ts";
import {assembleVerifiedSubtitleChunks} from "../src/lib/studio-video-edit-subtitle-assembly.ts";
import {parseVerifiedResultSrt} from "../src/lib/studio-video-result-library.ts";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
import {inspectTransparentWebm,extractCaptionAudioChunks} from "./studio-video-edit-special-media.mjs";
import {inspectEnhancementFidelity} from "./studio-special-quality-local.mjs";
import {inspectFullFrameEnhancement} from "./studio-special-quality-full-frame.mjs";
import {inspectFullMaskQuality} from "./studio-full-mask-quality.mjs";
import {verifyObjectMask} from "./studio-object-mask-proof.mjs";
const e=process.env,origin="https://yahegfagwxvixjnybkaw.supabase.co",operations=["enhance","background","object","subtitles"],sha=b=>createHash("sha256").update(b).digest("hex");
const mediaOptions={ffmpeg:e.FFMPEG_PATH,ffprobe:e.FFPROBE_PATH};
const checked=(r,code)=>{if(r.error||r.data==null)throw Error(code);return r.data};
async function readPrivate(db,bucket,path,max=50000000){
 const x=checked(await db.storage.from(bucket).download(path),"SPECIAL_PRIVATE_DOWNLOAD");if(x.size<1||x.size>max)throw Error("SPECIAL_PRIVATE_LIMIT");return Buffer.from(await x.arrayBuffer());
}
async function immutable(db,bucket,path,bytes,mime){
 const write=await db.storage.from(bucket).upload(path,bytes,{contentType:mime,upsert:false,cacheControl:"0"});
 const copy=await readPrivate(db,bucket,path);if(copy.length!==bytes.length||sha(copy)!==sha(bytes))throw Error(write.error?"SPECIAL_UPLOAD_CONFLICT":"SPECIAL_READBACK");
}
async function sign(db,bucket,path){
 const s=checked(await db.storage.from(bucket).createSignedUrl(path,1800),"SPECIAL_SIGN");
 const u=new URL(s.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+path||u.username||u.password||u.hash||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("SPECIAL_SIGN_SCOPE");return u.href;
}
function sourcePath(r){return r.user_id+"/"+r.project_id+"/"+r.id+"/"+r.source_sha256+".mp4";}
async function stage(db,r,o){
 const a=checked(await db.from("studio_assets").select("object_path,byte_size,content_type").eq("id",r.asset_id).eq("user_id",r.user_id).eq("project_id",r.project_id).eq("bucket_id","studio-private").eq("kind","video").single(),"SPECIAL_ASSET");
 if(!a.object_path.startsWith(r.user_id+"/"+r.project_id+"/")||a.content_type!=="video/mp4")throw Error("SPECIAL_ASSET_SCOPE");
 const bytes=await readPrivate(db,"studio-private",a.object_path),proof=await verifyVideoEditSource(bytes,{...mediaOptions,includeMediaDetails:true});
 const t=o.terms_snapshot;
 if(proof.sha256!==r.source_sha256||proof.bytes!==Number(a.byte_size)||proof.duration_ms!==o.source_duration_ms||proof.width*proof.height>t.max_pixels||Math.max(proof.width,proof.height)>t.max_edge||proof.duration_ms>t.max_duration_ms||!Number.isFinite(proof.fps)||proof.fps<=0||proof.fps>30.1||r.operation==="enhance"&&(proof.width*proof.height>921600||Math.max(proof.width,proof.height)>1280)||r.operation==="subtitles"&&!proof.hasAudio)throw Error("SPECIAL_SOURCE_REVIEW");
 await immutable(db,"studio-video-edit-transfer",sourcePath(r),bytes,"video/mp4");
 if(r.operation==="object"){
  const [,maskId,maskSha]=o.object_prompt.split(":");
  if(maskId===r.asset_id)throw Error("MASK_ASSET_SCOPE");
  const m=checked(await db.from("studio_assets").select("object_path,byte_size,content_type").eq("id",maskId).eq("user_id",r.user_id).eq("project_id",r.project_id).eq("bucket_id","studio-private").eq("kind","video").single(),"MASK_ASSET");
  if(!m.object_path.startsWith(r.user_id+"/"+r.project_id+"/")||m.content_type!=="video/mp4")throw Error("MASK_ASSET_SCOPE");
  const mask=await readPrivate(db,"studio-private",m.object_path);
  if(mask.length!==Number(m.byte_size)||sha(mask)!==maskSha)throw Error("MASK_ASSET_HASH");
  const mp=await verifyObjectMask(bytes,mask,mediaOptions);
  if(mp.sourceSha!==r.source_sha256||mp.maskSha!==maskSha)throw Error("MASK_PROOF_SCOPE");
  const path=r.user_id+"/"+r.project_id+"/"+r.id+"/mask-"+maskSha+".mp4";
  await immutable(db,"studio-video-edit-transfer",path,mask,"video/mp4");
  return {url:await sign(db,"studio-video-edit-transfer",sourcePath(r)),maskUrl:await sign(db,"studio-video-edit-transfer",path)};
 }
 if(r.operation!=="subtitles")return {url:await sign(db,"studio-video-edit-transfer",sourcePath(r))};
 const dir=await mkdtemp(join(tmpdir(),"special-customer-audio-"));
 try{
  const file=join(dir,"source.mp4");await writeFile(file,bytes,{mode:0o600});let output;
  const chunks=await extractCaptionAudioChunks(file,async c=>{if(c.index!==0||output)throw Error("SPECIAL_CAPTION_CHUNK");const h=sha(c.bytes),path=r.user_id+"/"+r.project_id+"/"+r.id+"/0-"+h+".wav";await immutable(db,"studio-video-edit-audio",path,c.bytes,"audio/wav");output={url:await sign(db,"studio-video-edit-audio",path),audioSha:h};},{...mediaOptions,expectedDurationMs:proof.duration_ms});
  if(chunks.chunkCount!==1||!output)throw Error("SPECIAL_CAPTION_SOURCE");return output;
 }finally{await rm(dir,{recursive:true,force:true})}
}
async function download(candidate){
 const r=await fetch(candidate.url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(60000)});
 const type=r.headers.get("content-type")?.split(";")[0].trim();if(!r.ok||!r.body||type!==candidate.mime&&type!=="application/octet-stream")throw Error("SPECIAL_RESULT_DOWNLOAD");
 const rd=r.body.getReader(),parts=[];let n=0;try{for(;;){const x=await rd.read();if(x.done)break;n+=x.value.length;if(n>50000000)throw Error("SPECIAL_RESULT_LIMIT");parts.push(Buffer.from(x.value));}}finally{await rd.cancel().catch(()=>{})}
 if(n<32)throw Error("SPECIAL_RESULT_EMPTY");return Buffer.concat(parts,n);
}
async function inspect(db,r,o,a,polled){
 const original=await readPrivate(db,"studio-video-edit-transfer",sourcePath(r)),p=await verifyVideoEditSource(original,{...mediaOptions,includeMediaDetails:true});if(p.sha256!==r.source_sha256||p.duration_ms!==o.source_duration_ms)throw Error("SPECIAL_IMMUTABLE_SOURCE");
 let bytes,mime,width=p.width,height=p.height,duration=p.duration_ms,alphaSamples=0,alphaMixed=0,captionCount=0;
 if(r.operation==="subtitles"){
  const transcript=polled.transcript,h=sha(Buffer.from(JSON.stringify(transcript)));
  try{
   const cues=scribeWordsToCaptions(transcript,p.duration_ms/1000);
   const out=assembleVerifiedSubtitleChunks([{chunkIndex:0,offsetMs:0,durationMs:p.duration_ms,sourceSha256:r.source_sha256,quoteHash:r.quote_hash,taskId:a.provider_task_id,resultHash:h,state:"completed_review",cues}],{durationMs:p.duration_ms,sourceSha256:r.source_sha256,quoteHash:r.quote_hash});
   if(!out.editorImportEligible||parseVerifiedResultSrt(out.srt,p.duration_ms).length!==out.cues.length)throw Error("CAPTION_REVIEW");
   bytes=Buffer.from(out.srt);mime="application/x-subrip";captionCount=out.cues.length;
  }catch{return {rejection:{sha256:h,reason:"caption_invalid"}}}
 }else{
  bytes=await download(polled.candidate);mime=polled.candidate.mime;const hash=sha(bytes);let geometry;
  if(r.operation==="background"){
   try{const b=await inspectTransparentWebm(bytes,mediaOptions);geometry=b.geometry;alphaSamples=b.review.sampleCount;alphaMixed=b.review.framesWithMixedAlpha;}
   catch(err){if(["ALPHA_DECODE_INCOMPLETE","ALPHA_SAMPLE_EMPTY_OR_OPAQUE","ALPHA_COVERAGE_REVIEW"].includes(err.message))return {rejection:{sha256:hash,reason:"alpha_invalid"}};throw err;}
  }else{const b=await verifyVideoEditSource(bytes,{...mediaOptions,includeMediaDetails:true});geometry={width:b.width,height:b.height,durationMs:b.duration_ms,hasAudio:b.hasAudio};}
  if(geometry.width!==p.width||geometry.height!==p.height)return {rejection:{sha256:hash,reason:"resolution_changed"}};
  if(Math.abs(geometry.durationMs-p.duration_ms)>500)return {rejection:{sha256:hash,reason:"duration_changed"}};
  if(p.hasAudio&&!geometry.hasAudio)return {rejection:{sha256:hash,reason:"audio_lost"}};
  width=geometry.width;height=geometry.height;duration=geometry.durationMs;
 }
 const path=r.user_id+"/"+r.project_id+"/"+r.id+(r.operation==="background"?".webm":r.operation==="subtitles"?".srt":".mp4");
 await immutable(db,"studio-video-edit-special-results",path,bytes,mime);
 return {artifact:{object_path:path,sha256:sha(bytes),bytes:bytes.length,width,height,duration_ms:duration,mime,alpha_samples:alphaSamples,alpha_mixed:alphaMixed,caption_count:captionCount,audio_preserved:true}};
}
async function main(){
 if(!specialCustomerWorkerAllowed(e)){console.log("SPECIAL_CUSTOMER_DISABLED");return;}
 if(!e.SUPABASE_SERVICE_ROLE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY)throw Error("SPECIAL_CUSTOMER_SCOPE");
 const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 for(const name of ["studio-private","studio-video-edit-transfer","studio-video-edit-audio","studio-video-edit-special-results"]){const b=checked(await db.storage.getBucket(name),"SPECIAL_BUCKET");if(b.public!==false)throw Error("SPECIAL_BUCKET_PUBLIC");}
 const rows=checked(await db.from("studio_video_edit_reservations").select("*").eq("state","reserved").in("operation",operations).order("created_at").limit(2),"SPECIAL_QUEUE");
 if(rows.length>1)throw Error("SPECIAL_QUEUE_REVIEW");if(!rows.length){console.log("SPECIAL_CUSTOMER_IDLE");return;}
 const r=rows[0],owner=r.user_id,id=r.id,o=checked(await db.from("studio_special_edit_orders").select("*").eq("reservation_id",id).single(),"SPECIAL_ORDER");
 const identity={id,owner,project:r.project_id,sourceSha:r.source_sha256,quoteHash:r.quote_hash,operation:r.operation,prompt:o.object_prompt},hash=specialCustomerIdentity(identity);
 if(hash.requestHash!==o.request_hash||hash.model!==o.model||r.operation!==o.operation||r.billable_seconds>5||Number(r.estimated_micro_usd)>700000||!o.terms_snapshot?.approved)throw Error("SPECIAL_ORDER_SCOPE");
 const [attempt,release,receipt]=await Promise.all([db.from("studio_video_edit_attempts").select("*").eq("reservation_id",id).maybeSingle(),db.from("studio_video_edit_releases").select("*").eq("reservation_id",id).single(),db.from("studio_video_edit_cost_receipts").select("*").eq("reservation_id",id).maybeSingle()]);
 if(attempt.error||release.error||receipt.error||release.data.request_hash!==o.request_hash||Number(release.data.max_micro_usd)!==Number(r.estimated_micro_usd))throw Error("SPECIAL_RELEASE");
 const a=attempt.data,observe=async(state,task)=>{if(checked(await db.rpc("studio_special_customer_observe",{p_user:owner,p_id:id,p_hash:o.request_hash,p_state:state,p_task:task}),"SPECIAL_OBSERVE")!==true)throw Error("SPECIAL_OBSERVE_REVIEW");};
 const finish=async(task)=>{const x=checked(await db.rpc("studio_special_customer_finish",{p_user:owner,p_id:id,p_task:task}),"SPECIAL_FINISH");console.log("SPECIAL_SETTLEMENT "+x.state);};
 if(!a){
  if(Date.parse(release.data.expires_at)<=Date.now()){const x=checked(await db.rpc("studio_special_customer_cancel",{p_user:owner,p_id:id}),"SPECIAL_EXPIRED_HOLD");console.log("SPECIAL_EXPIRED "+x.state);return;}
  // Price and verified source are checked before the durable claim and the single POST.
  await checkSpecialCustomerAccountRate(r.operation,o.terms_snapshot.cost_per_unit_micro_usd,e.FAL_KEY,e.FAL_BILLING_KEY);
  let source;try{source=await stage(db,r,o);}catch(err){if(r.operation==="object"&&(/^MASK_/.test(err.message)||err.message==="INVALID_MP4"||err.message==="INCOMPLETE_VIDEO_DECODE")){const x=checked(await db.rpc("studio_special_customer_cancel",{p_user:owner,p_id:id}),"MASK_CANCEL");console.log("SPECIAL_MASK_REJECTED "+x.state);return;}throw err;}
  const p=prepareSpecialCustomerPayload(identity,source.url,source.audioSha,source.maskUrl);if(p.requestHash!==o.request_hash)throw Error("SPECIAL_HASH");
  const result=await submitSpecialCustomerOnce(identity,source.url,source.audioSha,e.FAL_KEY,o.request_hash,async h=>checked(await db.rpc("studio_special_customer_claim",{p_user:owner,p_id:id,p_hash:h,p_source_sha:r.source_sha256}),"SPECIAL_CLAIM")===true,fetch,e,source.maskUrl);
  await observe(result.state,result.taskId);console.log("SPECIAL_SUBMISSION "+result.state);return;
 }
 if(!a.provider_task_id||!["submitted","processing","completed_review","failed_review"].includes(a.state)){console.log("SPECIAL_ORIGINAL_REVIEW");return;}
 if(receipt.data){
  if(receipt.data.task_id!==a.provider_task_id)throw Error("SPECIAL_RECEIPT_TASK");
  const [v,j]=await Promise.all([db.from("studio_video_edit_delivery_reviews").select("reservation_id").eq("reservation_id",id).maybeSingle(),db.from("studio_special_edit_rejections").select("reservation_id").eq("reservation_id",id).maybeSingle()]);
  if(v.error||j.error)throw Error("SPECIAL_REVIEW_READ");
  if(receipt.data.outcome==="confirmed_failure"||v.data||j.data){await finish(a.provider_task_id);return;}
  // Evidence-only until the exact policy has an independently approved release.
  // Do not treat alpha or syntactic SRT checks as semantic proof.
  if(r.operation==="enhance"&&e.CRELAVO_ENHANCE_LOCAL_QUALITY_EVIDENCE==="1"){
   try{
    const [artifact,candidate]=await Promise.all([db.from("studio_video_edit_artifacts").select("*").eq("reservation_id",id).single(),db.from("studio_special_edit_candidate_proofs").select("*").eq("reservation_id",id).single()]);
    const x=checked(artifact,"QUALITY_ARTIFACT"),c=checked(candidate,"QUALITY_CANDIDATE");
    if(a.state!=="completed_review"||receipt.data.outcome!=="delivered"||receipt.data.task_id!==a.provider_task_id||Number(receipt.data.actual_micro_usd)<=0||Number(receipt.data.actual_micro_usd)>Number(r.estimated_micro_usd)||x.task_id!==a.provider_task_id||c.task_id!==x.task_id||c.source_sha256!==r.source_sha256||c.result_sha256!==x.sha256||c.audio_preserved!==true||x.object_path!==owner+"/"+r.project_id+"/"+id+".mp4")throw Error("QUALITY_SCOPE");
    const original=await readPrivate(db,"studio-video-edit-transfer",sourcePath(r)),output=await readPrivate(db,"studio-video-edit-special-results",x.object_path);
    if(sha(original)!==r.source_sha256||sha(output)!==x.sha256||output.length!==Number(x.bytes))throw Error("QUALITY_HASH");
    const p=await verifyVideoEditSource(original,{...mediaOptions,includeMediaDetails:true}),g=await verifyVideoEditSource(output,{...mediaOptions,includeMediaDetails:true});
    if(p.width!==g.width||p.height!==g.height||Math.abs(p.duration_ms-g.duration_ms)>150||p.hasAudio!==g.hasAudio)throw Error("QUALITY_GEOMETRY");
    const result=await inspectEnhancementFidelity(original,output,p,mediaOptions);
    // Persist no raw media, captions or signed URLs; bind all metrics to exact input/output and task.
    const evidence={...result,reservationId:id,taskId:x.task_id,sourceSha:r.source_sha256,resultSha:x.sha256};
    const key="special_local_quality_v1:"+id,existing=await db.from("platform_configs").select("value").eq("key",key).maybeSingle();
    if(existing.error)throw Error("QUALITY_EVIDENCE_READ");
    if(!existing.data){checked(await db.from("platform_configs").insert({key,value:evidence,description:"Private local enhancement fidelity review; not a semantic approval"}).select("key").single(),"QUALITY_EVIDENCE_WRITE");}
    else if(existing.data.value?.sourceSha!==r.source_sha256||existing.data.value?.resultSha!==x.sha256||existing.data.value?.taskId!==x.task_id)throw Error("QUALITY_EVIDENCE_CONFLICT");
    console.log("SPECIAL_LOCAL_QUALITY "+result.decision);
    if(e.CRELAVO_ENHANCE_FULL_FRAME_EVIDENCE==="1"){
     const full=await inspectFullFrameEnhancement(original,output,p,g,mediaOptions),proof={...full,reservationId:id,taskId:x.task_id,sourceSha:r.source_sha256,resultSha:x.sha256};
     const fullKey="special_full_frame_quality_v2:"+id,prior=await db.from("platform_configs").select("value").eq("key",fullKey).maybeSingle();
     if(prior.error)throw Error("QUALITY_FULL_READ");
     if(!prior.data)checked(await db.from("platform_configs").insert({key:fullKey,value:proof,description:"Machine quality evidence; all decoded frames, frame times and mono waveform; not a human review"}).select("key").single(),"QUALITY_FULL_WRITE");
     else if(prior.data.value?.sourceSha!==r.source_sha256||prior.data.value?.resultSha!==x.sha256||prior.data.value?.taskId!==x.task_id||prior.data.value?.policy!==full.policy)throw Error("QUALITY_FULL_CONFLICT");
     console.log("SPECIAL_FULL_FRAME_QUALITY "+full.decision);
     if(full.decision==="eligible"&&e.CRELAVO_ENHANCE_FULL_FRAME_AUTO_APPROVAL==="1"){
      const settled=checked(await db.rpc("studio_enhance_machine_review_v2",{p_id:id,p_task:x.task_id,p_sha:x.sha256}),"QUALITY_MACHINE_REVIEW");
      console.log("SPECIAL_MACHINE_SETTLEMENT "+settled.state);return;
     }
    }
   }catch{console.log("SPECIAL_LOCAL_QUALITY manual_review");}
  }
  if(r.operation==="object"&&e.CRELAVO_OBJECT_FULL_FRAME_EVIDENCE==="1"){
   try{
    const x=checked(await db.from("studio_video_edit_artifacts").select("sha256,task_id,bytes,object_path").eq("reservation_id",id).single(),"MASK_QUALITY_ARTIFACT"),parts=String(o.object_prompt).split(":"),maskSha=parts[2];
    if(parts.length!==3||!/^[a-f0-9]{64}$/.test(maskSha??"")||a.state!=="completed_review"||receipt.data.outcome!=="delivered"||receipt.data.task_id!==a.provider_task_id||x.task_id!==a.provider_task_id||x.object_path!==owner+"/"+r.project_id+"/"+id+".mp4")throw Error("MASK_QUALITY_SCOPE");
    const key="special_object_full_frame_v1:"+id,prior=await db.from("platform_configs").select("value").eq("key",key).maybeSingle();
    if(prior.error)throw Error("MASK_QUALITY_READ");
    if(prior.data){
     const v=prior.data.value;if(v.sourceSha!==r.source_sha256||v.maskSha!==maskSha||v.resultSha!==x.sha256||v.taskId!==x.task_id||v.decision!=="candidate") {console.log("SPECIAL_OBJECT_FULL_FRAME manual_review");return;}
    }else{
     const original=await readPrivate(db,"studio-video-edit-transfer",sourcePath(r)),mask=await readPrivate(db,"studio-video-edit-transfer",owner+"/"+r.project_id+"/"+id+"/mask-"+maskSha+".mp4"),output=await readPrivate(db,"studio-video-edit-special-results",x.object_path);
     if(sha(original)!==r.source_sha256||sha(mask)!==maskSha||sha(output)!==x.sha256||output.length!==Number(x.bytes))throw Error("MASK_QUALITY_HASH");
     const result=await inspectFullMaskQuality(original,mask,output,mediaOptions),proof={...result,reservationId:id,taskId:x.task_id,sourceSha:r.source_sha256,maskSha,resultSha:x.sha256};
     checked(await db.from("platform_configs").insert({key,value:proof,description:"Full-frame object-removal technical evidence; not semantic approval"}).select("key").single(),"MASK_QUALITY_WRITE");
     console.log("SPECIAL_OBJECT_FULL_FRAME "+result.decision);if(result.decision!=="candidate")return;
    }
   }catch{console.log("SPECIAL_OBJECT_FULL_FRAME manual_review");return;}
  }
  // Only identical independently reviewed content can reuse a semantic decision.
  // Distinct content and any unavailable evidence remain in the review queue.
  if(["background","object","subtitles"].includes(r.operation)&&e.CRELAVO_SPECIAL_EXACT_REUSE==="1"){
   const artifact=checked(await db.from("studio_video_edit_artifacts").select("sha256,task_id,bytes,object_path").eq("reservation_id",id).single(),"REUSE_ARTIFACT");
   const suffix=r.operation==="background"?".webm":r.operation==="object"?".mp4":".srt";
   if(artifact.task_id!==a.provider_task_id||artifact.object_path!==owner+"/"+r.project_id+"/"+id+suffix)throw Error("REUSE_SCOPE");
   const bytes=await readPrivate(db,"studio-video-edit-special-results",artifact.object_path);
   if(sha(bytes)!==artifact.sha256||bytes.length!==Number(artifact.bytes))throw Error("REUSE_HASH");
   const decision=checked(await db.rpc("studio_special_reuse_review_v1",{p_id:id,p_task:a.provider_task_id,p_sha:artifact.sha256}),"REUSE_REVIEW");
   if(decision.state==="settled"){console.log("SPECIAL_EXACT_CONTENT_SETTLEMENT settled");return;}
   if(decision.state!=="manual_review")throw Error("REUSE_RECONCILE");
  }
  console.log("SPECIAL_AWAIT_QUALITY_REVIEW");return;
 }
 const out=await pollSpecialCustomerOriginal(r.operation,a.provider_task_id,e.FAL_KEY);
 if(out.state!==a.state)await observe(out.state,a.provider_task_id);
 if(out.state==="processing"){console.log("SPECIAL_PROCESSING");return;}
 const bill=await readSpecialCustomerReceipt(r.operation,a.provider_task_id,a.created_at,e.FAL_BILLING_KEY);
 if(bill.state!=="receipt"){console.log("SPECIAL_BILLING_PENDING");return;}
 if(bill.actualMicroUSD>Number(r.estimated_micro_usd))throw Error("SPECIAL_COST_REVIEW");
 const result=out.state==="completed_review"?await inspect(db,r,o,a,out):{};
 const recorded=checked(await db.rpc("studio_special_customer_record",{p_user:owner,p_id:id,p_task:a.provider_task_id,p_cost:bill.actualMicroUSD,p_evidence:bill.evidence,p_artifact:result.artifact??null,p_rejection:result.rejection??null}),"SPECIAL_RECORD");
 if(recorded!==true)throw Error("SPECIAL_RECORD_REVIEW");
 if(out.state==="failed_review"||result.rejection)await finish(a.provider_task_id);
 else console.log("SPECIAL_AWAIT_QUALITY_REVIEW");
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"SPECIAL_CUSTOMER_REVIEW");process.exitCode=1});
