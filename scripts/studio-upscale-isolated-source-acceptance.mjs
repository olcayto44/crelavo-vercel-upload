// Isolated fixture only. No provider calls, no customer credit changes.
import {createClient} from "@supabase/supabase-js";
import {randomUUID,createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {runUpscaleSourceQueue} from "./studio-upscale-source-queue.mjs";
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",exec=promisify(execFile);
const checked=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data};
async function main(){
 if(e.RAILWAY_ENVIRONMENT_ID!=="7cca3e9d-4f1a-43e2-a005-0d09c5dfed30"||e.RAILWAY_SERVICE_NAME!=="upscale-worker"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||!e.MODEL_MEDIA_TEST_SERVICE_KEY||e.CRELAVO_UPSCALE_ISOLATED_SOURCE_ACCEPTANCE!=="1"||e.CRELAVO_UPSCALE_WORKER_RELEASE!=="0"||e.CRELAVO_UPSCALE_PROVIDER_ENABLED!=="0"||e.CRELAVO_UPSCALE_BILLING_ENABLED!=="0"||e.CRELAVO_UPSCALE_MEDIA_ENABLED!=="0")throw Error("ISOLATED_SCOPE");
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const slots=checked(await db.from("studio_video_isolated_acceptance_slots").select("slot,user_id,dispatch_approved").order("slot"),"SLOTS");
 if(slots.length!==2||slots.some(s=>s.dispatch_approved)||slots[0].slot!==1)throw Error("SLOTS");
 for(const s of slots){const u=checked(await db.auth.admin.getUserById(s.user_id),"FIXTURE_USER").user;if(u.email!=="magi2-customer-acceptance-"+s.slot+"@example.com"||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||!u.email_confirmed_at)throw Error("FIXTURE_USER");}
 const policy=checked(await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single(),"POLICY");if(policy.enabled)throw Error("POLICY");
 const tariffs=checked(await db.from("studio_video_edit_tariffs").select("enabled"),"TARIFFS");if(tariffs.some(t=>t.enabled))throw Error("TARIFFS");
 const g=checked(await db.from("studio_upscale_source_release").select("enabled").single(),"GATE");if(!g.enabled)throw Error("GATE");
 const q=checked(await db.from("studio_upscale_source_jobs").select("id").limit(1),"QUEUE");if(q.length)throw Error("QUEUE_NOT_EMPTY");
 const owner=slots[0].user_id,project=randomUUID(),asset=randomUUID(),path=owner+"/"+project+"/"+asset+".mp4";
 const dir=await mkdtemp(join(tmpdir(),"upscale-source-acceptance-"));let projectCreated=false,uploaded=false;
 try{
  const file=join(dir,"fixture.mp4");await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","testsrc2=size=320x180:rate=30","-f","lavfi","-i","sine=frequency=440:sample_rate=48000","-t","2","-c:v","libx264","-pix_fmt","yuv420p","-threads","1","-c:a","aac","-movflags","+faststart",file],{timeout:30000});
  const bytes=await readFile(file),hash=createHash("sha256").update(bytes).digest("hex");
  checked(await db.from("studio_projects").insert({id:project,user_id:owner,category:"video_tools",title:"Isolated Upscale source acceptance",settings:{fixture:"upscale-source-acceptance-v1"}}).select("id").single(),"PROJECT");projectCreated=true;
  checked(await db.storage.from("studio-private").upload(path,bytes,{contentType:"video/mp4",upsert:false}),"UPLOAD");uploaded=true;
  checked(await db.from("studio_assets").insert({id:asset,user_id:owner,project_id:project,kind:"video",bucket_id:"studio-private",object_path:path,content_type:"video/mp4",byte_size:bytes.length}).select("id").single(),"ASSET");
  const request=async(user)=>checked(await db.rpc("studio_upscale_source_request",{p_user:user,p_project:project,p_asset:asset}),"REQUEST");
  if((await request(slots[1].user_id)).state!=="denied")throw Error("CROSS_OWNER");
  const first=await request(owner),second=await request(owner);if(first.state!=="queued"||first.id!==second.id)throw Error("QUEUE");
  if(await runUpscaleSourceQueue(db)!=="verified")throw Error("PROOF_WORKER");
  const p=checked(await db.from("studio_video_edit_proofs").select("sha256,width,height,duration_ms,bytes").eq("asset_id",asset).eq("user_id",owner).eq("project_id",project).single(),"PROOF");if(p.sha256!==hash||p.width!==320||p.height!==180||Number(p.bytes)!==bytes.length||p.duration_ms<1900||p.duration_ms>2500)throw Error("PROOF_MISMATCH");
  const j=checked(await db.from("studio_upscale_source_jobs").select("state").eq("id",first.id).single(),"JOB");if(j.state!=="verified")throw Error("JOB");
  console.log("UPSCALE_SOURCE_ACCEPTANCE "+JSON.stringify({actualMP4:true,privateUpload:true,sha256Verified:true,crossOwnerDenied:true,duplicateDenied:true,paidRequests:0}));
 }finally{
  await rm(dir,{recursive:true,force:true});
  if(uploaded){const r=await db.storage.from("studio-private").remove([path]);if(r.error)throw Error("CLEANUP_STORAGE");}
  if(projectCreated){const r=await db.from("studio_projects").delete().eq("id",project).eq("user_id",owner);if(r.error)throw Error("CLEANUP_PROJECT");}
  console.log("UPSCALE_SOURCE_FIXTURE_CLEANUP");
 }
}
main().catch(e=>{console.error("UPSCALE_SOURCE_ACCEPTANCE_FAILED "+(/^[A-Z_]+$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1});
