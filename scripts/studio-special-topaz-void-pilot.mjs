// One-shot isolated Topaz and VOID acceptance. Synthetic media only; never touch customer wallets.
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
 if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.RAILWAY_SERVICE_NAME!=="model-media-worker"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY||process.argv[2]!=="topaz-void-once-250000-micro-usd")throw Error("PILOT_ISOLATED_SCOPE_REQUIRED");
 const env={VERCEL_ENV:"preview",SUPABASE_URL:origin,STUDIO_SPECIAL_EDIT_ISOLATED_PROVIDER_ENABLED:"1"};
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const all=checked(await db.from("studio_special_edit_attempts").select("*"),"PILOT_QUEUE_REQUIRED");
 if(all.length!==2||!all.every(x=>x.state==="completed_review"&&x.verified_cost_micro_usd>0&&/^[a-f0-9]{64}$/.test(x.billing_evidence_sha256||""))||all.reduce((n,x)=>n+x.verified_cost_micro_usd,0)!==110400)throw Error("PILOT_PREVIOUS_EVIDENCE_REQUIRED");
 const prior=all.find(x=>x.operation==="background");if(!prior)throw Error("PILOT_SOURCE_REQUIRED");
 const owner=prior.user_id,projectId=prior.project_id,assetId=prior.asset_id;
 const auth=await db.auth.admin.getUserById(owner);if(auth.error||!auth.data.user?.email_confirmed_at||!auth.data.user.email?.endsWith("@example.com")||!auth.data.user.app_metadata?.crelavo_fixture)throw Error("PILOT_FIXTURE_REQUIRED");
 const asset=checked(await db.from("studio_assets").select("object_path,byte_size,label").eq("id",assetId).eq("user_id",owner).eq("project_id",projectId).eq("bucket_id","studio-private").single(),"PILOT_ASSET_REQUIRED");
 if(asset.label!=="Synthetic Bria acceptance only")throw Error("PILOT_SYNTHETIC_REQUIRED");
 const raw=checked(await db.storage.from("studio-private").download(asset.object_path),"PILOT_SOURCE_REQUIRED"),bytes=Buffer.from(await raw.arrayBuffer()),source=await verifyVideoEditSource(bytes,{includeMediaDetails:true,requireAudio:true}),sourceSha=source.sha256;
 if(sourceSha!==prior.source_sha256||source.bytes!==Number(asset.byte_size)||source.duration_ms>3000||source.width>640||source.height>360||source.fps>30)throw Error("PILOT_SOURCE_BOUND");
 const plans=[{operation:"enhance",model:"topaz/upscale/video/precision",cap:100000,id:"47f77093-70aa-4e14-b491-8cc7539e43b5",price:.01},{operation:"object",model:"fal-ai/void-video-inpainting",cap:150000,id:"bbcd9130-b2c3-4bee-8fc4-9022394fcb20",price:.05}];
 for(const p of plans){
  const rate=await price(p.model);if(!rate||rate.unit!=="units"||rate.unitPrice>p.price)throw Error("PILOT_PRICE_REVIEW");
  const jobId=p.id,scope={owner,projectId,requestId:jobId,sha256:sourceSha},path=owner+"/"+projectId+"/"+jobId+"/"+sourceSha+".mp4";
  await upload(db,"studio-video-edit-transfer",path,bytes,"video/mp4");
  const signed=checked(await db.storage.from("studio-video-edit-transfer").createSignedUrl(path,1200),"PILOT_SIGNING_FAILED");
  const options=p.operation==="object"?{mask:"red square in the middle",replacement:"plain uninterrupted blue background"}:{};
  const prepared=prepareSpecialEditAttempt(p.operation,signed.signedUrl,scope,options.mask,options.replacement),created=new Date().toISOString();
  checked(await db.from("studio_special_edit_attempts").insert({id:jobId,user_id:owner,project_id:projectId,asset_id:assetId,operation:p.operation,request_hash:prepared.requestHash,source_sha256:sourceSha,max_micro_usd:p.cap,release_expires_at:new Date(Date.now()+20*60000).toISOString(),operator_approved:true}).select("id").single(),"PILOT_RELEASE_FAILED");
  const sent=await dispatchPreparedSpecialEdit(db,jobId,signed.signedUrl,e.FAL_KEY,options,env);
  if(sent.state!=="submitted"||!sent.taskId)throw Error("PILOT_SUBMISSION_REVIEW_NO_RETRY");
  console.log(JSON.stringify({state:"special_real_submitted",operation:p.operation,estimatedMaximumMicroUSD:p.cap,providerRequests:1}));
  let out;
  for(let i=0;i<72;i++){out=await pollSpecialEditOriginal(p.operation,sent.taskId,e.FAL_KEY,source.duration_ms/1000,fetch,env);if(out.state!=="processing")break;await sleep(5000);}
  if(out?.state!=="completed_review"||!out.candidate)throw Error("PILOT_ORIGINAL_OUTPUT_REVIEW_NO_RETRY");
  let bill=null;for(let i=0;i<6;i++){bill=await receipt(sent.taskId,created,p.model,p.cap);if(bill)break;await sleep(5000)}
  console.log(JSON.stringify({state:"special_original_receipt",operation:p.operation,verifiedCostMicroUSD:bill?.actualMicroUSD??null,providerRequests:0}));
  const response=await fetch(out.candidate.url,{redirect:"error",signal:AbortSignal.timeout(30000)});if(!response.ok||!response.body)throw Error("PILOT_OUTPUT_DOWNLOAD");
  const reader=response.body.getReader();let n=0;const parts=[];try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>50000000)throw Error("PILOT_OUTPUT_LIMIT");parts.push(x.value);}}finally{await reader.cancel().catch(()=>{});}
  const result=Buffer.concat(parts),proof=await verifyVideoEditSource(result,{includeMediaDetails:true}),geometryPassed=proof.width===source.width&&proof.height===source.height&&Math.abs(proof.duration_ms-source.duration_ms)<=500,audioPreserved=proof.hasAudio===true;
  const resultPath=owner+"/"+projectId+"/"+jobId+".mp4";
  await upload(db,"studio-video-edit-results",resultPath,result,"video/mp4");
  const done=await db.rpc("studio_special_edit_observe",{p_id:jobId,p_hash:prepared.requestHash,p_state:"completed_review",p_task:sent.taskId});if(done.error||done.data!==true)throw Error("PILOT_OBSERVATION_REVIEW");
  const ev={state:bill?"special_real_delivery_billing_verified":"special_real_delivery_billing_pending",operation:p.operation,taskId:sent.taskId,sourceSha,resultHash:sha(result),bytes:result.length,sourceWidth:source.width,sourceHeight:source.height,outputWidth:proof.width,outputHeight:proof.height,durationMs:proof.duration_ms,geometryPassed,audioPreserved,semanticReviewRequired:true,privateReadback:true,receipt:bill,providerRequests:1,walletWrites:0};
  await upload(db,"studio-private",owner+"/"+projectId+"/fixtures/"+jobId+"/acceptance.json",Buffer.from(JSON.stringify(ev)),"application/json");
  if(!bill)throw Error("PILOT_BILLING_PENDING_NO_NEXT");
  checked(await db.from("studio_special_edit_attempts").update({verified_cost_micro_usd:bill.actualMicroUSD,billing_evidence_sha256:bill.evidenceHash}).eq("id",jobId).eq("provider_task_id",sent.taskId).eq("state","completed_review").select("id").single(),"PILOT_RECEIPT_WRITE");
  console.log(JSON.stringify({...ev,taskId:undefined,sourceSha:undefined,resultHash:undefined,receipt:{actualMicroUSD:bill.actualMicroUSD}}));
 }
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:err.name==="ZodError"?"PILOT_SCHEMA_REVIEW":"PILOT_REVIEW_NO_RETRY");process.exitCode=1});
