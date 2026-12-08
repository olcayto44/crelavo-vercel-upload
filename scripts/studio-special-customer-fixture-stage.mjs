// Isolated only, reuse already-paid synthetic fixture results. No provider requests or wallet changes.
import {createClient} from "@supabase/supabase-js";
import {createHash} from "node:crypto";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
import {inspectTransparentWebm} from "./studio-video-edit-special-media.mjs";
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",bucket="studio-video-edit-special-results",hash=b=>createHash("sha256").update(b).digest("hex");
const checked=(r,code)=>{if(r.error||r.data==null)throw Error(code);return r.data};
async function main(){
 const action=process.argv[2];
 if(e.VERCEL_ENV==="production"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.RAILWAY_SERVICE_NAME!=="model-media-worker"||!e.MODEL_MEDIA_TEST_SERVICE_KEY||!["stage-existing-fixtures","cleanup-existing-fixtures"].includes(action))throw Error("FIXTURE_SCOPE");
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 let b=await db.storage.getBucket(bucket);if(b.error&&action==="stage-existing-fixtures"){checked(await db.storage.createBucket(bucket,{public:false,fileSizeLimit:50000000,allowedMimeTypes:["video/mp4","video/webm","application/x-subrip"]}),"FIXTURE_BUCKET_CREATE");b=await db.storage.getBucket(bucket);}
 if(b.error||b.data?.public!==false)throw Error("FIXTURE_BUCKET");
 const rows=checked(await db.from("studio_special_edit_attempts").select("*").in("id",["47f77093-70aa-4e14-b491-8cc7539e43b5","54e7e91a-42bf-4b2f-bf38-9cbb1330c2a8"]),"FIXTURE_JOBS");
 if(rows.length!==2)throw Error("FIXTURE_COUNT");
 for(const j of rows){
  const u=checked(await db.auth.admin.getUserById(j.user_id),"FIXTURE_OWNER").user;if(!u.email?.endsWith("@example.com")||!u.app_metadata?.crelavo_fixture||!j.verified_cost_micro_usd)throw Error("FIXTURE_OWNER_SCOPE");
  const mime=j.operation==="background"?"video/webm":"video/mp4",path=j.user_id+"/"+j.project_id+"/"+j.id+(j.operation==="background"?".webm":".mp4");
  if(action==="cleanup-existing-fixtures"){checked(await db.storage.from(bucket).remove([path]),"FIXTURE_CLEANUP");continue;}
  const ev=JSON.parse(await checked(await db.storage.from("studio-private").download(j.user_id+"/"+j.project_id+"/fixtures/"+j.id+"/acceptance.json"),"FIXTURE_EVIDENCE").text());
  const bytes=Buffer.from(await checked(await db.storage.from("studio-video-edit-results").download(path),"FIXTURE_OUTPUT").arrayBuffer());
  if(ev.taskId!==j.provider_task_id||ev.sourceSha!==j.source_sha256||ev.resultHash!==hash(bytes)||ev.bytes!==bytes.length||ev.receipt?.actualMicroUSD!==j.verified_cost_micro_usd||ev.receipt?.evidenceHash!==j.billing_evidence_sha256)throw Error("FIXTURE_EVIDENCE_SCOPE");
  const source=checked(await db.from("studio_assets").select("object_path").eq("id",j.asset_id).eq("user_id",j.user_id).eq("project_id",j.project_id).single(),"FIXTURE_SOURCE");
  const raw=Buffer.from(await checked(await db.storage.from("studio-private").download(source.object_path),"FIXTURE_SOURCE_BYTES").arrayBuffer()),sp=await verifyVideoEditSource(raw,{includeMediaDetails:true});
  if(sp.sha256!==j.source_sha256)throw Error("FIXTURE_SOURCE_HASH");
  const v=j.operation==="background"?await inspectTransparentWebm(bytes):await verifyVideoEditSource(bytes,{includeMediaDetails:true}),g=v.geometry??{width:v.width,height:v.height,durationMs:v.duration_ms,hasAudio:v.hasAudio};
  if(g.width!==sp.width||g.height!==sp.height||Math.abs(g.durationMs-sp.duration_ms)>500||sp.hasAudio&&!g.hasAudio)throw Error("FIXTURE_GEOMETRY");
  await db.storage.from(bucket).upload(path,bytes,{contentType:mime,upsert:false});
  const back=Buffer.from(await checked(await db.storage.from(bucket).download(path),"FIXTURE_READBACK").arrayBuffer());if(hash(back)!==hash(bytes))throw Error("FIXTURE_READBACK_HASH");
  console.log(JSON.stringify({state:"special_settlement_fixture_ready",operation:j.operation,id:j.id,sha256:hash(bytes),bytes:bytes.length,width:g.width,height:g.height,durationMs:g.durationMs,alphaSamples:v.review?.sampleCount??0,alphaMixed:v.review?.framesWithMixedAlpha??0,providerRequests:0,walletWrites:0}));
 }
 console.log(JSON.stringify({state:action==="stage-existing-fixtures"?"special_settlement_fixtures_staged":"special_settlement_fixtures_cleaned",count:2,providerRequests:0,walletWrites:0}));
}
main().catch(err=>{console.error(/^[A-Z_]+$/.test(err.message)?err.message:"FIXTURE_REVIEW");process.exitCode=1});
