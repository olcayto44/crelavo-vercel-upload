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
import {writeFile} from "node:fs/promises";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
const exec=promisify(execFile),e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",jobId="54e7e91a-42bf-4b2f-bf38-9cbb1330c2a8";
const model="bria/video/background-removal/v3",cap=200000,sha=b=>createHash("sha256").update(b).digest("hex");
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
 if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.RAILWAY_SERVICE_NAME!=="model-media-worker"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY||process.argv[2]!=="recover-existing-bria-no-submit")throw Error("PILOT_ISOLATED_SCOPE_REQUIRED");
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const j=checked(await db.from("studio_special_edit_attempts").select("*").eq("id",jobId).eq("operation","background").single(),"PILOT_JOB_REQUIRED");
 if(!["submitted","processing"].includes(j.state)||!j.provider_task_id)throw Error("PILOT_ORIGINAL_TASK_REQUIRED");
 const owner=j.user_id,projectId=j.project_id,sourceSha=j.source_sha256,created=j.created_at,prepared={requestHash:j.request_hash},sent={taskId:j.provider_task_id};
 const auth=await db.auth.admin.getUserById(owner);if(auth.error||!auth.data.user?.email_confirmed_at||!auth.data.user.email?.endsWith("@example.com")||!auth.data.user.app_metadata?.crelavo_fixture)throw Error("PILOT_FIXTURE_REQUIRED");
 const media=checked(await db.from("studio_video_edit_proofs").select("width,height,duration_ms").eq("asset_id",j.asset_id).eq("user_id",owner).eq("project_id",projectId).eq("sha256",sourceSha).single(),"PILOT_SOURCE_PROOF");
 const bill=await receipt(sent.taskId,created);
 console.log(JSON.stringify({state:"bria_original_receipt",verifiedCostMicroUSD:bill?.actualMicroUSD??null,providerRequests:0}));
 const root="https://queue.fal.run/bria/video/requests/"+sent.taskId,opts={method:"GET",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+e.FAL_KEY}};
 const statusResponse=await fetch(root+"/status",opts),status=await statusResponse.json();
 console.log(JSON.stringify({state:"bria_original_status",http:statusResponse.status,providerState:status.status,errorType:typeof status.error,keys:Object.keys(status).slice(0,12),taskMatches:status.request_id===sent.taskId,providerRequests:0}));
 if(!statusResponse.ok||status.request_id!==sent.taskId||status.status!=="COMPLETED")throw Error("PILOT_ORIGINAL_NOT_COMPLETED");
 const resultResponse=await fetch(root,opts),data=await resultResponse.json();
 let u;try{u=new URL(data.video?.url)}catch{}
 console.log(JSON.stringify({state:"bria_original_result_shape",http:resultResponse.status,keys:Object.keys(data).slice(0,12),mime:data.video?.content_type??null,host:u?.hostname??null,hasWarning:!!data.warning,providerRequests:0}));
 if(!resultResponse.ok||data.warning||!u||u.protocol!=="https:"||u.username||u.password||u.port||u.hash||!["fal.media","v3.fal.media","v3b.fal.media","bria-datasets.s3.us-east-1.amazonaws.com","temp.bria.ai"].includes(u.hostname)||!["video/webm","application/octet-stream",undefined,null].includes(data.video?.content_type))throw Error("PILOT_ORIGINAL_OUTPUT_REVIEW");
 const out={candidate:{url:u.href}};
 const dir=await mkdtemp(join(tmpdir(),"crelavo-bria-recover-"));
 try{
 const response=await fetch(out.candidate.url,{redirect:"error",signal:AbortSignal.timeout(30000)});if(!response.ok||!response.body)throw Error("PILOT_OUTPUT_DOWNLOAD");
 const reader=response.body.getReader();let n=0;const parts=[];try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>50000000)throw Error("PILOT_OUTPUT_LIMIT");parts.push(x.value);}}finally{await reader.cancel().catch(()=>{});}
 const result=Buffer.concat(parts);if(result.length<32||result.readUInt32BE(0)!==0x1a45dfa3)throw Error("PILOT_WEBM_REQUIRED");
 const output=join(dir,"result.webm");await writeFile(output,result,{mode:0o600});
 const info=JSON.parse((await exec("ffprobe",["-v","error","-protocol_whitelist","file,pipe","-show_streams","-show_format","-of","json",output],{timeout:15000,maxBuffer:500000})).stdout),v=info.streams?.find(x=>x.codec_type==="video"),duration=Number(info.format?.duration);
 if(v?.codec_name!=="vp9"||v.width!==media.width||v.height!==media.height||!Number.isFinite(duration)||Math.abs(duration-media.duration_ms/1000)>.5||!info.streams.some(x=>x.codec_type==="audio"))throw Error("PILOT_OUTPUT_GEOMETRY");
 await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-c:v","libvpx-vp9","-i",output,"-map","0:v:0","-map","0:a?","-f","null","-"],{timeout:90000,maxBuffer:1000000});
 const alpha=join(dir,"alpha.raw");
 await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-c:v","libvpx-vp9","-i",output,"-vf","fps=2,alphaextract,scale=32:32","-frames:v","8","-f","rawvideo","-pix_fmt","gray",alpha],{timeout:30000,maxBuffer:1000000});
 const plane=await readFile(alpha);let mixed=0,frames=Math.floor(plane.length/1024);
 for(let i=0;i<frames;i++){const f=plane.subarray(i*1024,(i+1)*1024);if(f.some(x=>x<16)&&f.some(x=>x>239))mixed++;}
 const resultPath=owner+"/"+projectId+"/"+jobId+".webm";
 await upload(db,"studio-video-edit-results",resultPath,result,"video/webm");
 const done=await db.rpc("studio_special_edit_observe",{p_id:jobId,p_hash:prepared.requestHash,p_state:"completed_review",p_task:sent.taskId});if(done.error||done.data!==true)throw Error("PILOT_OBSERVATION_REVIEW");
 
 const ev={state:bill?"bria_real_delivery_billing_verified":"bria_real_delivery_billing_pending",taskId:sent.taskId,sourceSha,resultHash:sha(result),bytes:result.length,seconds:duration,alphaFrames:frames,mixedAlphaFrames:mixed,technicalAlphaPassed:frames>=3&&mixed>=Math.ceil(frames*.67),semanticReviewRequired:true,privateReadback:true,receipt:bill,providerRequests:0,walletWrites:0};
 await upload(db,"studio-private",owner+"/"+projectId+"/fixtures/"+jobId+"/acceptance.json",Buffer.from(JSON.stringify(ev)),"application/json");
 if(bill)checked(await db.from("studio_special_edit_attempts").update({verified_cost_micro_usd:bill.actualMicroUSD,billing_evidence_sha256:bill.evidenceHash}).eq("id",jobId).eq("provider_task_id",sent.taskId).eq("state","completed_review").select("id").single(),"PILOT_RECEIPT_WRITE");
 console.log(JSON.stringify({...ev,taskId:undefined,sourceSha:undefined,resultHash:undefined,receipt:bill?{actualMicroUSD:bill.actualMicroUSD}:null}));
 }finally{await rm(dir,{recursive:true,force:true})}
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:err.name==="ZodError"?"PILOT_SCHEMA_REVIEW":"PILOT_RECOVERY_REVIEW");process.exitCode=1});
