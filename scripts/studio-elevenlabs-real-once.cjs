"use strict";
// One short non-cloned stock voice, only existing included quota; no customer billing.
const {createClient}=require("@supabase/supabase-js"),{createHash}=require("node:crypto"),{execFileSync}=require("node:child_process"),{mkdtempSync,writeFileSync,rmSync}=require("node:fs"),{tmpdir}=require("node:os"),{join}=require("node:path");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",branch="feat/studio-live-video-settings-20261129",suite="elevenlabs-tts-20261204-v1",voice="JBFqnCBsd6RMkjVDRZzb",model="eleven_multilingual_v2",script="Merhaba, Crelavo.",bucket="studio-narration-test-private";
const digest=b=>createHash("sha256").update(b).digest("hex");
const checked=(r,code)=>{if(r.error)throw Error(code);return r.data};
async function read(res,max){const reader=res.body?.getReader();if(!reader)throw Error("missing_body");let n=0,parts=[];try{for(;;){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>max)throw Error("size_limit");parts.push(Buffer.from(x.value));}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}return Buffer.concat(parts,n);}
async function main(){
 const e=process.env;
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!==branch||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_ELEVENLABS_ACCEPTANCE_ONCE!==suite)return "disabled";
 const key=e.ELEVENLABS_API_KEY||e.ELEVENLABS_KEY,service=e.STUDIO_AGENT_TEST_SERVICE_KEY;
 if(!key||!service)return "configuration_missing";
 const db=createClient(origin,service,{auth:{persistSession:false,autoRefreshToken:false}}),table=db.from("studio_elevenlabs_acceptance");
 if(checked(await table.select("state").eq("suite",suite).maybeSingle(),"journal_read"))return "already_claimed";
 const config=checked(await db.storage.getBucket(bucket),"bucket_read");if(config.public!==false||Number(config.file_size_limit)<15000000||!config.allowed_mime_types?.includes("audio/mpeg"))return "private_bucket_unverified";
 let ffmpeg;try{ffmpeg=require("ffmpeg-static");if(!ffmpeg)return "ffmpeg_missing";execFileSync(ffmpeg,["-version"],{timeout:5000,stdio:"ignore"});}catch{return "ffmpeg_unavailable";}
 const headers={"xi-api-key":key,Accept:"application/json"};
 async function get(path){const res=await fetch("https://api.elevenlabs.io"+path,{method:"GET",headers,redirect:"error",signal:AbortSignal.timeout(15000)});if(!res.ok){await res.body?.cancel();throw Error("preflight_http_"+res.status);}return JSON.parse((await read(res,2000000)).toString("utf8"));}
 let sub,v,models;try{[sub,v,models]=await Promise.all([get("/v1/user/subscription"),get("/v1/voices/"+voice),get("/v1/models")]);}catch(err){return /^preflight_http_\d+$/.test(err.message)?err.message:"preflight_unverified";}
 if(v.voice_id!==voice||v.category!=="premade"||(v.safety_control!=null&&v.safety_control!=="NONE"))return "stock_voice_unverified";
 if(!Array.isArray(models)||!models.some(m=>m.model_id===model&&m.can_do_text_to_speech===true&&m.requires_alpha_access!==true))return "model_unverified";
 if(!Number.isSafeInteger(sub.character_count)||!Number.isSafeInteger(sub.character_limit)||sub.character_count<0||sub.character_limit-sub.character_count<100||sub.tier==="free")return "included_paid_quota_unverified";
 const claim=await table.insert({suite,state:"claimed",evidence:{model,characters:script.length,customerCreditsChanged:false,actualCostVerified:false}});
 if(claim.error)return claim.error.code==="23505"?"already_claimed":"claim_unconfirmed";
 const finish=async(state,evidence)=>{checked(await table.update({state,evidence,completed_at:new Date().toISOString()}).eq("suite",suite).eq("state","claimed").select("suite").single(),"journal_update");return state;};
 const dir=mkdtempSync(join(tmpdir(),"crelavo-eleven-real-"));let phase="dispatch",requestId=null,characterCost=null;
 try{
  const res=await fetch("https://api.elevenlabs.io/v1/text-to-speech/"+voice+"?output_format=mp3_44100_128",{method:"POST",headers:{"xi-api-key":key,"Content-Type":"application/json",Accept:"audio/mpeg"},redirect:"error",signal:AbortSignal.timeout(35000),body:JSON.stringify({text:script,model_id:model})});
  const rid=res.headers.get("request-id"),cost=res.headers.get("character-cost");if(rid&&/^[A-Za-z0-9_-]{1,160}$/.test(rid))requestId=rid;if(cost&&/^\d{1,8}$/.test(cost))characterCost=Number(cost);
  if(!res.ok||res.headers.get("content-type")?.split(";")[0]!=="audio/mpeg")throw Error("tts_response_unverified");
  phase="decode";const bytes=await read(res,15000000),sha=digest(bytes),file=join(dir,"voice.mp3");
  if(bytes.length<128||!(bytes.toString("ascii",0,3)==="ID3"||(bytes[0]===255&&(bytes[1]&224)===224)))throw Error("invalid_mp3");
  writeFileSync(file,bytes,{mode:0o600});
  const log=execFileSync(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-protocol_whitelist","file,pipe","-f","mp3","-i",file,"-map","0:a:0","-progress","pipe:1","-nostats","-f","null","-"],{encoding:"utf8",timeout:20000,maxBuffer:1000000});
  const durationMs=Math.round(Number([...log.matchAll(/^out_time_us=(\d+)$/gm)].at(-1)?.[1])/1000);
  if(!/^progress=end$/m.test(log)||!Number.isSafeInteger(durationMs)||durationMs<250||durationMs>20000)throw Error("decode_duration_unverified");
  phase="storage";const path="provider-pilots/"+suite+"/"+sha+".mp3",store=db.storage.from(bucket);
  checked(await store.upload(path,bytes,{contentType:"audio/mpeg",upsert:false,cacheControl:"0"}),"upload");
  const saved=checked(await store.download(path),"private_readback");if(saved.size!==bytes.length||digest(Buffer.from(await saved.arrayBuffer()))!==sha)throw Error("private_integrity");
  const signed=new URL(checked(await store.createSignedUrl(path,60),"signed_link").signedUrl);if(signed.origin!==origin||signed.pathname!=="/storage/v1/object/sign/"+bucket+"/"+path||!signed.searchParams.get("token")||[...signed.searchParams.keys()].some(x=>x!=="token"))throw Error("signed_scope");
  const download=await fetch(signed,{redirect:"error",signal:AbortSignal.timeout(15000)});if(!download.ok||digest(await read(download,15000000))!==sha)throw Error("signed_integrity");
  const unsigned=await fetch(origin+"/storage/v1/object/public/"+bucket+"/"+path,{redirect:"error",signal:AbortSignal.timeout(10000)});await unsigned.body?.cancel();if(unsigned.ok)throw Error("unsigned_access");
  return await finish("artifact_verified",{model,characters:script.length,providerRequestId:requestId,providerReportedCharacterCost:characterCost,sha256:sha,bytes:bytes.length,durationMs,path,technicalDecodePassed:true,privateReadback:true,signedReadback:true,unsignedDenied:true,semanticReviewRequired:true,actualCostVerified:false,customerCreditsChanged:false});
 }catch{return await finish("review_required",{model,characters:script.length,phase,providerRequestId:requestId,providerReportedCharacterCost:characterCost,actualCostVerified:false,customerCreditsChanged:false,mayResubmit:false});}
 finally{rmSync(dir,{recursive:true,force:true});}
}
main().then(code=>console.log("ELEVENLABS_ACCEPTANCE_RESULT "+code)).catch(()=>{console.log("ELEVENLABS_ACCEPTANCE_RESULT journal_or_scope_unconfirmed");process.exitCode=1;});
