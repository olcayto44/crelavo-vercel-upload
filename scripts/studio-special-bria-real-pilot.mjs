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
 if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.RAILWAY_SERVICE_NAME!=="model-media-worker"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY||process.argv[2]!=="bria-one-shot-200000-micro-usd")throw Error("PILOT_ISOLATED_SCOPE_REQUIRED");
 const env={VERCEL_ENV:"preview",SUPABASE_URL:origin,STUDIO_SPECIAL_EDIT_ISOLATED_PROVIDER_ENABLED:"1"};
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const p=await price(model);if(!p||p.unit!=="seconds"||p.unitPrice>.05)throw Error("PILOT_BRIA_RATE_REVIEW");
 const all=checked(await db.from("studio_special_edit_attempts").select("*"),"PILOT_QUEUE_REQUIRED");
 if(all.length!==1||all[0].operation!=="subtitles"||all[0].state!=="completed_review"||!all[0].provider_task_id)throw Error("PILOT_QUEUE_REVIEW");
 const prior=all[0],prefix=prior.user_id+"/"+prior.project_id+"/fixtures/"+prior.id;
 const priorBlob=checked(await db.storage.from("studio-private").download(prefix+"/acceptance.json"),"PRIOR_EVIDENCE_REQUIRED");
 const ev=JSON.parse(await priorBlob.text());
 if(ev.state!=="scribe_real_delivery_billing_verified"||ev.taskId!==prior.provider_task_id||ev.sourceSha!==prior.source_sha256||ev.privateReadback!==true||ev.receipt?.actualMicroUSD!==8000||!/^[a-f0-9]{64}$/.test(ev.receipt?.evidenceHash||""))throw Error("PRIOR_RECEIPT_REVIEW");
 const priorOwner=await db.auth.admin.getUserById(prior.user_id);if(priorOwner.error||!priorOwner.data.user?.email_confirmed_at||!priorOwner.data.user.email?.endsWith("@example.com")||!priorOwner.data.user.app_metadata?.crelavo_fixture)throw Error("PILOT_FIXTURE_REQUIRED");
 const review=await db.from("studio_special_edit_attempts").update({verified_cost_micro_usd:ev.receipt.actualMicroUSD,billing_evidence_sha256:ev.receipt.evidenceHash}).eq("id",prior.id).eq("provider_task_id",prior.provider_task_id).eq("state","completed_review").select("id").single();checked(review,"PRIOR_REVIEW_FAILED");
 const src=checked(await db.from("studio_assets").select("object_path,byte_size").eq("id",prior.asset_id).eq("user_id",prior.user_id).eq("project_id",prior.project_id).eq("bucket_id","studio-private").single(),"PILOT_ASSET_REQUIRED");
 const proof=checked(await db.from("studio_video_edit_proofs").select("sha256,duration_ms,width,height,bytes").eq("asset_id",prior.asset_id).eq("user_id",prior.user_id).eq("project_id",prior.project_id).single(),"PILOT_PROOF_REQUIRED");
 const raw=checked(await db.storage.from("studio-private").download(src.object_path),"PILOT_SOURCE_REQUIRED"),video=Buffer.from(await raw.arrayBuffer());
 const decoded=await verifyVideoEditSource(video,{includeMediaDetails:true,requireAudio:true});
 if(decoded.sha256!==proof.sha256||decoded.bytes!==Number(proof.bytes))throw Error("PILOT_SOURCE_INTEGRITY");
 if(decoded.duration_ms>10000)throw Error("PILOT_SOURCE_DURATION");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-bria-pilot-"));
 try{
 // Synthetic subject on the synthetic speech clip; no customer media is used.
 const input=join(dir,"source.mp4"),subject=join(dir,"subject.mp4");
 await writeFile(input,video,{mode:0o600});
 await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-i",input,"-vf","drawbox=x=220:y=80:w=200:h=200:color=red:t=fill","-t","2","-c:v","libx264","-pix_fmt","yuv420p","-c:a","copy","-movflags","+faststart",subject],{timeout:30000});
 const bytes=await readFile(subject),media=await verifyVideoEditSource(bytes,{includeMediaDetails:true,requireAudio:true}),sourceSha=media.sha256;
 if(media.duration_ms>4000||Math.ceil(media.duration_ms/1000)*Math.round(p.unitPrice*1e6)>cap)throw Error("PILOT_DURATION_CAP");
 const owner=prior.user_id,projectId=prior.project_id,assetId="e7448728-560d-4485-8054-f01b55c174e2";
 const assetPath=owner+"/"+projectId+"/fixtures/"+assetId+".mp4";
 await upload(db,"studio-private",assetPath,bytes,"video/mp4");
 checked(await db.from("studio_assets").insert({id:assetId,user_id:owner,project_id:projectId,kind:"video",label:"Synthetic Bria acceptance only",bucket_id:"studio-private",object_path:assetPath,content_type:"video/mp4",byte_size:bytes.length}).select("id").single(),"PILOT_ASSET_FAILED");
 const {hasAudio,fps,...record}=media;
 checked(await db.from("studio_video_edit_proofs").insert({asset_id:assetId,user_id:owner,project_id:projectId,...record}).select("asset_id").single(),"PILOT_PROOF_FAILED");
 const path=owner+"/"+projectId+"/"+jobId+"/"+sourceSha+".mp4";
 await upload(db,"studio-video-edit-transfer",path,bytes,"video/mp4");
 const signed=checked(await db.storage.from("studio-video-edit-transfer").createSignedUrl(path,1200),"PILOT_SIGNING_FAILED");
 const scope={owner,projectId,requestId:jobId,sha256:sourceSha},prepared=prepareSpecialEditAttempt("background",signed.signedUrl,scope),created=new Date().toISOString();
 checked(await db.from("studio_special_edit_attempts").insert({id:jobId,user_id:owner,project_id:projectId,asset_id:assetId,operation:"background",request_hash:prepared.requestHash,source_sha256:sourceSha,max_micro_usd:cap,release_expires_at:new Date(Date.now()+20*60000).toISOString(),operator_approved:true}).select("id").single(),"PILOT_RELEASE_FAILED");
 const sent=await dispatchPreparedSpecialEdit(db,jobId,signed.signedUrl,e.FAL_KEY,{},env);
 if(sent.state!=="submitted"||!sent.taskId)throw Error("PILOT_SUBMISSION_REVIEW_NO_RETRY");
 console.log(JSON.stringify({state:"bria_real_submitted",estimatedMaximumMicroUSD:cap,providerRequests:1}));
 let out;
 for(let i=0;i<36;i++){out=await pollSpecialEditOriginal("background",sent.taskId,e.FAL_KEY,media.duration_ms/1000,fetch,env);if(out.state!=="processing")break;await sleep(5000);}
 if(out?.state!=="completed_review"||!out.candidate)throw Error("PILOT_OUTPUT_REVIEW_NO_RETRY");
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
 let bill=null;for(let i=0;i<6;i++){bill=await receipt(sent.taskId,created);if(bill)break;await sleep(5000);}
 const ev={state:bill?"bria_real_delivery_billing_verified":"bria_real_delivery_billing_pending",taskId:sent.taskId,sourceSha,resultHash:sha(result),bytes:result.length,seconds:duration,alphaFrames:frames,mixedAlphaFrames:mixed,technicalAlphaPassed:frames>=3&&mixed>=Math.ceil(frames*.67),semanticReviewRequired:true,privateReadback:true,receipt:bill,providerRequests:1,walletWrites:0};
 await upload(db,"studio-private",owner+"/"+projectId+"/fixtures/"+jobId+"/acceptance.json",Buffer.from(JSON.stringify(ev)),"application/json");
 if(bill)checked(await db.from("studio_special_edit_attempts").update({verified_cost_micro_usd:bill.actualMicroUSD,billing_evidence_sha256:bill.evidenceHash}).eq("id",jobId).eq("provider_task_id",sent.taskId).eq("state","completed_review").select("id").single(),"PILOT_RECEIPT_WRITE");
 console.log(JSON.stringify({...ev,taskId:undefined,sourceSha:undefined,resultHash:undefined,receipt:bill?{actualMicroUSD:bill.actualMicroUSD}:null}));
 }finally{await rm(dir,{recursive:true,force:true})}
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"PILOT_REVIEW_NO_RETRY");process.exitCode=1});
