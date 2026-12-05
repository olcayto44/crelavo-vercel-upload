// One-shot synthetic private-storage acceptance; never process an existing job.
import assert from "node:assert/strict";
import {createClient} from "@supabase/supabase-js";
import {randomUUID,createHash} from "node:crypto";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync,spawnSync} from "node:child_process";
import {verifySubtitleSource} from "./studio-subtitle-source-proof.mjs";
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",owner=e.MODEL_MEDIA_PILOT_USER_ID;
assert(e.VERCEL_ENV!=="production"&&e.MODEL_MEDIA_TEST_DATABASE_URL===origin&&e.MODEL_MEDIA_TEST_DATABASE_ORIGIN===origin&&e.STUDIO_REUSE_REHEARSAL_LONG_SUBTITLE_FIXTURE==="1");
assert(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner||"")&&e.MODEL_MEDIA_TEST_SERVICE_KEY);
assert(/^[a-f0-9]{40}$/.test(e.RAILWAY_GIT_COMMIT_SHA||""));
const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const checked=(r,label)=>{if(r.error)throw Error(label);return r.data;};
const hash=b=>createHash("sha256").update(b).digest("hex");
const project=randomUUID(),asset=randomUUID(),job=randomUUID(),source=owner+"/"+project+"/long-subtitle-fixture.mp4",prefix=owner+"/"+project+"/"+job;
const title="Synthetic long subtitle preparation fixture";
assert.equal(checked(await db.from("profiles").select("id").eq("id",owner).single(),"PROFILE").id,owner);
for(const bucket of ["studio-private","studio-video-edit-audio"])assert.equal(checked(await db.storage.getBucket(bucket),"BUCKET").public,false);
const dir=await mkdtemp(join(tmpdir(),"crelavo-subtitle-fixture-"));
let created=false,summary;
try{
 const file=join(dir,"source.mp4");
 execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","lavfi","-i","color=c=blue:s=160x120:r=10:d=599","-f","lavfi","-i","sine=frequency=440:sample_rate=16000:duration=599","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-shortest",file],{timeout:60000});
 const bytes=await readFile(file),proof=await verifySubtitleSource(bytes);assert(proof.durationMs>=599000&&proof.durationMs<=600000);
 checked(await db.from("studio_projects").insert({id:project,user_id:owner,category:"video_tools",title}),"PROJECT");created=true;
 checked(await db.storage.from("studio-private").upload(source,bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"}),"SOURCE_UPLOAD");
 checked(await db.from("studio_assets").insert({id:asset,user_id:owner,project_id:project,kind:"video",label:title,bucket_id:"studio-private",object_path:source,content_type:"video/mp4",byte_size:bytes.length}),"ASSET");
 const env={PATH:e.PATH,HOME:e.HOME,NODE_ENV:"production",SUPABASE_URL:origin,SUPABASE_SERVICE_ROLE_KEY:e.MODEL_MEDIA_TEST_SERVICE_KEY,STUDIO_SUBTITLE_PREP_TEST_ENABLED:"1",STUDIO_SUBTITLE_LONG_TEST_ENABLED:"1",STUDIO_VIDEO_EDIT_FIXTURE_OWNER_ID:owner,STUDIO_SUBTITLE_PREPARATION_JOB_ID:job};
 const proofChild=spawnSync(process.execPath,["scripts/studio-subtitle-long-proof-once.mjs",project,asset],{env,encoding:"utf8",timeout:240000,maxBuffer:200000});
 if(proofChild.status!==0)throw Error("LONG_PROOF_FAILED");
 const persisted=checked(await db.from("studio_subtitle_source_proofs").select("sha256,duration_ms,bytes,object_path").eq("asset_id",asset).eq("user_id",owner).single(),"PROOF_READ");
 assert.equal(persisted.sha256,proof.sha256);assert.equal(persisted.duration_ms,proof.durationMs);assert.equal(Number(persisted.bytes),bytes.length);assert.equal(persisted.object_path,source);
 checked(await db.from("studio_subtitle_preparation_jobs").insert({id:job,user_id:owner,project_id:project,asset_id:asset,source_sha256:proof.sha256,duration_ms:proof.durationMs}),"JOB");
 assert.equal(checked(await db.rpc("studio_subtitle_long_test_claim",{p_user:randomUUID(),p_id:job,p_token:randomUUID()}),"WRONG_OWNER"),false);
 assert.equal(checked(await db.rpc("studio_subtitle_test_claim",{p_user:owner,p_id:job,p_token:randomUUID()}),"SHORT_CLAIM"),false);
 const child=spawnSync(process.execPath,["scripts/studio-subtitle-preparation-worker.mjs"],{env,encoding:"utf8",timeout:600000,maxBuffer:200000});
 if(child.status!==0)throw Error("SUBTITLE_WORKER_FAILED:"+String(child.stderr||"").trim().slice(0,160));
 const result=checked(await db.from("studio_subtitle_preparation_jobs").select("state,duration_ms,claim_token").eq("id",job).eq("user_id",owner).single(),"JOB_READ");
 assert.equal(result.state,"prepared");assert.equal(result.duration_ms,proof.durationMs);
 assert.equal(checked(await db.rpc("studio_subtitle_long_test_claim",{p_user:owner,p_id:job,p_token:randomUUID()}),"SECOND_CLAIM"),false);
 const chunks=checked(await db.from("studio_subtitle_preparation_chunks").select("*").eq("job_id",job).order("chunk_index"),"CHUNKS");
 assert.equal(chunks.length,5);let cursor=0,wavBytes=0;
 for(let i=0;i<chunks.length;i++){
  const c=chunks[i];assert.equal(c.chunk_index,i);assert.equal(c.offset_ms,cursor);assert.equal(c.object_path,prefix+"/"+i+"-"+c.sha256+".wav");
  assert.equal(c.duration_ms,Math.min(120000,proof.durationMs-cursor));
  const stored=checked(await db.storage.from("studio-video-edit-audio").download(c.object_path),"WAV_READ");
  const wav=Buffer.from(await stored.arrayBuffer());assert.equal(wav.length,c.bytes);assert.equal(hash(wav),c.sha256);assert.equal(wav.toString("ascii",0,4),"RIFF");assert.equal(wav.toString("ascii",8,12),"WAVE");
  cursor+=c.duration_ms;wavBytes+=wav.length;
 }
 assert.equal(cursor,proof.durationMs);
 summary={sourceBytes:bytes.length,wavBytes,durationMs:proof.durationMs,chunkCount:chunks.length,wrongOwnerRejected:true,duplicateClaimRejected:true,privateReadbackVerified:true};

}finally{
 try{
  if(created){
   // Prefix is newly generated for this fixture; never sweep a user directory.
   const files=checked(await db.storage.from("studio-video-edit-audio").list(prefix,{limit:121}),"AUDIO_LIST");
   assert(files.length<=120&&files.every(f=>/^[0-9]{1,3}-[a-f0-9]{64}\.wav$/.test(f.name)),"Unexpected fixture object");
   if(files.length)checked(await db.storage.from("studio-video-edit-audio").remove(files.map(f=>prefix+"/"+f.name)),"AUDIO_CLEANUP");
   assert.equal(checked(await db.storage.from("studio-video-edit-audio").list(prefix,{limit:1}),"AUDIO_EMPTY").length,0);
   checked(await db.from("studio_subtitle_preparation_jobs").delete().eq("id",job).eq("user_id",owner).eq("project_id",project).eq("asset_id",asset),"JOB_CLEANUP");
   checked(await db.from("studio_subtitle_source_proofs").delete().eq("asset_id",asset).eq("user_id",owner).eq("project_id",project),"PROOF_CLEANUP");
   checked(await db.storage.from("studio-private").remove([source]),"SOURCE_CLEANUP");
   assert.equal(checked(await db.storage.from("studio-private").list(owner+"/"+project,{limit:1}),"SOURCE_EMPTY").length,0);
   checked(await db.from("studio_projects").delete().eq("id",project).eq("user_id",owner).eq("title",title).eq("category","video_tools"),"PROJECT_CLEANUP");
   assert.equal(checked(await db.from("studio_projects").select("id").eq("id",project),"PROJECT_EMPTY").length,0);
   assert.equal(checked(await db.from("studio_subtitle_preparation_jobs").select("id").eq("id",job),"JOB_EMPTY").length,0);
  }
 }finally{await rm(dir,{recursive:true,force:true});}
}
assert(summary);
console.log(JSON.stringify({suite:"isolated-long-subtitle-preparation-v1",revision:e.RAILWAY_GIT_COMMIT_SHA,...summary,cleanupPassed:true,paidDispatch:false,creditsChanged:false}));
