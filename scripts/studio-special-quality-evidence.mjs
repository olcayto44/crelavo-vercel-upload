// One-shot isolated Topaz and VOID acceptance. Synthetic media only; never touch customer wallets.
import {parseSrt} from "../src/lib/studio-editor-caption-import.ts";
import {createClient} from "@supabase/supabase-js";
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {prepareSpecialEditAttempt,pollSpecialEditOriginal} from "../src/lib/studio-video-edit-special-transport.ts";
import {dispatchPreparedSpecialEdit} from "../src/lib/studio-video-edit-special-worker.ts";
import {writeFile} from "node:fs/promises";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
const exec=promisify(execFile),e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const sha=b=>createHash("sha256").update(b).digest("hex");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function checked(r,code){if(r.error||r.data==null)throw Error(code);return r.data;}
async function price(endpoint){
 const u=new URL("https://api.fal.ai/v1/models/pricing");u.searchParams.set("endpoint_id",endpoint);
 for(const [kind,key] of [["inference",e.FAL_KEY],["billing",e.FAL_BILLING_KEY]]){
  try{
   const r=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{Authorization:"Key "+key}});
   if(!r.ok){console.log(JSON.stringify({state:"special_edit_price_http",endpoint,kind,http:r.status}));continue;}
   const d=await r.json(),rows=d.prices;
   if(d.has_more||!Array.isArray(rows)||rows.length!==1){console.log(JSON.stringify({state:"special_edit_price_shape",endpoint,kind,rows:Array.isArray(rows)?rows.length:null,hasMore:d.has_more===true,keys:Object.keys(d).slice(0,12)}));continue;}
   const p=rows[0];
   // Platform prices may be represented as JSON numbers or decimal strings.
   const value=typeof p.unit_price==="number"?p.unit_price:typeof p.unit_price==="string"&&/^\d+(?:\.\d{1,9})?$/.test(p.unit_price)?Number(p.unit_price):NaN;
   if(p.endpoint_id!==endpoint||p.currency!=="USD"||!Number.isFinite(value)||value<=0||typeof p.unit!=="string"){console.log(JSON.stringify({state:"special_edit_price_review",endpoint,kind,currency:typeof p.currency==="string"?p.currency:null,unit:typeof p.unit==="string"?p.unit:null,priceType:typeof p.unit_price,idMatches:p.endpoint_id===endpoint}));continue;}
   return {endpoint,unit:p.unit,unitPrice:value};
  }catch{console.log(JSON.stringify({state:"special_edit_price_transport_unavailable",endpoint,kind}));}
 }
 return null;
}
async function upload(db,bucket,path,bytes,mime){
 const b=checked(await db.storage.getBucket(bucket),"PILOT_BUCKET_REQUIRED");if(b.public!==false)throw Error("PILOT_PRIVATE_BUCKET");
 checked(await db.storage.from(bucket).upload(path,bytes,{contentType:mime,upsert:false}),"PILOT_UPLOAD_FAILED");
 const read=checked(await db.storage.from(bucket).download(path),"PILOT_READBACK_FAILED");
 if(sha(Buffer.from(await read.arrayBuffer()))!==sha(bytes))throw Error("PILOT_HASH_MISMATCH");
}
async function receipt(task,created,model,cap){
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",task);u.searchParams.set("endpoint_id",model);u.searchParams.set("start",new Date(Date.parse(created)-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 const r=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{Authorization:"Key "+e.FAL_BILLING_KEY}});
 if(!r.ok)return null;const d=await r.json();
 if(d.has_more||d.next_cursor||!Array.isArray(d.billing_events)||d.billing_events.length!==1)return null;
 const x=d.billing_events[0],time=Date.parse(x.timestamp);
 if(x.request_id!==task||x.endpoint_id!==model||!Number.isFinite(time)||time<Date.parse(created)-300000||time>Date.now()+60000||!Number.isSafeInteger(x.cost_estimate_nano_usd)||x.cost_estimate_nano_usd<=0||typeof x.cost_total!=="number"||Math.abs(x.cost_total*1e9-x.cost_estimate_nano_usd)>1)throw Error("PILOT_BILLING_MISMATCH");
 const actualMicroUSD=Math.ceil(x.cost_estimate_nano_usd/1000);if(actualMicroUSD>cap)throw Error("PILOT_BUDGET_REVIEW");
 return {actualMicroUSD,evidenceHash:sha(JSON.stringify(x))};
}


