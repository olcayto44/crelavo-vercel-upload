"use strict";
// One-shot isolated acceptance audit: never submit a provider request or modify wallet/storage.
const {createHash}=require("node:crypto"),{execFileSync}=require("node:child_process"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const root="https://bwzxdxqgrgbsvndinmrv.supabase.co",env=process.env;
const sha=b=>createHash("sha256").update(b).digest("hex");
const check=(v,c)=>{if(!v)throw Error(c)};
const MAX=50*1024*1024;
async function main(){
 if(env.CRELAVO_CLOSURE_AUDIT_ENABLED!=="1"){console.log("CLOSURE_AUDIT disabled");return}
 check(env.RAILWAY_ENVIRONMENT_NAME==="staging"&&env.MODEL_MEDIA_TEST_DATABASE_URL===root&&env.MODEL_MEDIA_TEST_DATABASE_ORIGIN===root&&env.VERCEL_ENV!=="production","isolated_scope_required");
 const key=env.MODEL_MEDIA_TEST_SERVICE_KEY;check(typeof key==="string"&&key.length>40,"isolated_key_required");
 const headers={apikey:key,Authorization:"Bearer "+key,Accept:"application/json"};
 async function bounded(url,max,options={}){check(new URL(url).origin===root,"origin_mismatch");const res=await fetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(30000)});if(!res.ok){await res.body?.cancel().catch(()=>{});throw Error("http_"+res.status)}const reader=res.body.getReader(),chunks=[];let n=0;try{for(;;){const x=await reader.read();if(x.done)break;n+=x.value.length;check(n<=max,"size_limit");chunks.push(x.value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}return Buffer.concat(chunks,n)}
 async function json(url,options={}){return JSON.parse((await bounded(url,2*1024*1024,{headers,...options})).toString("utf8"))}
 async function rows(table,params){return json(root+"/rest/v1/"+table+"?"+new URLSearchParams(params))}
 async function artifact(bucket,p,size,digest,type,expected={}){
  check(["central-video-private","studio-narration-test-private","studio-stability-pilot-private"].includes(bucket),"bucket_invalid");
  check(typeof p==="string"&&p.length<=512&&p.split("/").every(s=>s!==""&&s!==".."&&s!=="."&&/^[a-zA-Z0-9_.-]+$/.test(s)),"path_invalid");
  check(Number.isSafeInteger(size)&&size>16&&size<=MAX&&/^[a-f0-9]{64}$/.test(digest),"receipt_invalid");
  const config=await json(root+"/storage/v1/bucket/"+bucket);check(config.public===false,"bucket_not_private");
  const suffix=bucket+"/"+p.split("/").map(encodeURIComponent).join("/");
  const b=await bounded(root+"/storage/v1/object/authenticated/"+suffix,size,{headers});
  check(b.length===size&&sha(b)===digest,"artifact_hash_mismatch");
  const denied=await fetch(root+"/storage/v1/object/public/"+suffix,{redirect:"error",signal:AbortSignal.timeout(15000)});await denied.body?.cancel().catch(()=>{});check(!denied.ok,"public_access_not_denied");
  const signed=await json(root+"/storage/v1/object/sign/"+suffix,{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:60})});
  check(typeof signed.signedURL==="string"&&signed.signedURL.startsWith("/object/sign/"+suffix+"?"),"signed_url_invalid");
  const read=await bounded(root+"/storage/v1"+signed.signedURL,size);
  check(read.length===size&&sha(read)===digest,"signed_hash_mismatch");
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"closure-audit-")),file=path.join(dir,"artifact."+type);try{
   fs.writeFileSync(file,b,{mode:0o600});
   const run=(name,args)=>execFileSync(name,args,{timeout:20000,maxBuffer:1024*1024,stdio:["ignore","pipe","pipe"],env:{PATH:process.env.PATH||"/usr/bin:/bin",LANG:"C"}});
   const meta=JSON.parse(run("ffprobe",["-v","error","-protocol_whitelist","file,pipe","-show_streams","-show_format","-of","json",file]));
   const video=meta.streams.find(x=>x.codec_type==="video"),audio=meta.streams.find(x=>x.codec_type==="audio");
   if(type==="mp4"||type==="png")check(video&&video.width===expected.width&&video.height===expected.height,"dimensions_mismatch");
   if(type==="mp4"||type==="mp3"){check(audio,"missing_audio");const duration=Number(meta.format.duration);check(Number.isFinite(duration)&&Math.abs(duration-expected.duration)<=0.5,"duration_mismatch")}
   run("ffmpeg",["-nostdin","-v","error","-xerror","-protocol_whitelist","file,pipe","-i",file,"-f","null","-"]);
   return {bytes:b.length,hashVerified:true,privateReadback:true,unsignedDenied:true,signedReadback:true,decoded:true,...(video?{width:video.width,height:video.height}:{}),...(type==="mp4"||type==="mp3"?{durationSeconds:Number(meta.format.duration),audio:true}:{})}
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }
 const result={paidDispatch:false,creditsChanged:false,tests:{}};
 async function test(name,fn){try{result.tests[name]={ok:true,...await fn()}}catch(e){const code=String(e.message||"unknown");result.tests[name]={ok:false,reason:/^[a-z0-9_]{1,100}$/.test(code)?code:"audit_unconfirmed"}}}
 await test("magi2",async()=>{const a=await rows("studio_stage_steps",{select:"receipt",operation:"eq.video_generate",state:"eq.ready",limit:"10"});const r=a.map(x=>x.receipt).filter(x=>x?.provider==="poyo"&&x.model==="magi-2"&&x.delivery?.sha256==="4ff6649c91db88a8569c962ca860c4c427b20167d62f856c91ec51467072b6b3");check(r.length===1,"exact_receipt_unconfirmed");const d=r[0].delivery;check(d.status==="decoded_mp4"&&d.audioVerified===true,"receipt_quality_unconfirmed");return {...await artifact("central-video-private",d.path,Number(d.byteLength),d.sha256,"mp4",{width:1920,height:1080,duration:4}),providerCredits:Number(r[0].providerCredits),invoiceVerified:false}});
 await test("elevenlabs",async()=>{const r=await rows("studio_elevenlabs_acceptance",{select:"evidence",state:"eq.artifact_verified",limit:"2"});check(r.length===1,"exact_receipt_unconfirmed");const d=r[0].evidence;return {...await artifact("studio-narration-test-private",d.path,Number(d.bytes),d.sha256,"mp3",{duration:Number(d.durationMs)/1000}),actualCostVerified:d.actualCostVerified===true}});
 const stability=await rows("studio_stability_pilot_receipts",{select:"operation,evidence",state:"eq.artifact_verified",limit:"10"});
 for(const op of ["core","remove_background","erase_object","upscale"])await test("stability_"+op,async()=>{const r=stability.filter(x=>x.operation===op);check(r.length===1,"exact_receipt_unconfirmed");const d=r[0].evidence,t=d.receipt;return {...await artifact("studio-stability-pilot-private",d.path,Number(d.bytes),t.sha256,"png",{width:Number(t.width),height:Number(t.height)}),actualCostVerified:d.actualCostVerified===true}});
 await test("website",async()=>{const r=await rows("website_ai_jobs",{select:"state,artifact,reviewed_cost",state:"eq.settled",limit:"2"});check(r.length===1&&r[0].reviewed_cost&&Array.isArray(r[0].artifact?.files),"settled_website_unconfirmed");const files=r[0].artifact.files;check(files.length>0&&files.length<=100,"website_files_unconfirmed");return {fileCount:files.length,reviewedCostPresent:true,zipDownloadNotRetested:true}});
 console.log("CLOSURE_AUDIT "+JSON.stringify(result));
 if(Object.values(result.tests).some(x=>!x.ok))process.exitCode=1;
}
main().catch(e=>{console.error("CLOSURE_AUDIT "+(/^[a-z0-9_]{1,100}$/.test(e.message)?e.message:"unconfirmed"));process.exitCode=1});
