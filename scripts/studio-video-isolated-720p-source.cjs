// Isolated source normalization and separate synthetic multi-clip acceptance. No provider calls.
const {load:loadTs}=require("./studio-agent-test-loader.cjs"),load=f=>loadTs(f,{}, {esModuleInterop:true});
const {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots}=load("src/lib/studio-agent/customer-video-isolated-acceptance.ts");
const {signVerifiedStudioVideo}=load("src/lib/studio-agent/video-live-delivery.ts");
const {sceneProbeFilter,parseClipProbe,planClipWindows,clippingVideoArgs}=load("src/lib/studio-clipping-scene-plan.ts");
const {createHash}=require("node:crypto"),assert=require("node:assert/strict"),{mkdtemp,writeFile,readFile,rm}=require("node:fs/promises"),{join}=require("node:path"),{tmpdir}=require("node:os"),exec=require("node:util").promisify(require("node:child_process").execFile);
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",env=process.env,tag="isolated-upscale-720p-v1",asset="7e89fa4c-2017-4d03-a71a-3a00a6260031";
const check=(r,c)=>{if(r.error||r.data==null)throw Error(c);return r.data;};
async function main(){
 const e=isolatedCustomerVideoEnvironment();if(!e||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||env.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="prepare-720p-only")throw Error("GUARD");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);if(slots.some(s=>s.dispatch_approved||!s.user_id))throw Error("SLOTS");
 const s=slots[0],owner=s.user_id,u=check(await db.auth.admin.getUserById(owner),"IDENTITY").user;
 if(u?.email!=="magi2-customer-acceptance-1@example.com"||!u.email_confirmed_at||u.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||u.app_metadata.fixture_slot!==1)throw Error("IDENTITY");
 const prior=check(await db.from("studio_video_edit_reservations").select("state,user_id,id"),"RESERVATIONS");
 if(prior.length!==2||prior.some(r=>r.user_id!==owner||r.state!=="refunded"||!["7e89fa4c-2017-4d03-a71a-3a00a6260011","7e89fa4c-2017-4d03-a71a-3a00a6260021"].includes(r.id)))throw Error("PRIOR");
 const tariffs=check(await db.from("studio_video_edit_tariffs").select("enabled"),"TARIFFS");if(tariffs.some(t=>t.enabled))throw Error("TARIFFS");
 const p=check(await db.from("studio_video_live_artifacts").select("sha256,byte_length").eq("reservation_id",s.reservation_id).eq("user_id",owner).single(),"ORIGINAL");
 const original=check(await db.from("studio_video_edit_proofs").select("*").eq("user_id",owner).eq("sha256",p.sha256).single(),"PROOF");
 if(original.bytes!==1859199||original.width!==1920||original.height!==1080||original.duration_ms!==4240)throw Error("SOURCE");
 const project=original.project_id,pr=check(await db.from("studio_projects").select("settings").eq("id",project).eq("user_id",owner).single(),"PROJECT");if(pr.settings?.fixture!=="magi2-isolated-edit-source-v1")throw Error("PROJECT");
 const signed=await signVerifiedStudioVideo(db,owner,s.reservation_id,"magi2-customer-v1","download",origin);
 const r=await fetch(signed.url,{redirect:"error",signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error("DOWNLOAD");const b=Buffer.from(await r.arrayBuffer());
 if(b.length!==p.byte_length||createHash("sha256").update(b).digest("hex")!==p.sha256)throw Error("HASH");
 const {verifyVideoEditSource,verifyOwnedVideoEditAsset}=await import("./studio-video-edit-source-proof.mjs");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-edit-720p-"));let stage="normalize";
 try{
  const src=join(dir,"source.mp4"),out=join(dir,"720p.mp4");await writeFile(src,b,{mode:0o600});
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-protocol_whitelist","file,pipe","-i",src,"-map","0:v:0","-map","0:a:0","-vf","scale=1280:720,setsar=1,fps=30","-filter_threads","1","-c:v","libx264","-threads","1","-preset","veryfast","-crf","19","-pix_fmt","yuv420p","-c:a","aac","-ar","48000","-movflags","+faststart",out],{timeout:90000,maxBuffer:1000000});
  const bytes=await readFile(out),proof=await verifyVideoEditSource(bytes,{expectedFps:30,requireAudio:true});
  assert.equal(proof.width,1280);assert.equal(proof.height,720);assert(Math.abs(proof.duration_ms-original.duration_ms)<=500);
  stage="private_storage";
  const bucket=check(await db.storage.getBucket("studio-private"),"BUCKET");if(bucket.public!==false)throw Error("BUCKET");
  const object=owner+"/"+project+"/"+proof.sha256+".mp4",row=await db.from("studio_assets").select("user_id,project_id,object_path,byte_size,metadata").eq("id",asset).maybeSingle();
  if(row.error||row.data&&(row.data.user_id!==owner||row.data.project_id!==project||row.data.object_path!==object||Number(row.data.byte_size)!==proof.bytes||row.data.metadata?.fixture!==tag))throw Error("ASSET_CONFLICT");
  const store=db.storage.from("studio-private");await store.upload(object,bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"});
  const saved=check(await store.download(object),"READBACK");if(saved.size!==bytes.length||createHash("sha256").update(Buffer.from(await saved.arrayBuffer())).digest("hex")!==proof.sha256)throw Error("READBACK");
  if(!row.data)check(await db.from("studio_assets").insert({id:asset,user_id:owner,project_id:project,kind:"video",label:"Verified 720p upscale test source",bucket_id:"studio-private",object_path:object,content_type:"video/mp4",byte_size:bytes.length,metadata:{fixture:tag,originalSha256:p.sha256}}).select("id").single(),"ASSET");
  const verified=await verifyOwnedVideoEditAsset(db,owner,project,asset);assert.equal(verified.sha256,proof.sha256);
  check(await db.from("studio_video_edit_proofs").upsert(verified,{onConflict:"asset_id"}).select("asset_id").single(),"PROOF_SAVE");
  console.log("UPSCALE_720P_SOURCE "+JSON.stringify({width:proof.width,height:proof.height,durationMs:proof.duration_ms,bytes:proof.bytes,fps:30,audio:true,private:true,originalPreserved:true,paidRequests:0}));
  stage="scene_fixture";
  const long=join(dir,"scene-fixture.mp4");
  await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","color=c=red:s=320x180:d=6:r=15","-f","lavfi","-i","color=c=blue:s=320x180:d=6:r=15","-f","lavfi","-i","color=c=green:s=320x180:d=6:r=15","-f","lavfi","-i","sine=frequency=440:sample_rate=48000:duration=18","-filter_complex_threads","1","-filter_complex","[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]","-map","[v]","-map","3:a:0","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart",long],{timeout:45000,maxBuffer:1000000});
  stage="scene_probe";const analysis=await exec("ffmpeg",["-hide_banner","-nostdin","-i",long,"-map","0:v:0","-an","-sn","-dn","-vf",sceneProbeFilter,"-f","null","-"],{timeout:30000,maxBuffer:2000000});
  const probe=parseClipProbe(analysis.stderr),plan=planClipWindows(probe.duration,3,15,probe.candidates);if(!probe.candidates.some(t=>Math.abs(t-6)<.3)||!probe.candidates.some(t=>Math.abs(t-12)<.3)||plan.length<2)throw Error("SCENE_ASSERTION");
  stage="extract_clips";let count=0;
  for(const w of plan){
   const clip=join(dir,"clip-"+count+".mp4");await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-ss",String(w.start),"-i",long,"-t",String(w.duration),...clippingVideoArgs(true),"-c:v","libx264","-threads","1","-preset","veryfast","-pix_fmt","yuv420p","-c:a","aac",clip],{timeout:60000,maxBuffer:1000000});
   const v=await verifyVideoEditSource(await readFile(clip),{requireAudio:true});assert.equal(v.width,720);assert.equal(v.height,1280);assert(Math.abs(v.duration_ms-w.duration*1000)<=500);count++;
  }
  console.log("MULTI_CLIP_FIXTURE "+JSON.stringify({duration:probe.duration,cuts:probe.candidates,clips:count,vertical:true,audio:true,synthetic:true,semanticAI:false,paidRequests:0}));
 }catch(e){console.error("SOURCE_OR_CLIP_STAGE "+stage+" "+(e.code==="ERR_ASSERTION"?"ASSERTION":/^[A-Z_]+$/.test(e.message) ? e.message:"REVIEW_REQUIRED"));throw Error("STAGE_REVIEW");}finally{await rm(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error("UPSCALE_SOURCE "+(/^[A-Z_]+$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1});
