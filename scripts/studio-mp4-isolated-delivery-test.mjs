// Explicitly invoked one-shot test. No production queue, provider or credit calls.
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { randomUUID, createHash } from "node:crypto";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { runIsolatedFixtureJob } from "./studio-mp4-worker.mjs";

const target=new URL(process.env.SUPABASE_URL||"");
assert.equal(target.origin,"https://bwzxdxqgrgbsvndinmrv.supabase.co","Test database only");
assert.equal(target.pathname,"/");
assert(!target.username&&!target.password&&!target.search&&!target.hash);
assert.equal(process.env.STUDIO_MP4_ISOLATED_FIXTURE,"1");
const owner=process.env.STUDIO_MP4_FIXTURE_OWNER_ID||"";
assert(/^[0-9a-f-]{36}$/i.test(owner),"Explicit test profile required");
assert(process.env.SUPABASE_SERVICE_ROLE_KEY,"Private test credential required");
const db=createClient(target.origin,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false}});
const pid=randomUUID(),vid=randomUUID(),jid=randomUUID(),bucket="studio-private";
const source=owner+"/"+pid+"/fixture.mp4",output=owner+"/"+pid+"/renders/"+jid+".mp4";
const ffmpeg=process.env.FFMPEG_PATH||"ffmpeg",ffprobe=process.env.FFPROBE_PATH||"ffprobe";
const hash=b=>createHash("sha256").update(b).digest("hex");
function checked(response,label){if(response.error)throw Error(label);return response.data;}
const profile=checked(await db.from("profiles").select("id").eq("id",owner).single(),"FIXTURE_PROFILE_UNAVAILABLE");
assert.equal(profile.id,owner);
const info=checked(await db.storage.getBucket(bucket),"FIXTURE_BUCKET_UNAVAILABLE");assert.equal(info.public,false);
const dir=await mkdtemp(path.join(os.tmpdir(),"crelavo-mp4-isolated-"));
let created=false;
try{
 const file=path.join(dir,"source.mp4");
 execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-y","-f","lavfi","-i","color=c=blue:s=320x240:r=30:d=2","-f","lavfi","-i","sine=frequency=440:sample_rate=48000:duration=2","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-shortest",file],{timeout:60000});
 const bytes=await readFile(file);
 checked(await db.from("studio_projects").insert({id:pid,user_id:owner,category:"mp4_isolated_fixture",title:"Synthetic MP4 fixture"}),"FIXTURE_PROJECT_INSERT");
 created=true;
 checked(await db.storage.from(bucket).upload(source,bytes,{contentType:"video/mp4",upsert:false}),"FIXTURE_UPLOAD");
 const readback=checked(await db.storage.from(bucket).download(source),"FIXTURE_DOWNLOAD");
 assert.equal(hash(Buffer.from(await readback.arrayBuffer())),hash(bytes),"Input integrity");
 checked(await db.from("studio_assets").insert({user_id:owner,project_id:pid,kind:"video",label:"Synthetic video",bucket_id:bucket,object_path:source,content_type:"video/mp4",byte_size:bytes.length}),"FIXTURE_ASSET_INSERT");
 checked(await db.from("studio_timeline_versions").insert({id:vid,project_id:pid,user_id:owner,version_number:1,timeline:{clips:[{path:source,start:0,end:2,duration:2}],ratio:"16:9",resolution:480,includeAudio:true,fps:30}}),"FIXTURE_TIMELINE_INSERT");
 checked(await db.from("studio_render_jobs").insert({id:jid,user_id:owner,project_id:pid,timeline_version_id:vid,request_id:randomUUID(),max_attempts:1}),"FIXTURE_JOB_INSERT");
 const result=await runIsolatedFixtureJob(jid,owner,pid);
 assert.equal(result.output_bucket,bucket);assert.equal(result.output_path,output);
 const blob=checked(await db.storage.from(bucket).download(output),"OUTPUT_DOWNLOAD");
 const delivered=Buffer.from(await blob.arrayBuffer());
 assert(delivered.length>0);
 const signed=checked(await db.storage.from(bucket).createSignedUrl(output,60),"OUTPUT_SIGN");
 const url=new URL(signed.signedUrl);assert.equal(url.origin,target.origin);
 const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(30000)});
 assert(response.ok,"Signed delivery HTTP failure");
 assert.equal(hash(Buffer.from(await response.arrayBuffer())),hash(delivered),"Signed delivery integrity");
 const deliveredFile=path.join(dir,"delivered.mp4");await writeFile(deliveredFile,delivered);
 const probe=JSON.parse(execFileSync(ffprobe,["-v","error","-show_streams","-show_format","-of","json",deliveredFile],{encoding:"utf8",timeout:15000}));
 assert(probe.streams.some(s=>s.codec_type==="video"&&s.codec_name==="h264"&&s.width===854&&s.height===480));
 assert(probe.streams.some(s=>s.codec_type==="audio"&&s.codec_name==="aac"));
 assert(Math.abs(Number(probe.format.duration)-2)<.25);
 console.log(JSON.stringify({pass:true,mode:"isolated-fixture",sourceBytes:bytes.length,outputBytes:delivered.length,duration:Number(probe.format.duration),signedDelivery:true}));
}finally{
 try{
  if(created){
   checked(await db.storage.from(bucket).remove([source,output]),"FIXTURE_STORAGE_CLEANUP");
   checked(await db.from("studio_projects").delete().eq("id",pid).eq("user_id",owner).eq("category","mp4_isolated_fixture"),"FIXTURE_PROJECT_CLEANUP");
  }
 }finally{await rm(dir,{recursive:true,force:true});}
}
