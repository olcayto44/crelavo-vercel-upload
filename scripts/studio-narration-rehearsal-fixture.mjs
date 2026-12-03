// Synthetic review fixture. Never imports the paid transport or calls a provider.
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createClient} from "@supabase/supabase-js";
import {verifyNarrationAudio} from "./studio-narration-audio-proof.mjs";
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",owner=e.MODEL_MEDIA_PILOT_USER_ID,revision=e.RAILWAY_GIT_COMMIT_SHA;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,hash=b=>createHash("sha256").update(b).digest("hex");
assert(e.VERCEL_ENV!=="production"&&e.MODEL_MEDIA_TEST_DATABASE_URL===origin&&e.MODEL_MEDIA_TEST_DATABASE_ORIGIN===origin&&e.STUDIO_REUSE_REHEARSAL_NARRATION==="1"&&uuid.test(owner||"")&&e.MODEL_MEDIA_TEST_SERVICE_KEY&&/^[a-f0-9]{40}$/.test(revision||""));
const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const checked=(r,label)=>{if(r.error)throw Error(label);return r.data;};
assert.equal(checked(await db.from("profiles").select("id").eq("id",owner).single(),"PROFILE").id,owner);
const bucket="studio-narration-test-private",existing=checked(await db.storage.listBuckets(),"BUCKET_LIST");
if(!existing.some(x=>x.id===bucket))checked(await db.storage.createBucket(bucket,{public:false,fileSizeLimit:15000000,allowedMimeTypes:["audio/mpeg"]}),"BUCKET_CREATE");
const config=checked(await db.storage.getBucket(bucket),"BUCKET");
assert.equal(config.public,false);assert.equal(Number(config.file_size_limit),15000000);assert.deepEqual(config.allowed_mime_types,["audio/mpeg"]);
const store=db.storage.from(bucket),dir=await mkdtemp(join(tmpdir(),"crelavo-narration-rehearsal-"));
const run=randomUUID(),project=randomUUID(),job=randomUUID(),token=randomUUID(),alias="fixture-"+run,evidence=hash("synthetic-tone:"+run),approval=hash("approval:"+run),request=hash("request:"+run);
const v=db.from("studio_narration_rehearsal_voices"),j=db.from("studio_narration_rehearsal_jobs");
let key="",proof,uploaded=false;
const claim=(user,ap=approval)=>db.rpc("studio_narration_rehearsal_claim",{p_user:user,p_job:job,p_request_hash:request,p_approval_hash:ap,p_token:token});
const setStatus=state=>db.from("studio_narration_rehearsal_voices").update({status:state}).eq("user_id",owner).eq("alias",alias).eq("version",1);
try{
 const audio=join(dir,"fixture.mp3");
 execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","lavfi","-i","sine=frequency=440:sample_rate=44100:duration=2","-c:a","libmp3lame","-b:a","128k",audio],{timeout:30000});
 const bytes=await readFile(audio);proof=await verifyNarrationAudio(bytes,hash(bytes));
 checked(await db.from("studio_projects").insert({id:project,user_id:owner,category:"voice_clone",title:"Synthetic narration rehearsal"}),"PROJECT");
 checked(await v.insert({user_id:owner,alias,version:1,provider_voice_id:"FixtureVoice",evidence_hash:evidence,status:"verified"}),"VOICE");
 checked(await j.insert({id:job,user_id:owner,project_id:project,voice_alias:alias,voice_version:1,voice_evidence_hash:evidence,approval_hash:approval,request_hash:request,expires_at:new Date(Date.now()+300000).toISOString()}),"JOB");
 assert.equal(checked(await claim(randomUUID()),"OTHER_OWNER"),false);
 assert.equal(checked(await claim(owner,"a".repeat(64)),"BAD_APPROVAL"),false);
 checked(await setStatus("revoked"),"REVOKE");assert.equal(checked(await claim(owner),"REVOKED"),false);
 checked(await setStatus("verified"),"RESTORE_FIXTURE");assert.equal(checked(await claim(owner),"CLAIM"),true);assert.equal(checked(await claim(owner),"DUPLICATE"),false);
 key=owner+"/"+project+"/"+job+"/"+proof.sha256+".mp3";uploaded=true;
 checked(await store.upload(key,bytes,{contentType:"audio/mpeg",upsert:false,cacheControl:"0"}),"UPLOAD");
 const data=checked(await store.download(key),"READBACK");assert.equal(data.size,bytes.length);assert.equal(hash(Buffer.from(await data.arrayBuffer())),proof.sha256);
 const publicResponse=await fetch(origin+"/storage/v1/object/public/"+bucket+"/"+key,{redirect:"error",signal:AbortSignal.timeout(15000)});assert(!publicResponse.ok);
 const signed=new URL(checked(await store.createSignedUrl(key,60),"SIGNED").signedUrl);assert.equal(signed.origin,origin);assert.equal(signed.pathname,"/storage/v1/object/sign/"+bucket+"/"+key);assert(signed.searchParams.get("token"));assert.deepEqual([...signed.searchParams.keys()],["token"]);
 const response=await fetch(signed,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});assert(response.ok);assert.equal(response.headers.get("content-type")?.split(";")[0],"audio/mpeg");const received=Buffer.from(await response.arrayBuffer());assert.equal(received.length,bytes.length);assert.equal(hash(received),proof.sha256);
 const record=()=>db.rpc("studio_narration_rehearsal_record",{p_user:owner,p_job:job,p_token:token,p_hash:proof.sha256,p_bytes:proof.bytes,p_duration:proof.durationMs});
 checked(await setStatus("revoked"),"REVOKE_REVIEW");assert.equal(checked(await record(),"REVOKED_REVIEW"),false);
 checked(await setStatus("verified"),"RESTORE_REVIEW_FIXTURE");assert.equal(checked(await record(),"RECORD"),true);assert.equal(checked(await record(),"REPLAY"),false);
 const saved=checked(await db.from("studio_narration_rehearsal_jobs").select("state,result_hash,result_bytes,duration_ms").eq("id",job).eq("user_id",owner).single(),"SAVED");
 assert.equal(saved.state,"artifact_review");assert.equal(saved.result_hash,proof.sha256);assert.equal(saved.result_bytes,proof.bytes);assert.equal(saved.duration_ms,proof.durationMs);
}finally{
 try{
  if(uploaded){checked(await store.remove([key]),"REMOVE_AUDIO");const i=key.lastIndexOf("/"),name=key.slice(i+1);assert(!checked(await store.list(key.slice(0,i),{limit:10,search:name}),"LIST").some(x=>x.name===name));}
  checked(await db.from("studio_narration_rehearsal_jobs").delete().eq("id",job).eq("user_id",owner).eq("project_id",project),"REMOVE_JOB");
  checked(await db.from("studio_narration_rehearsal_voices").delete().eq("user_id",owner).eq("alias",alias).eq("version",1),"REMOVE_VOICE");
  checked(await db.from("studio_projects").delete().eq("id",project).eq("user_id",owner).eq("category","voice_clone").eq("title","Synthetic narration rehearsal"),"REMOVE_PROJECT");
  assert.equal(checked(await db.from("studio_narration_rehearsal_jobs").select("id").eq("id",job),"JOB_EMPTY").length,0);
  assert.equal(checked(await db.from("studio_narration_rehearsal_voices").select("alias").eq("user_id",owner).eq("alias",alias),"VOICE_EMPTY").length,0);
  assert.equal(checked(await db.from("studio_projects").select("id").eq("id",project),"PROJECT_EMPTY").length,0);
 }finally{await rm(dir,{recursive:true,force:true});}
}
checked(await db.from("studio_narration_rehearsal_receipts").insert({run_id:run,revision,audio_sha256:proof.sha256,audio_bytes:proof.bytes,duration_ms:proof.durationMs,owner_rejected:true,approval_rejected:true,duplicate_rejected:true,revoked_rejected:true,private_readback:true,unsigned_denied:true,signed_readback:true,cleanup_passed:true,paid_dispatch:false,credits_changed:false}),"RECEIPT");
console.log(JSON.stringify({suite:"isolated-narration-rehearsal-v1",run,revision,bytes:proof.bytes,durationMs:proof.durationMs,cleanup:true,paidDispatch:false}));
