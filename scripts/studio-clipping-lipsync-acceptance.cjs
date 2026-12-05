const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs"),fs=require("node:fs"),{execFileSync}=require("node:child_process"),os=require("node:os"),path=require("node:path");
const {sceneProbeFilter,parseClipProbe,planClipWindows,clippingVerticalRequested,clippingVideoArgs}=load("src/lib/studio-clipping-scene-plan.ts");
const {prepareLipSyncTranslation,submitIsolatedLipSyncOnce}=load("src/lib/studio-agent/lip-sync-approval-transport.ts");
(async()=>{
 assert.throws(()=>parseClipProbe("Duration: N/A"));
 for(const v of ["9:16","9x16","vertical"])assert(clippingVerticalRequested(v));for(const v of ["16:9","1:1",undefined,null,"invalid"])assert(!clippingVerticalRequested(v));assert.deepEqual(clippingVideoArgs(false),["-map","0:v:0","-map","0:a?"]);
 const p=parseClipProbe("Duration: 00:00:12.00\n[showinfo] pts_time:4\n[showinfo] pts_time:8\n[other] pts_time:10\n[showinfo] pts_time:50");
 assert.deepEqual(p,{duration:12,candidates:[4,8]});
 for(const d of [.25,1,4,5,12,120])for(const n of [1,3,10]){
  const windows=planClipWindows(d,n,n*6,[1,2,4,8,9999]);
  assert(windows.length>0&&windows.length<=n);
  assert(windows.every(w=>w.start>=0&&w.duration>0&&w.start+w.duration<=d+1e-8));
 }
 assert.equal(planClipWindows(1,10,60,[]).length,1);
 assert.equal(planClipWindows(30,3,18,[])[0].selection,"even_spacing");
 if(process.argv.includes("--ffmpeg")){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"crelavo-clip-scene-"));
  try{
   const file=path.join(dir,"fixture.mp4");
   execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i","color=c=red:s=320x180:d=3:r=10","-f","lavfi","-i","color=c=blue:s=320x180:d=3:r=10","-f","lavfi","-i","color=c=green:s=320x180:d=3:r=10","-filter_complex","[0:v][1:v][2:v]concat=n=3:v=1:a=0","-c:v","libx264","-pix_fmt","yuv420p",file],{timeout:30000});
   const {spawnSync}=require("node:child_process"),probe=spawnSync("ffmpeg",["-hide_banner","-nostdin","-i",file,"-map","0:v:0","-an","-sn","-dn","-vf",sceneProbeFilter,"-f","null","-"],{encoding:"utf8",timeout:30000});
   assert.equal(probe.status,0);const real=parseClipProbe(probe.stderr);assert.equal(real.duration,9);assert(real.candidates.some(x=>Math.abs(x-3)<.3));assert(real.candidates.some(x=>Math.abs(x-6)<.3));assert(planClipWindows(real.duration,2,10,real.candidates).some(x=>x.selection==="scene_change"));
   const output=path.join(dir,"short.mp4");
   execFileSync("ffmpeg",["-v","error","-y","-ss","2","-i",file,"-t","1",...clippingVideoArgs(true),"-c:v","libx264","-pix_fmt","yuv420p",output],{timeout:30000});
   const meta=JSON.parse(execFileSync("ffprobe",["-v","error","-select_streams","v:0","-show_entries","stream=width,height,sample_aspect_ratio","-of","json",output],{encoding:"utf8",timeout:10000}));
   assert.equal(meta.streams[0].width,720);assert.equal(meta.streams[0].height,1280);assert.equal(meta.streams[0].sample_aspect_ratio,"1:1");
   console.log("PASS real FFmpeg explicit Shorts conversion 720x1280, square pixels");
   console.log("PASS real FFmpeg scene changes at 3s/6s, actual duration and bounded windows");
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
 }
 const owner="11111111-1111-4111-8111-111111111111",projectId="22222222-2222-4222-8222-222222222222",jobId="33333333-3333-4333-8333-333333333333",sourceAssetId="44444444-4444-4444-8444-444444444444",hash="a".repeat(64);
 const a={owner,projectId,jobId,category:"lip_sync",operation:"video_translate",provider:"heygen",planHash:hash,quoteHash:"b".repeat(64),tariffVersion:"fixture",credits:20,maximumMicroUSD:200000,sourceAssetId,sourceSha256:"c".repeat(64),permissionVersion:1,inputLanguage:"Turkish",outputLanguage:"English"};
 const s={owner,projectId,assetId:sourceAssetId,sha256:a.sourceSha256,permissionVersion:1,rights:"verified",temporaryProviderTransferConsent:true,url:"https://bwzxdxqgrgbsvndinmrv.supabase.co/storage/v1/object/sign/studio-private/"+owner+"/asset.mp4?token=fixture"};
 const r={owner,projectId,jobId,planHash:a.planHash,quoteHash:a.quoteHash,credits:20,tariffVersion:"fixture",maximumMicroUSD:200000,state:"reserved"};
 assert.equal(prepareLipSyncTranslation(a,s,r).dispatchEnabled,false);
 for(const bad of [{...s,owner:projectId},{...s,rights:"revoked"},{...s,permissionVersion:2},{...s,temporaryProviderTransferConsent:false},{...s,url:"https://example.test/video.mp4"}])assert.throws(()=>prepareLipSyncTranslation(a,bad,r));
 assert.throws(()=>prepareLipSyncTranslation(a,s,{...r,credits:1}));assert.throws(()=>prepareLipSyncTranslation(a,s,{...r,quoteHash:hash}));
 let sends=0,claimed=false;
 const env={VERCEL_ENV:"preview",STUDIO_AGENT_ISOLATED_PREVIEW:"true",STUDIO_AGENT_TEST_DATABASE_URL:"https://bwzxdxqgrgbsvndinmrv.supabase.co",STUDIO_LIP_SYNC_TEST_ENABLED:"1"};
 const claim=async()=>{if(claimed)return false;claimed=true;return true;};
 const send=async(url,init)=>{sends++;assert.equal(url,"https://api.heygen.com/v3/video-translations");assert.equal(init.redirect,"error");assert.equal(JSON.parse(init.body).video.url,s.url);return Response.json({data:{video_translation_ids:["fixture-job-01"]}});};
 const out=await submitIsolatedLipSyncOnce(a,s,r,"fixture",claim,send,env);assert.equal(out.state,"provider_accepted");assert.equal(out.settlementReady,false);
 await assert.rejects(()=>submitIsolatedLipSyncOnce(a,s,r,"fixture",claim,send,env));
 await assert.rejects(()=>submitIsolatedLipSyncOnce(a,s,r,"fixture",async()=>true,send,{...env,VERCEL_ENV:"production"}));assert.equal(sends,1);
 const lost=await submitIsolatedLipSyncOnce(a,s,r,"fixture",async()=>true,async()=>{throw Error("timeout")},env);assert.equal(lost.state,"reconciliation_required");assert.equal(lost.mayRetry,false);
 console.log("PASS clipping window limits and Lip Sync isolated approval/reservation/rights/duplicate/unknown-outcome guard; no paid dispatch");
})().catch(e=>{console.error(e);process.exitCode=1});
