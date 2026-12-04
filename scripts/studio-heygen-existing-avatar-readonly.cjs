"use strict";
// Read-only check of an existing, completed Crelavo-owned avatar showcase video.
// No generation, transfer to a third-party provider, credit debit or persistent media copy.
const {downloadApprovedVideo}=require("./business-video-result-download.cjs"),{readStatus}=require("./studio-heygen-media-result-worker.cjs"),{execFile}=require("node:child_process"),{promisify}=require("node:util"),{mkdtemp,writeFile,rm}=require("node:fs/promises"),{join}=require("node:path"),{tmpdir}=require("node:os"),{createHash}=require("node:crypto");
const exec=promisify(execFile),origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",id="b0578cda37b142c3bcc882bb97efec8d";
async function run(e=process.env){
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!=="feat/studio-live-video-settings-20261129"||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_HEYGEN_WALLET_READONLY!=="1")return {state:"disabled"};
 const key=e.HEYGEN_API_KEY;if(!key)return {state:"key_missing"};
 const proof={paidDispatch:false,actualCostVerified:false,semanticReviewRequired:true};
 const r=await fetch("https://api.heygen.com/v3/videos/"+id,{method:"GET",headers:{"X-Api-Key":key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000),cache:"no-store"});
 if(!r.ok){await r.body?.cancel();return {...proof,state:"existing_video_status_unverified",http:r.status};}
 const rd=r.body?.getReader();if(!rd)return {...proof,state:"status_body_missing"};
 let n=0,chunks=[];try{for(;;){const x=await rd.read();if(x.done)break;n+=x.value.length;if(n>65536)throw Error("status_response_limit");chunks.push(Buffer.from(x.value));}}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}
 const raw=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 let status;try{status=readStatus(raw,"avatar_video",id)}catch{return {...proof,state:"status_contract_review",topFields:Object.keys(raw??{}).filter(k=>/^[a-z_]{1,40}$/.test(k)).slice(0,20),dataFields:Object.keys(raw?.data??{}).filter(k=>/^[a-z_]{1,40}$/.test(k)).slice(0,30)};}
 if(status.state!=="completed")return {...proof,state:status.state};
 const host=new URL(status.url).hostname;
 if(!["files2.heygen.ai","files.heygen.ai","resource2.heygen.ai","resource.heygen.ai"].includes(host))return {...proof,state:"result_host_review_required"};
 let bytes;try{bytes=await downloadApprovedVideo(status.url,host)}catch{return {...proof,state:"existing_media_download_unverified",statusContractVerified:true};}
 if(bytes.toString("ascii",4,8)!=="ftyp")return {...proof,state:"invalid_mp4"};
 const dir=await mkdtemp(join(tmpdir(),"crelavo-existing-avatar-"));
 try{
  const file=join(dir,"avatar.mp4");await writeFile(file,bytes,{mode:0o600});
  const ffmpeg=require("ffmpeg-static");
  const {stdout,stderr}=await exec(ffmpeg,["-hide_banner","-nostdin","-v","info","-xerror","-err_detect","explode","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov","-i",file,"-map","0:V:0","-map","0:a:0","-progress","pipe:1","-nostats","-f","null","-"],{timeout:60000,maxBuffer:1000000});
  const frames=Number(Array.from(stdout.matchAll(/^frame=(\d+)$/gm)).at(-1)?.[1]),decoded=Number(Array.from(stdout.matchAll(/^out_time_us=(\d+)$/gm)).at(-1)?.[1])/1000000;
  const declared=Number(raw.data?.duration);
  if(!/^progress=end$/m.test(stdout)||!Number.isFinite(frames)||frames<1||!Number.isFinite(decoded)||decoded<.25||decoded>30.5||!Number.isFinite(declared)||Math.abs(decoded-declared)>.75)return {...proof,state:"decode_duration_review"};
  return {...proof,state:"existing_avatar_mp4_verified",statusContractVerified:true,sha256:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length,durationSeconds:Math.round(decoded*1000)/1000,frames,audioDecodePassed:true,videoDecodePassed:true};
 }catch{return {...proof,state:"decode_unverified",statusContractVerified:true};}finally{await rm(dir,{recursive:true,force:true});}
}
run().then(x=>console.log("HEYGEN_EXISTING_AVATAR_RESULT "+JSON.stringify(x))).catch(()=>console.log("HEYGEN_EXISTING_AVATAR_RESULT review_required"));