async function main(){
 if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.RAILWAY_SERVICE_NAME!=="model-media-worker"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY||process.argv[2]!=="quality-evidence-no-submit")throw Error("PILOT_ISOLATED_SCOPE_REQUIRED");
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const all=checked(await db.from("studio_special_edit_attempts").select("*"),"PILOT_EVIDENCE_REQUIRED");
 if(all.length!==4||all.some(x=>x.state!=="completed_review"||!x.verified_cost_micro_usd||!x.billing_evidence_sha256))throw Error("PILOT_EVIDENCE_REVIEW");
 const total=all.reduce((n,x)=>n+x.verified_cost_micro_usd,0);
 const rates=await Promise.all(["bria/video/erase/prompt","bria/bria_video_eraser/erase/prompt"].map(price));
 console.log(JSON.stringify({state:"erase_alternative_rate_review",rates:rates.filter(Boolean),remainingMicroUSD:500000-total,providerRequests:0,walletWrites:0}));
 for(const j of all){
  const prefix=j.user_id+"/"+j.project_id+"/fixtures/"+j.id;
  const data=checked(await db.storage.from("studio-private").download(prefix+"/acceptance.json"),"PILOT_ACCEPTANCE_REQUIRED"),ev=JSON.parse(await data.text());
  if(ev.taskId!==j.provider_task_id||ev.sourceSha!==j.source_sha256||ev.receipt?.actualMicroUSD!==j.verified_cost_micro_usd||ev.receipt?.evidenceHash!==j.billing_evidence_sha256||ev.privateReadback!==true)throw Error("PILOT_ACCEPTANCE_MISMATCH");
  if(j.operation==="subtitles"){
   const [srt,vtt]=await Promise.all(["srt","vtt"].map(ext=>db.storage.from("studio-private").download(prefix+"/captions."+ext)));
   const s=Buffer.from(await checked(srt,"PILOT_SRT_REQUIRED").arrayBuffer()),v=Buffer.from(await checked(vtt,"PILOT_VTT_REQUIRED").arrayBuffer());
   if(s.length!==ev.srtBytes||v.length!==ev.vttBytes||!v.toString().startsWith("WEBVTT")||!s.toString().includes("-->"))throw Error("PILOT_CAPTION_INVALID");
   const cues=parseSrt(s.toString("utf8"));if(!cues.length||cues.length!==ev.cues||cues.some(x=>x.end>ev.seconds+.05||x.end<=x.start))throw Error("PILOT_EDITOR_CAPTION_IMPORT");
   console.log(JSON.stringify({state:"real_caption_editor_parser_verified",srtBytes:s.length,vttBytes:v.length,cues:cues.length,editorParser:true,providerRequests:0}));continue;
  }
  const src=checked(await db.from("studio_assets").select("object_path,byte_size").eq("id",j.asset_id).eq("user_id",j.user_id).eq("project_id",j.project_id).eq("bucket_id","studio-private").single(),"PILOT_SOURCE_REQUIRED");
  const input=Buffer.from(await checked(await db.storage.from("studio-private").download(src.object_path),"PILOT_SOURCE_DOWNLOAD").arrayBuffer());
  const mime=j.operation==="background"?"video/webm":"video/mp4",ext=j.operation==="background"?"webm":"mp4",resultPath=j.user_id+"/"+j.project_id+"/"+j.id+"."+ext;
  const output=Buffer.from(await checked(await db.storage.from("studio-video-edit-results").download(resultPath),"PILOT_OUTPUT_DOWNLOAD").arrayBuffer());
  if(sha(input)!==j.source_sha256||sha(output)!==ev.resultHash||output.length!==ev.bytes)throw Error("PILOT_OUTPUT_INTEGRITY");
  const sp=await verifyVideoEditSource(input,{includeMediaDetails:true});
  if(j.operation==="background"){
   const {inspectTransparentWebm}=await import("./studio-video-edit-special-media.mjs");
   const proof=await inspectTransparentWebm(output);
   console.log(JSON.stringify({state:"real_background_review",mixedAlphaFrames:proof.review.framesWithMixedAlpha,sampleCount:proof.review.sampleCount,geometryPassed:proof.geometry.width===sp.width&&proof.geometry.height===sp.height&&Math.abs(proof.geometry.durationMs-sp.duration_ms)<=500,audioPreserved:!sp.hasAudio||proof.geometry.hasAudio,semanticReviewRequired:true,providerRequests:0}));continue;
  }
  const op=await verifyVideoEditSource(output,{includeMediaDetails:true}),geometryPassed=sp.width===op.width&&sp.height===op.height&&Math.abs(sp.duration_ms-op.duration_ms)<=500,audioPreserved=!sp.hasAudio||op.hasAudio;
  console.log(JSON.stringify({state:"real_video_review",operation:j.operation,geometryPassed,audioPreserved,sourceDurationMs:sp.duration_ms,outputDurationMs:op.duration_ms,sourceWidth:sp.width,sourceHeight:sp.height,outputWidth:op.width,outputHeight:op.height,privateReadback:true,settlementReady:false,providerRequests:0}));
 }
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"PILOT_EVIDENCE_REVIEW");process.exitCode=1});
