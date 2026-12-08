// One-shot isolated Scribe acceptance. Synthetic media only; never touch customer wallets.
import {createClient} from "@supabase/supabase-js";
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {prepareSpecialEditAttempt,pollSpecialEditOriginal} from "../src/lib/studio-video-edit-special-transport.ts";
import {dispatchPreparedSpecialEdit} from "../src/lib/studio-video-edit-special-worker.ts";
import {assembleVerifiedSubtitleChunks} from "../src/lib/studio-video-edit-subtitle-assembly.ts";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
const exec=promisify(execFile),e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",jobId="f70a52bf-291e-4e71-8ea6-a56ee2c1875a",assetId="e418907f-f49d-4b87-8655-2d6a91037f9e";
const model="fal-ai/elevenlabs/speech-to-text/scribe-v2",cap=10000,sha=b=>createHash("sha256").update(b).digest("hex");
const models=["topaz/upscale/video/precision","bria/video/background-removal/v3","fal-ai/void-video-inpainting",model];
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
async function receipt(task,created){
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
 if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.RAILWAY_SERVICE_NAME!=="model-media-worker"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY||process.argv[2]!=="scribe-one-shot-10000-micro-usd")throw Error("PILOT_ISOLATED_SCOPE_REQUIRED");
 const env={VERCEL_ENV:"preview",SUPABASE_URL:origin,STUDIO_SPECIAL_EDIT_ISOLATED_PROVIDER_ENABLED:"1"};
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const prices=await Promise.all(models.map(m=>price(m).catch(()=>null)));
 console.log(JSON.stringify({state:"special_edit_account_prices",prices:prices.filter(Boolean),providerRequests:0}));
 const p=prices[3];if(!p||! /^(minute|minutes|audio minute|audio minutes|input audio minute|input audio minutes)$/i.test(p.unit.trim())||Math.ceil(p.unitPrice*1e6)>8000)throw Error("PILOT_SCRIBE_RATE_REVIEW");
 const existing=await db.from("studio_special_edit_attempts").select("id",{head:true,count:"exact"});
 if(existing.error||existing.count!==0)throw Error("PILOT_ALREADY_ATTEMPTED");
 const rows=checked(await db.from("studio_video_edit_proofs").select("user_id,project_id,asset_id").limit(20),"PILOT_FIXTURE_REQUIRED");
 let scope;
 for(const row of rows){const a=await db.auth.admin.getUserById(row.user_id),u=a.data.user;if(!a.error&&u?.email_confirmed_at&&u.email?.endsWith("@example.com")&&u.app_metadata?.crelavo_fixture){scope={owner:row.user_id,projectId:row.project_id};break;}}
 if(!scope)throw Error("PILOT_FIXTURE_REQUIRED");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-scribe-pilot-"));
 try{
  const wav=join(dir,"speech.wav"),mp4=join(dir,"synthetic.mp4"),extracted=join(dir,"source.wav");
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","flite=text=Crelavo Studio test. Video captions are ready.:voice=slt","-ac","1","-ar","16000","-c:a","pcm_s16le",wav],{timeout:20000});
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","color=c=blue:s=640x360:r=24","-i",wav,"-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-shortest","-movflags","+faststart",mp4],{timeout:30000});
  const video=await readFile(mp4),proof=await verifyVideoEditSource(video,{includeMediaDetails:true,requireAudio:true});
  if(proof.duration_ms>10000||proof.duration_ms<500)throw Error("PILOT_DURATION_CAP");
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-i",mp4,"-map","0:a:0","-ac","1","-ar","16000","-c:a","pcm_s16le",extracted],{timeout:15000});
  const audio=await readFile(extracted);if(audio.length>320100||audio.length<1000)throw Error("PILOT_AUDIO_BOUND");
  const audioInfo=JSON.parse((await exec("ffprobe",["-v","error","-show_format","-of","json",extracted],{timeout:10000})).stdout),duration=Number(audioInfo.format?.duration);
  if(!Number.isFinite(duration)||duration<=0||duration>10)throw Error("PILOT_AUDIO_DURATION");
  const videoPath=scope.owner+"/"+scope.projectId+"/fixtures/"+assetId+".mp4";
  await upload(db,"studio-private",videoPath,video,"video/mp4");
  checked(await db.from("studio_assets").insert({id:assetId,user_id:scope.owner,project_id:scope.projectId,kind:"video",label:"Synthetic Scribe acceptance only",bucket_id:"studio-private",object_path:videoPath,content_type:"video/mp4",byte_size:video.length}).select("id").single(),"PILOT_ASSET_FAILED");
  const {hasAudio,fps,...record}=proof;
  checked(await db.from("studio_video_edit_proofs").insert({asset_id:assetId,user_id:scope.owner,project_id:scope.projectId,...record}).select("asset_id").single(),"PILOT_PROOF_FAILED");
  const sourceSha=sha(audio),audioPath=scope.owner+"/"+scope.projectId+"/"+jobId+"/0-"+sourceSha+".wav";
  await upload(db,"studio-video-edit-audio",audioPath,audio,"audio/wav");
  const signed=checked(await db.storage.from("studio-video-edit-audio").createSignedUrl(audioPath,1200),"PILOT_SIGNING_FAILED");
  const s={...scope,requestId:jobId,sha256:sourceSha,chunkIndex:0};
  const prepared=prepareSpecialEditAttempt("subtitles",signed.signedUrl,s);
  const created=new Date().toISOString();
  checked(await db.from("studio_special_edit_attempts").insert({id:jobId,user_id:scope.owner,project_id:scope.projectId,asset_id:assetId,operation:"subtitles",request_hash:prepared.requestHash,source_sha256:sourceSha,max_micro_usd:cap,release_expires_at:new Date(Date.now()+20*60000).toISOString(),operator_approved:true}).select("id").single(),"PILOT_RELEASE_FAILED");
  const sent=await dispatchPreparedSpecialEdit(db,jobId,signed.signedUrl,e.FAL_KEY,{chunkIndex:0},env);
  if(sent.state!=="submitted"||!sent.taskId)throw Error("PILOT_SUBMISSION_REVIEW_NO_RETRY");
  console.log(JSON.stringify({state:"scribe_real_submitted",estimatedMaximumMicroUSD:cap,providerRequests:1}));
  let out;
  for(let i=0;i<24;i++){out=await pollSpecialEditOriginal("subtitles",sent.taskId,e.FAL_KEY,duration,fetch,env);if(out.state!=="processing")break;await sleep(5000);}
  if(out?.state!=="completed_review"||!Array.isArray(out.cues)||!out.cues.length)throw Error("PILOT_TRANSCRIPT_REVIEW_NO_RETRY");
  const durationMs=Math.ceil(duration*1000),resultHash=sha(JSON.stringify(out.cues)),assembly=assembleVerifiedSubtitleChunks([{chunkIndex:0,offsetMs:0,durationMs,sourceSha256:sourceSha,quoteHash:prepared.requestHash,taskId:sent.taskId,resultHash,state:"completed_review",cues:out.cues}],{durationMs,sourceSha256:sourceSha,quoteHash:prepared.requestHash});
  if(!assembly.editorImportEligible||!assembly.srt.trim()||!assembly.vtt.startsWith("WEBVTT"))throw Error("PILOT_OUTPUT_REVIEW");
  const prefix=scope.owner+"/"+scope.projectId+"/fixtures/"+jobId;
  await upload(db,"studio-private",prefix+"/captions.srt",Buffer.from(assembly.srt),"application/x-subrip");
  await upload(db,"studio-private",prefix+"/captions.vtt",Buffer.from(assembly.vtt),"text/vtt");
  const done=await db.rpc("studio_special_edit_observe",{p_id:jobId,p_hash:prepared.requestHash,p_state:"completed_review",p_task:sent.taskId});
  if(done.error||done.data!==true)throw Error("PILOT_OBSERVATION_REVIEW");
  let bill=null;for(let i=0;i<6;i++){bill=await receipt(sent.taskId,created);if(bill)break;await sleep(5000)}
  const evidence={state:bill?"scribe_real_delivery_billing_verified":"scribe_real_delivery_billing_pending",taskId:sent.taskId,sourceSha,resultHash,cues:assembly.cues.length,seconds:duration,srtBytes:Buffer.byteLength(assembly.srt),vttBytes:Buffer.byteLength(assembly.vtt),receipt:bill,privateReadback:true,providerRequests:1,walletWrites:0};
  await upload(db,"studio-private",prefix+"/acceptance.json",Buffer.from(JSON.stringify(evidence)),"application/json");
  console.log(JSON.stringify({...evidence,taskId:undefined,sourceSha:undefined,resultHash:undefined,receipt:bill?{actualMicroUSD:bill.actualMicroUSD}:null}));
 }finally{await rm(dir,{recursive:true,force:true})}
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"PILOT_REVIEW_NO_RETRY");process.exitCode=1});
