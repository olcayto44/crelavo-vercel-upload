"use strict";
// Real isolated auth, storage, credit and route-handler acceptance.
// Real previously generated TTS MP3 + synthetic FFmpeg MP4. Fixture costs only.
const assert=require("node:assert/strict"),{createClient}=require("@supabase/supabase-js"),{randomUUID,randomBytes,createHash}=require("node:crypto"),{execFileSync}=require("node:child_process"),{mkdtempSync,readFileSync,rmSync}=require("node:fs"),{tmpdir}=require("node:os"),{join}=require("node:path"),{load}=require("./studio-agent-test-loader.cjs");
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",suite="media-delivery-auth-20261205-v1",bucket="studio-media-results-private",table="studio_media_delivery_acceptance";
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const sha=b=>createHash("sha256").update(b).digest("hex");
function ok(r,code){if(r.error)throw Error(code);return r.data;}
async function main(){
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!=="feat/studio-live-video-settings-20261129"||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_MEDIA_ACCEPTANCE_ONCE!==suite)return "disabled";
 const key=e.STUDIO_AGENT_TEST_SERVICE_KEY,pub=e.STUDIO_CLOUD_IMAGE_TEST_PUBLIC_KEY;
 if(!key||!pub?.startsWith("sb_publishable_")||key===pub)return "configuration_missing";
 const admin=createClient(origin,key,opts),store=admin.storage.from(bucket);
 const b=ok(await admin.storage.getBucket(bucket),"bucket");
 if(b.public!==false||Number(b.file_size_limit)!==50000000)return "bucket_unverified";
 const claim=await admin.from(table).insert({suite}).select("suite").single();if(claim.error)return "already_claimed_or_unverified";
 const users=[],jobs=[],projects=[],paths=[],tariffs=[],clients=[];let phase="setup",success=false,clean=true;const evidence={fixtureOnly:true,paidDispatch:false,realProviderCostVerified:false,actualCustomerCreditsChanged:false,mp3Source:"previous_real_elevenlabs",mp4Source:"synthetic_ffmpeg",tests:[]};
 const dir=mkdtempSync(join(tmpdir(),"crelavo-media-auth-"));
 async function fixture(){
  const email="crelavo-media-auth-"+randomUUID()+"@example.test",password=randomBytes(32).toString("base64url")+"Aa1!";
  const u=ok(await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{crelavo_media_fixture:suite}}),"create_user").user;
  if(!u?.id)throw Error("fixture_id");users.push(u.id);
  ok(await admin.from("profiles").upsert({id:u.id,email,role:"user"},{onConflict:"id"}),"profile");
  const client=createClient(origin,pub,opts);clients.push(client);
  const auth=ok(await client.auth.signInWithPassword({email,password}),"sign_in");assert.equal(auth.user.id,u.id);
  assert.equal(ok(await client.auth.getUser(),"get_user").user.id,u.id);
  return {id:u.id,token:auth.session.access_token,client};
 }
 try{
  phase="fixture_login";const owner=await fixture(),other=await fixture();evidence.tests.push("two_verified_real_sessions");
  e.NEXT_PUBLIC_SUPABASE_URL=origin;e.NEXT_PUBLIC_SUPABASE_ANON_KEY=pub;e.SUPABASE_SERVICE_ROLE_KEY=key;e.STUDIO_MEDIA_DELIVERY_TEST_ENABLED="1";e.STUDIO_MEDIA_DELIVERY_TEST_USER_ID=owner.id;
  const status=load("src/app/api/studio/media-rehearsal-status/route.ts").GET,delivery=load("src/app/api/studio/media-rehearsal-delivery/route.ts").GET;
  const req=(path,token)=>new Request("https://crelavo.example.test"+path,{headers:token?{authorization:"Bearer "+token}:{}});
  ok(await admin.from("credit_balances").upsert({user_id:owner.id,balance:100,reserved:0,bonus_credits:100,current_subscription_credits:0,rolled_over_credits:0,topup_credits:0},{onConflict:"user_id"}),"wallet");
  phase="prepare_real_files";
  const receipt=ok(await admin.from("studio_elevenlabs_acceptance").select("evidence").eq("suite","elevenlabs-tts-20261204-v1").eq("state","artifact_verified").single(),"tts_receipt").evidence;
  const mp3=Buffer.from(await ok(await admin.storage.from("studio-narration-test-private").download(receipt.path),"real_mp3").arrayBuffer());
  assert.equal(sha(mp3),receipt.sha256);assert.equal(mp3.length,receipt.bytes);
  const ffmpeg=require("ffmpeg-static"),mp4path=join(dir,"fixture.mp4");
  execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s=320x240:r=24:d=2","-f","lavfi","-i","sine=frequency=440:duration=2","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-shortest","-movflags","+faststart","-y",mp4path],{timeout:30000,stdio:"ignore"});
  execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-xerror","-i",mp4path,"-f","null","-"],{timeout:20000,stdio:"ignore"});
  const mp4=readFileSync(mp4path);
  for(const x of [{operation:"narration",category:"voice_clone",mime:"audio/mpeg",ext:"mp3",bytes:mp3,duration:receipt.durationMs,provider:"elevenlabs"},{operation:"avatar_video",category:"avatar",mime:"video/mp4",ext:"mp4",bytes:mp4,duration:2000,provider:"heygen"}]){
   phase="job_"+x.ext;const project=randomUUID(),job=randomUUID(),version="fixture-"+job,approval=sha(Buffer.from("approval:"+job)),requestHash=sha(Buffer.from("request:"+job)),providerId="fixture-"+job,hash=sha(x.bytes),path=owner.id+"/"+project+"/"+job+"/"+hash+"."+x.ext;
   projects.push(project);jobs.push(job);tariffs.push(version);paths.push(path);
   ok(await admin.from("studio_projects").insert({id:project,user_id:owner.id,category:x.category,title:"Media acceptance fixture"}),"project");
   ok(await admin.from("studio_media_rehearsal_tariffs").insert({version,operation:x.operation,credits:20,max_micro_usd:100000,enabled:true}),"tariff");
   ok(await admin.from("studio_media_rehearsal_jobs").insert({id:job,user_id:owner.id,project_id:project,operation:x.operation,tariff_version:version,approval_hash:approval,credits:20,max_micro_usd:100000}),"job");
   const transition=async action=>ok(await admin.rpc("studio_media_rehearsal_transition",{p_user:owner.id,p_job:job,p_approval:approval,p_action:action}),"transition");
   assert.equal(await transition("reserve"),"reserved");
   ok(await admin.from("studio_media_dispatch_attempts").insert({job_id:job,request_hash:requestHash,provider:x.provider}),"attempt");
   assert.equal(ok(await admin.rpc("studio_media_claim_dispatch",{p_user:owner.id,p_job:job,p_approval:approval,p_hash:requestHash,p_provider:x.provider}),"claim"),true);
   assert.equal(ok(await admin.rpc("studio_media_record_dispatch",{p_user:owner.id,p_job:job,p_approval:approval,p_hash:requestHash,p_provider_id:providerId}),"receipt"),true);
   ok(await store.upload(path,x.bytes,{contentType:x.mime,upsert:false,cacheControl:"0"}),"upload");
   const copy=ok(await store.download(path),"private_readback");assert.equal(sha(Buffer.from(await copy.arrayBuffer())),hash);
   phase="auth_denial_"+x.ext;
   assert((await owner.client.storage.from(bucket).download(path)).error);assert((await other.client.storage.from(bucket).download(path)).error);
   assert((await owner.client.storage.from(bucket).createSignedUrl(path,60)).error);
   assert((await owner.client.storage.from(bucket).upload(path+".forged",x.bytes,{contentType:x.mime})).error);
   assert.equal(ok(await admin.rpc("studio_media_record_verified_artifact",{p_user:owner.id,p_job:job,p_approval:approval,p_provider_id:providerId,p_sha:hash,p_bytes:x.bytes.length,p_mime:x.mime,p_duration_ms:x.duration}),"artifact"),true);
   const endpoint="/api/studio/media-rehearsal-delivery?job="+job;
   assert.equal((await delivery(req(endpoint,owner.token))).status,404);
   assert.equal((await delivery(req(endpoint,other.token))).status,403);assert.equal((await delivery(req(endpoint))).status,401);
   const listPath="/api/studio/media-rehearsal-status?category="+x.category;
   const before=await (await status(req(listPath,owner.token))).json();assert.equal(before.entries.find(j=>j.id===job).downloadEnabled,false);
   assert.equal(await transition("settle"),"cost_review_required");
   phase="fixture_settlement_"+x.ext;
   // Deliberately synthetic evidence and credits: never counts as actual provider cost.
   ok(await admin.from("studio_media_rehearsal_costs").insert({job_id:job,provider_request_id:providerId,artifact_sha:hash,evidence_ref:"fixture-only-"+job,actual_micro_usd:50000,source:"reviewed_provider_usage"}),"fixture_cost");
   assert.equal(await transition("settle"),"settled");assert.equal(await transition("settle"),"already_settled");
   const after=await (await status(req(listPath,owner.token))).json();assert.equal(after.entries.find(j=>j.id===job).downloadEnabled,true);
   phase="signed_delivery_"+x.ext;
   const response=await delivery(req(endpoint,owner.token));assert.equal(response.status,200);const d=await response.json();assert.equal(d.sha256,hash);assert.equal(d.mime,x.mime);assert.equal(d.bytes,x.bytes.length);
   const file=await fetch(d.downloadUrl,{redirect:"error",signal:AbortSignal.timeout(15000)});assert(file.ok);assert.equal(sha(Buffer.from(await file.arrayBuffer())),hash);
   evidence.tests.push(x.ext+"_owner_denial_before_settlement",x.ext+"_foreign_and_unsigned_denial",x.ext+"_reviewed_fixture_debit_once",x.ext+"_real_signed_readback");
  }
  phase="final_wallet";const wallet=ok(await admin.from("credit_balances").select("balance,reserved").eq("user_id",owner.id).single(),"wallet_check");assert.equal(wallet.balance,60);assert.equal(wallet.reserved,0);evidence.tests.push("exact_fixture_wallet_balance");success=true;
 }catch{evidence.failurePhase=phase;}
 finally{
  for(const c of clients){try{await c.auth.signOut()}catch{clean=false}}
  for(const path of paths){try{ok(await store.remove([path,path+".forged"]),"remove");}catch{clean=false}}
  for(const job of jobs){for(const t of ["studio_media_rehearsal_costs","studio_media_dispatch_attempts","studio_media_rehearsal_jobs"]){try{ok(await admin.from(t).delete().eq(t==="studio_media_rehearsal_jobs"?"id":"job_id",job),"delete_job");}catch{clean=false}}}
  for(const v of tariffs){try{ok(await admin.from("studio_media_rehearsal_tariffs").delete().eq("version",v),"delete_tariff")}catch{clean=false}}
  for(const u of users){try{for(const t of ["credit_events","credit_balances","studio_projects"]){ok(await admin.from(t).delete().eq("user_id",u),"delete_user_rows")}ok(await admin.from("profiles").delete().eq("id",u),"delete_profile");ok(await admin.auth.admin.deleteUser(u),"delete_user")}catch{clean=false}}
  rmSync(dir,{recursive:true,force:true});
 }
 evidence.cleanupPassed=clean;const state=success&&clean?"verified":"review_required";
 ok(await admin.from(table).update({state,evidence,completed_at:new Date().toISOString()}).eq("suite",suite).eq("state","claimed").select("suite").single(),"acceptance_receipt");
 return state+"_"+(evidence.failurePhase||"all_checks")+(clean?"_clean":"_cleanup_review");
}
main().then(x=>console.log("MEDIA_DELIVERY_AUTH_RESULT "+x)).catch(()=>console.log("MEDIA_DELIVERY_AUTH_RESULT unconfirmed"));
