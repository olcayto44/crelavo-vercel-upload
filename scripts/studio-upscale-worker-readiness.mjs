// Standalone no-charge runtime check. Does not enable paid production or modify wallet/storage rows.
import {upscaleProductionWorkerScope} from "../src/lib/studio-video-edit-worker-config.ts";
import {createClient} from "@supabase/supabase-js";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
import {runUpscaleSourceQueue} from "./studio-upscale-source-queue.mjs";
import {assertWorkerDataApi} from "./studio-worker-data-api.mjs";
import {checkSpecialCustomerAccountRate} from "../src/lib/studio-special-customer-transport.ts";
const exec=promisify(execFile),e=process.env,origin="https://yahegfagwxvixjnybkaw.supabase.co";
async function runSceneAssembly(){
 if(e.CRELAVO_SERVER_SCENE_ASSEMBLY_ENABLED!=="1")return;
 if(!upscaleProductionWorkerScope(e)||!e.SUPABASE_SERVICE_ROLE_KEY)throw Error("ASSEMBLY_SCOPE_REQUIRED");
 const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {runServerSceneAssembly}=await import("./studio-server-scene-assembly.mjs");
 console.log("STUDIO_SCENE_ASSEMBLY_"+(await runServerSceneAssembly(db)).toUpperCase());
}
async function runInfluencer(){
 if(e.CRELAVO_INFLUENCER_PAID_ENABLED!=="1")return;
 const {influencerTick}=await import("./studio-influencer-worker.mjs");
 console.log("STUDIO_INFLUENCER_"+(await influencerTick()).toUpperCase());
}
async function main(){
 const paidFlags=["CRELAVO_UPSCALE_WORKER_RELEASE","CRELAVO_UPSCALE_PROVIDER_ENABLED","CRELAVO_UPSCALE_MEDIA_ENABLED","CRELAVO_UPSCALE_BILLING_ENABLED"];
 // Keep the cron's current entrypoint. Partial activation fails closed. The
 // exact pinned Railway service can enter the paid lane only after explicit release.
 const special=e.CRELAVO_SPECIAL_CUSTOMER_WORKER_ENABLED==="1";
 // Do not dispatch or mutate on a management-SQL-only connection: the worker must have REST access.
 const needsDatabase=paidFlags.some(k=>e[k]==="1")||special||["CRELAVO_UPSCALE_READINESS","CRELAVO_SERVER_SCENE_ASSEMBLY_ENABLED","CRELAVO_INFLUENCER_PAID_ENABLED"].some(k=>e[k]==="1");
 if(needsDatabase){
  if(e.RAILWAY_ENVIRONMENT_ID!=="7cca3e9d-4f1a-43e2-a005-0d09c5dfed30"||e.RAILWAY_SERVICE_NAME!=="upscale-worker"||e.SUPABASE_URL?.trim().replace(/\/$/,"")!==origin||!e.SUPABASE_SERVICE_ROLE_KEY)throw Error("READINESS_SCOPE_REQUIRED");
  const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  await assertWorkerDataApi(()=>db.from("platform_configs").select("key",{head:true}).limit(1).abortSignal(AbortSignal.timeout(5000)));
 }
 if(paidFlags.some(k=>e[k]==="1")||special){
  if((paidFlags.some(k=>e[k]==="1")&&!paidFlags.every(k=>e[k]==="1"))||!upscaleProductionWorkerScope(e)||!e.SUPABASE_SERVICE_ROLE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY)throw Error("PAID_RELEASE_SCOPE_REQUIRED");
  if(paidFlags.every(k=>e[k]==="1")){const {stdout,stderr}=await exec(process.execPath,["scripts/studio-upscale-live-worker.mjs"],{timeout:240000,maxBuffer:100000});if(stdout)process.stdout.write(stdout);if(stderr)process.stderr.write(stderr);}
  if(e.CRELAVO_UPSCALE_SOURCE_QUEUE==="1"){
   const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   console.log("UPSCALE_SOURCE_"+(await runUpscaleSourceQueue(db)).toUpperCase());
  }
  if(special&&e.CRELAVO_SPECIAL_THREE_RELEASE_PREFLIGHT==="1"){
   // No inference request here. Exact production account prices must pass before
   // an expiring, owner-approved, fixed three-tariff migration may activate.
   try{
    const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const a=await db.from("platform_configs").select("value").eq("key","special_three_bounded_release_v1").maybeSingle();
    if(a.error)throw Error("SPECIAL_APPROVAL_READ");
    if(a.data?.value?.state==="approved"){
     if(a.data.value.policy!=="three-model-20261210-v1"||a.data.value.basis!=="provisional_budgeted"||!Number.isFinite(Date.parse(a.data.value.expiresAt))||Date.parse(a.data.value.expiresAt)<=Date.now())throw Error("SPECIAL_APPROVAL_SCOPE");
     for(const name of ["studio-private","studio-video-edit-transfer","studio-video-edit-audio","studio-video-edit-special-results"]){const b=await db.storage.getBucket(name);if(b.error||b.data?.public!==false)throw Error("SPECIAL_BUCKET_REQUIRED");}
     const [enhance,background,subtitles]=await Promise.all([checkSpecialCustomerAccountRate("enhance",100000,e.FAL_KEY,e.FAL_BILLING_KEY),checkSpecialCustomerAccountRate("background",60000,e.FAL_KEY,e.FAL_BILLING_KEY),checkSpecialCustomerAccountRate("subtitles",10000,e.FAL_KEY,e.FAL_BILLING_KEY)]);
     const r=await db.rpc("studio_special_release_three_v1",{p_rates:{enhance,background,subtitles}});
     if(r.error||!["released","already_released"].includes(r.data?.state))throw Error("SPECIAL_RELEASE_REVIEW");
     console.log(JSON.stringify({state:"special_three_bounded_release",rates:{enhance,background,subtitles},newProviderRequests:0,netProceedsVerified:false,qualityReviewRequired:true}));
    }
   }catch(err){console.error("Special preflight: "+(/^[A-Z_]+$/.test(err.message)?err.message:"SPECIAL_RELEASE_REVIEW"));}
  }
  if(special&&e.CRELAVO_OBJECT_MASK_RELEASE_PREFLIGHT==="1"){
   try{
    const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const a=await db.from("platform_configs").select("value").eq("key","object_mask_bounded_release_v1").maybeSingle();
    if(a.error)throw Error("MASK_RELEASE_READ");
    if(a.data?.value?.state==="approved"){
     if(a.data.value.policy!=="mask-model-20261211-v1"||a.data.value.webWorkerVerified!==true||Date.parse(a.data.value.expiresAt)<=Date.now())throw Error("MASK_RELEASE_SCOPE");
     const price=await checkSpecialCustomerAccountRate("object",140000,e.FAL_KEY,e.FAL_BILLING_KEY);
     const r=await db.rpc("studio_object_mask_release_v1",{p_rate:price.rate,p_unit:price.unit});
     if(r.error||!["released","already_released"].includes(r.data?.state))throw Error("MASK_RELEASE_REVIEW");
     console.log(JSON.stringify({state:"object_mask_bounded_release",rate:price.rate,unit:price.unit,newProviderRequests:0,netProceedsVerified:false}));
    }
   }catch(err){console.error("Object preflight: "+(/^[A-Z_]+$/.test(err.message)?err.message:"MASK_RELEASE_REVIEW"));}
  }
  if(special&&e.CRELAVO_INDEPENDENT_REVIEW_PILOT==="1"){try{const {stdout,stderr}=await exec(process.execPath,["scripts/studio-independent-review-pilot.mjs"],{timeout:180000,maxBuffer:100000});if(stdout)process.stdout.write(stdout);if(stderr)process.stderr.write(stderr);}catch(err){const line=String(err?.stderr??"").split("\n").map(s=>s.trim()).find(s=>/^(?:INDEPENDENT_REVIEW|PILOT)_[A-Z_]+$/.test(s));console.error(line??"INDEPENDENT_REVIEW_PILOT_FAILED");}}
  if(special){const {stdout,stderr}=await exec(process.execPath,["scripts/studio-special-customer-worker.mjs"],{timeout:240000,maxBuffer:100000});if(stdout)process.stdout.write(stdout);if(stderr)process.stderr.write(stderr);}
  try{await runSceneAssembly()}catch{console.error("STUDIO_SCENE_ASSEMBLY_UNCONFIRMED")}
  try{await runInfluencer()}catch{console.error("STUDIO_INFLUENCER_UNCONFIRMED")}
  return;
 }
 try{await runSceneAssembly()}catch{console.error("STUDIO_SCENE_ASSEMBLY_UNCONFIRMED")}
  try{await runInfluencer()}catch{console.error("STUDIO_INFLUENCER_UNCONFIRMED")}
 if(e.CRELAVO_UPSCALE_READINESS!=="1"){console.log("UPSCALE_READINESS_DISABLED");return;}
 if(e.RAILWAY_ENVIRONMENT_ID!=="7cca3e9d-4f1a-43e2-a005-0d09c5dfed30"||e.RAILWAY_SERVICE_NAME!=="upscale-worker"||e.SUPABASE_URL?.trim().replace(/\/$/,"")!==origin||!e.SUPABASE_SERVICE_ROLE_KEY)throw Error("READINESS_SCOPE_REQUIRED");
 const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 for(const name of ["studio-private","studio-video-edit-transfer","studio-video-edit-results"]){
  const r=await db.storage.getBucket(name);if(r.error||r.data?.public!==false)throw Error("PRIVATE_BUCKET_REQUIRED");
  if(name!=="studio-private"&&(Number(r.data.file_size_limit)!==50000000||r.data.allowed_mime_types?.length!==1||r.data.allowed_mime_types[0]!=="video/mp4"))throw Error("BUCKET_PROOF_REQUIRED");
 }
 const t=await db.from("studio_video_edit_tariffs").select("id",{count:"exact",head:true}).eq("enabled",true),q=await db.from("studio_video_edit_reservations").select("id",{count:"exact",head:true}).in("state",["reserved","reconcile_required"]);
 if(t.error||q.error||t.count!==0||q.count!==0)throw Error("CLOSED_QUEUE_REQUIRED");
 const dir=await mkdtemp(join(tmpdir(),"upscale-runtime-"));
 try{
  const path=join(dir,"fixture.mp4");
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","testsrc2=size=320x180:rate=30","-f","lavfi","-i","sine=frequency=440:sample_rate=48000","-t","1","-c:v","libx264","-pix_fmt","yuv420p","-threads","1","-c:a","aac","-movflags","+faststart",path],{timeout:30000});
  const p=await verifyVideoEditSource(await readFile(path),{expectedFps:30,requireAudio:true,includeMediaDetails:true});
  if(p.width!==320||p.height!==180||p.duration_ms<950||p.duration_ms>1500||p.hasAudio!==true)throw Error("FFMPEG_PROOF_REQUIRED");
  console.log(JSON.stringify({state:"upscale_runtime_verified",privateBuckets:3,ffmpeg:true,sourceProof:true,activeTariffs:t.count,openReservations:q.count,providerCredentialsConfigured:!!e.FAL_KEY&&!!e.FAL_BILLING_KEY,paidDispatch:false,walletWrites:false}));
  if(e.CRELAVO_UPSCALE_SOURCE_QUEUE==="1"){const state=await runUpscaleSourceQueue(db);console.log("UPSCALE_SOURCE_"+state.toUpperCase());}
 }finally{await rm(dir,{recursive:true,force:true});}
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"UPSCALE_READINESS_REVIEW");process.exitCode=1;});
