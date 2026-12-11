// Synthetic-only independent-review pilot. No wallet mutation or semantic settlement.
// An immutable claim precedes each paid request. A lost response never retries.
import {createClient} from "@supabase/supabase-js";
import {createHash,randomBytes} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {parseVerifiedResultSrt} from "../src/lib/studio-video-result-library.ts";
import {upscaleProductionWorkerScope} from "../src/lib/studio-video-edit-worker-config.ts";
import {visualPrompt,visualEvidence,subtitleEvidence,policy,visionModel} from "./studio-independent-review-contract.mjs";
import {runIndependentMediaPilot} from "./studio-independent-media-pilot.mjs";
const e=process.env,exec=promisify(execFile),sha=b=>createHash("sha256").update(b).digest("hex");
const origin="https://yahegfagwxvixjnybkaw.supabase.co",gate="special_independent_review_cohere_pilot_v1";
const fixtures=[
 {op:"background",id:"54048bee-5bda-441c-a8be-5406608acf04",source:"d6bb6c2d5e2d842be4481aa3da2406a6c73bee46c70c81d63d6fb7e883071ccd",result:"0c79bf40d13cd4840ed63e3c883e798f6578ff893210d3a709fbdf97f28e6c85"},
 {op:"object",id:"f19d0877-266f-4121-977d-a80300dd2cc9",source:"215b2eecd69210d2e3d25c9d364cdd338abb4d710d0b178219e4cbef81fa18f3",result:"5f3e8058946a71eff3eedbbc8e6a150dd5a84a9f82e10539f5bb1f7b324af9a9"},
 {op:"subtitles",id:"cb673132-9b8a-4f6c-b159-9af4b52b641d",source:"d6bb6c2d5e2d842be4481aa3da2406a6c73bee46c70c81d63d6fb7e883071ccd",result:"5aded6bd9f7f4f08adac4904dcf4420a441dcbba1fe34e34bf5594b8ff4e8b35"}
];
const ok=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data;};
async function read(db,b,p,h){const x=ok(await db.storage.from(b).download(p),"PILOT_PRIVATE_READ");if(x.size<1||x.size>50000000)throw Error("PILOT_SIZE");const data=Buffer.from(await x.arrayBuffer());if(sha(data)!==h)throw Error("PILOT_HASH");return data;}
async function request(url,key,body){
 const r=await fetch(url,{method:body?"POST":"GET",redirect:"error",headers:{Authorization:"Key "+key,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(25000)});
 if(!r.ok)throw Error("PILOT_HTTP");
 const rd=r.body?.getReader();if(!rd)throw Error("PILOT_RESPONSE");let n=0,parts=[];
 try{for(;;){const x=await rd.read();if(x.done)break;n+=x.value.length;if(n>200000)throw Error("PILOT_RESPONSE");parts.push(x.value)}}finally{await rd.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(parts).toString("utf8"));
}
const uuid=/^[a-f0-9-]{36}$/;
// New independent provider uses the existing Vercel secret. Only the immutable synthetic WAV crosses HTTPS.
async function openaiPilot(db){
 const g="special_independent_review_openai_pilot_v1",f=fixtures[2],k=g+":"+f.id,model="gpt-transcribe";
 const cfgResult=await db.from("platform_configs").select("value").eq("key",g).maybeSingle();
 if(cfgResult.error)throw Error("PILOT_OPENAI_CONFIG");
 const cfg=cfgResult.data?.value;
 if(!cfg||cfg.enabled!==true||cfg.mode!=="subtitle_only"||cfg.policy!==policy||cfg.capMicroUSD!==10000||!(Date.parse(cfg.expiresAt)>Date.now()))return;
 for(const retired of ["special_independent_review_pilot_v1","special_independent_review_cohere_pilot_v1"]){
  const x=ok(await db.from("platform_configs").select("value").eq("key",retired).single(),"PILOT_OPENAI_RETIRE");
  if(x.value.enabled!==false)throw Error("PILOT_OPENAI_RETIRE");
 }
 const prior=await db.from("platform_configs").select("key").eq("key",k).maybeSingle();
 if(prior.error)throw Error("PILOT_OPENAI_STATE");if(prior.data)return;
 const r=ok(await db.from("studio_video_edit_reservations").select("*").eq("id",f.id).single(),"PILOT_RESERVATION");
 const a=ok(await db.from("studio_video_edit_artifacts").select("*").eq("reservation_id",f.id).single(),"PILOT_ARTIFACT");
 const p=ok(await db.from("studio_projects").select("title,user_id").eq("id",r.project_id).single(),"PILOT_PROJECT");
 const v=ok(await db.from("studio_video_edit_delivery_reviews").select("*").eq("reservation_id",f.id).single(),"PILOT_PRIOR_REVIEW");
 if(r.state!=="settled"||r.operation!=="subtitles"||p.title!=="Synthetic four edit acceptance only"||p.user_id!==r.user_id||r.source_sha256!==f.source||a.sha256!==f.result||v.semantic_verified!==true||v.result_sha256!==f.result||v.source_sha256!==f.source||a.duration_ms!==3008)throw Error("PILOT_OPENAI_FIXTURE");
 if(ok(await db.storage.getBucket("studio-video-edit-transfer"),"PILOT_BUCKET").public!==false)throw Error("PILOT_PRIVATE");
 const source=await read(db,"studio-video-edit-transfer",r.user_id+"/"+r.project_id+"/"+r.id+"/"+r.source_sha256+".mp4",f.source);
 const dir=await mkdtemp(join(tmpdir(),"crelavo-openai-review-"));let wav;
 try{const path=join(dir,"source.mp4");await writeFile(path,source,{mode:0o600});wav=(await exec(e.FFMPEG_PATH||"ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-protocol_whitelist","file,pipe","-f","mov","-i",path,"-map","0:a:0","-vn","-ac","1","-ar","16000","-t","5","-c:a","pcm_s16le","-f","wav","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:200000})).stdout;}finally{await rm(dir,{recursive:true,force:true})}
 if(wav.length<44||wav.length>160100||sha(wav)!=="b2062111f967ff101cb3216bd82bf4f430bc743f7013c6a3b845c922e2d2291d")throw Error("PILOT_OPENAI_AUDIO");
 const token=randomBytes(32).toString("hex");
 const claim=await db.from("platform_configs").insert({key:k,value:{state:"claimed",model,fixture:f.id,sourceSha:f.source,resultSha:f.result,audioSha:sha(wav),tokenHash:sha(token),expiresAt:new Date(Math.min(Date.parse(cfg.expiresAt),Date.now()+180000)).toISOString(),capMicroUSD:10000},description:"One-use synthetic bridge claim; no secret stored"}).select("key").single();
 if(claim.error)return;
 try{
 const res=await fetch("https://www.crelavo.com/api/internal/independent-review-pilot",{method:"POST",redirect:"error",headers:{Authorization:"Bearer "+token,"Content-Type":"audio/wav","Content-Length":String(wav.length)},body:wav,signal:AbortSignal.timeout(65000)});
 console.log("INDEPENDENT_OPENAI_BRIDGE_STATUS "+res.status);
 }catch{console.log("INDEPENDENT_OPENAI_BRIDGE_UNKNOWN");}
}
async function main(){
 if(e.CRELAVO_INDEPENDENT_REVIEW_PILOT!=="1")return;
 if(!upscaleProductionWorkerScope(e)||!e.FAL_KEY||!e.FAL_BILLING_KEY||!e.SUPABASE_SERVICE_ROLE_KEY)throw Error("PILOT_SCOPE");
 const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 await openaiPilot(db);
 await runIndependentMediaPilot(db);
 const config=await db.from("platform_configs").select("value").eq("key",gate).maybeSingle();if(config.error)throw Error("PILOT_CONFIG");if(!config.data)return;const cfg=config.data.value;
 if(cfg.policy!==policy||cfg.enabled!==true||Date.parse(cfg.expiresAt)<=Date.now()||!["preflight","subtitle_only"].includes(cfg.mode))return;
 const rateEndpoint=async model=>{
  const u=new URL("https://api.fal.ai/v1/models/pricing");u.searchParams.set("endpoint_id",model);
  for(const key of [e.FAL_KEY,e.FAL_BILLING_KEY])try{
   const p=await request(u,key);
   if(p.has_more||p.prices?.length!==1||p.prices[0].endpoint_id!==model||p.prices[0].currency!=="USD")return null;
   const x=p.prices[0],rate=Number(x.unit_price);
   if(!Number.isFinite(rate)||rate<=0)return null;
   return {unit:x.unit,rate};
  }catch{}
  return null;
 };
 const models={visual:"openrouter/router/vision",audio:"fal-ai/cohere-transcribe"};
 const preKey=gate+":rates";
 const rates={visual:await rateEndpoint(models.visual),audio:await rateEndpoint(models.audio)};
 ok(await db.from("platform_configs").upsert({key:preKey,value:{...rates,checkedAt:new Date().toISOString(),policy},description:"Read-only independent reviewer rate preflight"}).select("key").single(),"PILOT_RATE_WRITE");
 console.log("INDEPENDENT_REVIEW_RATE_PREFLIGHT");
 // Variable-token vision requires a separate verified cost bound and privacy release.
 // It must never send private images simply because a public model price exists.
 if(cfg.mode!=="subtitle_only")return;
 // This replacement is a separate, explicitly activated synthetic English pilot; the deprecated endpoint and its request are never replayed.
 if(cfg.language!=="en"||cfg.replacementFor!=="01a26682-9f87-7442-ba43-30d27812ae16")throw Error("PILOT_REPLACEMENT_SCOPE");
 const retired=ok(await db.from("platform_configs").select("value").eq("key","special_independent_review_pilot_v1:cb673132-9b8a-4f6c-b159-9af4b52b641d:provider-terminal").single(),"PILOT_RETIRED_EVIDENCE").value;
 if(retired.taskId!==cfg.replacementFor||retired.httpStatus!==410||retired.retryAllowed!==false)throw Error("PILOT_REPLACEMENT_SCOPE");
 const f=fixtures[2],model=models.audio,max=10000,k=gate+":"+f.id;
 if(cfg.subtitleCapMicroUSD!==max||rates.audio?.unit!=="seconds"||rates.audio.rate>0.00007)throw Error("PILOT_RATE_SCOPE");
 const r=ok(await db.from("studio_video_edit_reservations").select("*").eq("id",f.id).single(),"PILOT_RESERVATION");
 const a=ok(await db.from("studio_video_edit_artifacts").select("*").eq("reservation_id",f.id).single(),"PILOT_ARTIFACT");
 const p=ok(await db.from("studio_projects").select("title,user_id").eq("id",r.project_id).single(),"PILOT_PROJECT");
 const v=ok(await db.from("studio_video_edit_delivery_reviews").select("*").eq("reservation_id",f.id).single(),"PILOT_PRIOR_REVIEW");
 if(r.state!=="settled"||r.operation!==f.op||p.title!=="Synthetic four edit acceptance only"||p.user_id!==r.user_id||r.source_sha256!==f.source||a.sha256!==f.result||v.semantic_verified!==true||v.result_sha256!==f.result||v.source_sha256!==f.source||a.duration_ms>5000||Math.ceil(a.duration_ms/1000)*rates.audio.rate*1000000>max)throw Error("PILOT_FIXTURE_SCOPE");
 const prior=await db.from("platform_configs").select("value").eq("key",k).maybeSingle();if(prior.error)throw Error("PILOT_STATE");
 const previous=prior.data?.value;
 if(previous?.state==="completed"||previous?.state==="claimed")return;
 const base={policy,fixture:f.id,sourceSha:f.source,resultSha:f.result,model,capMicroUSD:max};
 const update=async value=>ok(await db.from("platform_configs").update({value}).eq("key",k).select("key").single(),"PILOT_UPDATE");
 if(!previous){
  const prefix=r.user_id+"/"+r.project_id+"/"+r.id+"/",path=prefix+r.source_sha256+".mp4";
  for(const bucket of ["studio-video-edit-transfer","studio-video-edit-special-results","studio-video-edit-audio"]){if(ok(await db.storage.getBucket(bucket),"PILOT_BUCKET").public!==false)throw Error("PILOT_PRIVATE");}
  const source=await read(db,"studio-video-edit-transfer",path,f.source),srt=await read(db,"studio-video-edit-special-results",a.object_path,f.result);
  parseVerifiedResultSrt(srt.toString("utf8"),a.duration_ms);
  const dir=await mkdtemp(join(tmpdir(),"crelavo-review-pilot-"));let wav;
  try{const path=join(dir,"source.mp4");await writeFile(path,source,{mode:0o600});wav=(await exec(e.FFMPEG_PATH||"ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-protocol_whitelist","file,pipe","-f","mov","-i",path,"-map","0:a:0","-vn","-ac","1","-ar","16000","-t","5","-c:a","pcm_s16le","-f","wav","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:200000})).stdout;}finally{await rm(dir,{recursive:true,force:true})}
  if(wav.length<44||wav.length>160100)throw Error("PILOT_AUDIO_SCOPE");
  const claimed={...base,state:"claimed",startedAt:new Date().toISOString(),audioSha:sha(wav)};
  // Unique platform_configs key is the durable single-submit lock.
  const c=await db.from("platform_configs").insert({key:k,value:claimed,description:"Single-use synthetic reviewer claim; no customer billing"}).select("key").single();
  if(c.error)return;
  try{
   const result=await request("https://queue.fal.run/"+model,e.FAL_KEY,{audio_url:"data:audio/wav;base64,"+wav.toString("base64"),language:"en",punctuation:true,max_new_tokens:64});
   if(!uuid.test(result.request_id)||result.status_url!=="https://queue.fal.run/"+model+"/requests/"+result.request_id+"/status"||result.response_url!=="https://queue.fal.run/"+model+"/requests/"+result.request_id)throw Error("PILOT_TASK");
   await update({...claimed,state:"submitted",taskId:result.request_id});console.log("INDEPENDENT_SUBTITLE_SUBMITTED");
  }catch{console.log("INDEPENDENT_SUBTITLE_SUBMISSION_UNKNOWN");}
  return;
 }
 if(previous.state!=="submitted"||!uuid.test(previous.taskId)||previous.fixture!==f.id||previous.sourceSha!==f.source||previous.resultSha!==f.result||previous.model!==model||previous.capMicroUSD!==max)throw Error("PILOT_STATE_SCOPE");
 const url="https://queue.fal.run/"+model+"/requests/"+previous.taskId;
 const observe=async (queueState,billingState,errorType=null)=>ok(await db.from("platform_configs").upsert({key:k+":observation",value:{taskId:previous.taskId,queueState,billingState,errorType,observedAt:new Date().toISOString()},description:"Sanitized read-only pilot observation; no transcript or signed URL"}).select("key").single(),"PILOT_OBSERVATION_WRITE");
 let status;try{status=await request(url+"/status",e.FAL_KEY);}catch{await observe("unavailable","not_checked");return;}
 if(status.request_id!==previous.taskId||!["COMPLETED","IN_QUEUE","IN_PROGRESS"].includes(status.status)){await observe("identity_or_schema_mismatch","not_checked");return;}
 const failed=Boolean(status.error||status.error_type);
 const errorType=typeof status.error_type==="string"&&/^[a-z_]{1,64}$/.test(status.error_type)?status.error_type:null;
 if(status.status!=="COMPLETED"){await observe(status.status,"not_checked");return;}
 await observe(failed?"failed":"completed","checking",errorType);
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",previous.taskId);u.searchParams.set("endpoint_id",model);u.searchParams.set("start",new Date(Date.parse(previous.startedAt)-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 let bill;try{bill=await request(u,e.FAL_BILLING_KEY);}catch{await observe(failed?"failed":"completed","unavailable",errorType);return;}
 if(bill.has_more||bill.next_cursor||!Array.isArray(bill.billing_events)||bill.billing_events.length>1){await observe(failed?"failed":"completed","ambiguous",errorType);return;}
 if(!bill.billing_events.length){await observe(failed?"failed":"completed","pending",errorType);return;}
 const b=bill.billing_events[0],cost=Math.ceil(Number(b.cost_estimate_nano_usd)/1000);
 const nano=Number(b.cost_estimate_nano_usd),total=Number(b.cost_total);
 const validNumeric=(x)=>typeof x==="number"&&Number.isFinite(x)||typeof x==="string"&&/^\d+(?:\.\d+)?$/.test(x)&&Number.isFinite(Number(x));
 const checks={requestMatch:b.request_id===previous.taskId,endpointMatch:b.endpoint_id===model,validNano:validNumeric(b.cost_estimate_nano_usd)&&Number.isSafeInteger(nano)&&nano>=0,validTotal:validNumeric(b.cost_total)&&total>=0,withinCap:Number.isSafeInteger(cost)&&cost>=0&&cost<=max,amountMatch:Math.abs(total*1e9-nano)<=1};
 if(!Object.values(checks).every(Boolean)){
  await observe(failed?"failed":"completed","receipt_mismatch",errorType);
  ok(await db.from("platform_configs").upsert({key:k+":receipt-diagnostic",value:{taskId:previous.taskId,checks,costMicroUSD:Number.isSafeInteger(cost)?cost:null,actualTotalUSD:checks.validTotal?total:null,estimatedNanoUSD:checks.validNano?nano:null,observedAt:new Date().toISOString()},description:"Receipt mismatch diagnostic; amounts and flags only, no approval or new inference"}).select("key").single(),"PILOT_OBSERVATION_WRITE");
  return;
 }
 if(cost===0){await observe(failed?"failed":"completed","verified_zero",errorType);} 
 await observe(failed?"failed":"completed",cost===0?"verified_zero":"verified",errorType);
 if(failed){await update({...previous,state:"completed",actualMicroUSD:cost,evidence:{policy,decision:"manual_review",reason:"provider_failure"},negativeRejected:false,receiptSha:sha(Buffer.from(JSON.stringify(b))),completedAt:new Date().toISOString()});return;}
 let out;try{out=await request(url,e.FAL_KEY);}catch{await observe("completed","verified","result_unavailable");return;}
 const srt=await read(db,"studio-video-edit-special-results",a.object_path,f.result),cues=parseVerifiedResultSrt(srt.toString("utf8"),a.duration_ms);
 if(typeof out.text!=="string")throw Error("PILOT_TRANSCRIPT");
 const evidence=subtitleEvidence(cues,out.text),negative=subtitleEvidence(cues.map(x=>({...x,text:"Completely unrelated replacement words"})),out.text);
 await update({...previous,state:"completed",actualMicroUSD:cost,evidence,negativeRejected:negative.decision==="manual_review",receiptSha:sha(Buffer.from(JSON.stringify(b))),completedAt:new Date().toISOString()});
 console.log("INDEPENDENT_SUBTITLE_EVIDENCE "+evidence.decision);
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"INDEPENDENT_REVIEW_FAILED");process.exitCode=1});
