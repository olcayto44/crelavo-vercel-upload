import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {load}=createRequire(import.meta.url)("./studio-agent-test-loader.cjs");
const {compileLibraryScene}=load("src/lib/studio-agent/library-model-planning.ts");
const {rehearseLibraryPayload}=load("src/lib/studio-agent/library-payload-rehearsal.ts");
import {randomUUID,createHash} from "node:crypto";
import {preparePoyoStoryboardDelivery} from "../src/lib/studio-agent/poyo-magi-delivery.ts";
import {assembleStoryboardMp4} from "../src/lib/studio-agent/storyboard-mp4-assembly.ts";
import {extractContinuityFrame} from "../src/lib/studio-agent/video-continuity-frame.ts";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import sharp from "sharp";
import {createClient} from "@supabase/supabase-js";
import {verifyLibraryMedia,type LibraryMime} from "../src/lib/studio-agent/library-media-verification.ts";
import {assertPoyoFfmpegAvailable} from "../src/lib/studio-agent/poyo-ffmpeg-runtime.ts";
async function main(){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128"||process.env.STUDIO_POYO_TEST_ENABLED!=="true")return;
 const url="https://bwzxdxqgrgbsvndinmrv.supabase.co",bucket="model-original-quarantine";
 assert.equal(process.env.STUDIO_POYO_TEST_DATABASE_URL,url);
 assert(process.env.STUDIO_AGENT_TEST_SERVICE_KEY&&process.env.STUDIO_POYO_TEST_PUBLISHABLE_KEY);
 const admin=createClient(url,process.env.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),client=createClient(url,process.env.STUDIO_POYO_TEST_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const b=await admin.storage.getBucket(bucket);assert(!b.error&&b.data?.public===false&&b.data.file_size_limit===50000000);
 const dir=await mkdtemp(join(tmpdir(),"crelavo-assets-fixtures-")),paths:string[]=[];
 try{
  const image=await sharp({create:{width:128,height:128,channels:3,background:"#2266aa"}}).png().toBuffer();
  const ff=assertPoyoFfmpegAvailable(),audioPath=join(dir,"audio.wav"),videoPath=join(dir,"video.mp4");
  execFileSync(ff,["-hide_banner","-loglevel","error","-f","lavfi","-i","sine=frequency=440:duration=3","-c:a","pcm_s16le",audioPath],{timeout:15000});
  execFileSync(ff,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s=160x120:r=25:d=3","-c:v","libx264","-pix_fmt","yuv420p",videoPath],{timeout:15000});
  const fixtures:[LibraryMime,Buffer][]=[["image/png",image],["audio/wav",await readFile(audioPath)],["video/mp4",await readFile(videoPath)]];
  const fixtureOwner=randomUUID(),refs:any[]=[];
  for(const [mime,bytes] of fixtures){
   const assetId=randomUUID(),path=fixtureOwner+"/"+assetId+"/original";paths.push(path);
   const signed=await admin.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});assert(!signed.error&&signed.data?.token);
   const upload=await client.storage.from(bucket).uploadToSignedUrl(path,signed.data.token,bytes,{contentType:mime});assert(!upload.error,"signed upload failed");
   const download=await admin.storage.from(bucket).download(path);assert(!download.error&&download.data);
   const actual=Buffer.from(await download.data.arrayBuffer());assert.deepEqual(actual,bytes);
   const proof=await verifyLibraryMedia(actual,mime);assert(/^[0-9a-f]{64}$/.test(proof.sha256));assert(mime==="image/png"?proof.duration_ms===null:proof.duration_ms!==null&&Math.abs(proof.duration_ms-3000)<100);
   refs.push({id:assetId,owner:fixtureOwner,kind:mime==="image/png"?"image":mime==="audio/wav"?"audio":"video",mime,bytes:bytes.length,sha256:proof.sha256,durationMs:proof.duration_ms,status:"verified",identityKind:"original_or_licensed",faceAllowed:false,voiceAllowed:false});
   const denied=await client.storage.from(bucket).download(path);assert(denied.error,"private fixture unexpectedly readable without authorization");
  }
  const profiles=[{id:randomUUID(),version:1,kind:"object",name:"Synthetic fixture",description:"Geometric blue product",attributes:{},mediaIds:refs.map(r=>r.id)}];
  const deps={origin:url,sign:async(path:string)=>{const r=await admin.storage.from(bucket).createSignedUrl(path,300);if(r.error||!r.data?.signedUrl)throw Error("sign_failed");return r.data.signedUrl;},fetchMedia:fetch};
  for(const model of ["magi-2","seedance-2.5-flash","seedance-2.5"]){
   const plan=compileLibraryScene(fixtureOwner,{model,prompt:"Synthetic fixture scene",duration:4,aspect:"16:9",generateAudio:true},profiles,refs);
   const result=await rehearseLibraryPayload(fixtureOwner,plan,refs,deps);
   assert.equal(result.verifiedReferences,3);assert.equal(result.providerCalled,false);assert.equal(result.model,model);assert(!JSON.stringify(result).includes("token="));
   assert(result.inputFields.includes("reference_image_urls")&&result.inputFields.includes("reference_audio_urls")&&result.inputFields.includes("reference_video_urls"));
   await assert.rejects(()=>rehearseLibraryPayload(fixtureOwner,plan,refs.map((r,i)=>i===0?{...r,sha256:"0".repeat(64)}:r),deps));
   await assert.rejects(()=>rehearseLibraryPayload(fixtureOwner,plan,refs.map((r,i)=>i===0?{...r,status:"revoked"}:r),deps));
  }
  console.log("PASS real private reference payload rehearsal for 3 models; storage hash, revoked permission and signed URL redaction; no provider call");
  await assert.rejects(()=>verifyLibraryMedia(Buffer.alloc(100),"image/png"));
  await assert.rejects(()=>verifyLibraryMedia(Buffer.alloc(100),"audio/wav"));
  await assert.rejects(()=>verifyLibraryMedia(Buffer.alloc(100),"video/mp4"));
 }finally{
  const removed=await admin.storage.from(bucket).remove(paths);await rm(dir,{recursive:true,force:true});assert(!removed.error,"fixture cleanup failed");
 }
 console.log("PASS asset library: real signed private PNG/WAV/MP4 upload, read-back and decode, invalid media rejection, anonymous access blocked, fixture cleanup; no provider call");
 // Verify the previously paid, already settled output only. No new job or provider request.
 const owner=process.env.STUDIO_POYO_TEST_USER_ID,job=process.env.STUDIO_POYO_TEST_JOB_ID;
 assert(owner&&job);
 const row=await admin.from("central_poyo_runs").select("state,proof").eq("job_id",job).eq("user_id",owner).eq("ordinal",0).maybeSingle();
 if(row.error)throw Error("existing_delivery_lookup");
 if(row.data?.state==="ready"){
  const p=row.data.proof;assert(p&&p.path===owner+"/"+job+"/0/"+p.sha256+".mp4");
  const v=await admin.storage.from("central-video-private").download(p.path);assert(!v.error&&v.data);
  const bytes=Buffer.from(await v.data.arrayBuffer());assert.equal(bytes.length,p.byteLength);assert.equal(createHash("sha256").update(bytes).digest("hex"),p.sha256);
  const frame=await extractContinuityFrame(bytes,assertPoyoFfmpegAvailable(),p.durationSeconds);
  assert.equal(frame.width,1920);assert.equal(frame.height,1080);assert(frame.bytes.length>32);
  console.log("PASS existing paid MAGI-2 delivery hash and actual 1080p ending frame extraction; no new production");
  const scene={ordinal:0,bytes,sha256:p.sha256,durationSeconds:p.durationSeconds};
  const film=await assembleStoryboardMp4([scene,{...scene,ordinal:1}],assertPoyoFfmpegAvailable(),{width:1920,height:1080},true);
  assert.equal(film.providerCalled,false);assert.equal(film.proof.sceneCount,2);assert.equal(film.proof.audioVerified,true);assert(Math.abs(film.proof.durationSeconds-8)<0.5);
  await assert.rejects(()=>assembleStoryboardMp4([scene,{...scene,ordinal:0}],assertPoyoFfmpegAvailable(),{width:1920,height:1080},true));
  console.log("PASS real local two-clip 1080p MP4 assembly with audio; existing clip reused, no new generation or persisted output");
  const files=new Map<string,Buffer>();
  const store={put:async(path:string,data:Buffer)=>{files.set(path,Buffer.from(data));},read:async(path:string)=>{const data=files.get(path);if(!data)throw Error("fixture_missing");return data;}};
  const transport:typeof fetch=async()=>new Response(new Uint8Array(film.bytes),{headers:{"Content-Type":"video/mp4"}});
  const identity={owner,job,ordinal:1};
  const expected={duration:8,aspect:"16:9" as const,generateAudio:true as const,providerCredits:128};
  const verified=await preparePoyoStoryboardDelivery(identity,"https://cdn.doculator.org/fixture.mp4",["https://cdn.doculator.org"],assertPoyoFfmpegAvailable(),store,expected,transport);
  assert.equal(verified.providerCredits,128);assert.equal(verified.width,1920);assert.equal(verified.audioVerified,true);
  assert.equal(verified.path,owner+"/"+job+"/1/"+verified.sha256+".mp4");
  await assert.rejects(()=>preparePoyoStoryboardDelivery(identity,"https://cdn.doculator.org/fixture.mp4",["https://cdn.doculator.org"],assertPoyoFfmpegAvailable(),store,{...expected,providerCredits:64},transport));
  await assert.rejects(()=>preparePoyoStoryboardDelivery(identity,"https://cdn.doculator.org/fixture.mp4",["https://cdn.doculator.org"],assertPoyoFfmpegAvailable(),store,{...expected,duration:4,providerCredits:64},transport));
  console.log("PASS storyboard delivery: decoded 8s 1080p audio MP4, 128-credit receipt contract and tamper rejection; fixture transport only");
  // Real storage path round-trip for derived JPEG and final MP4 using only the existing paid clip.
  const {centralVideoPrivateStore}=load("src/lib/studio-agent/central-video-private-store.ts");
  const {readPrivateVideoDelivery,verifiedVideoPath}=load("src/lib/studio-agent/central-video-delivery.ts");
  const fixtureJob=randomUUID(),frameId=randomUUID(),framePath=owner+"/"+frameId+"/original";
  const privateStore=await centralVideoPrivateStore(admin,50_000_000);
  const filmPath=verifiedVideoPath({owner,job:fixtureJob,ordinal:99},film.proof.sha256);
  try{
   const upload=await admin.storage.from(bucket).upload(framePath,new Uint8Array(frame.bytes),{contentType:"image/jpeg",upsert:false,cacheControl:"0"});assert(!upload.error,"derived frame upload");
   const signed=await admin.storage.from(bucket).createSignedUrl(framePath,120);assert(!signed.error&&signed.data?.signedUrl);
   const frameResponse=await fetch(signed.data.signedUrl,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});assert(frameResponse.ok);assert.equal(frameResponse.headers.get("content-type")?.split(";")[0],"image/jpeg");
   assert.equal(createHash("sha256").update(Buffer.from(await frameResponse.arrayBuffer())).digest("hex"),createHash("sha256").update(frame.bytes).digest("hex"));
   assert((await client.storage.from(bucket).download(framePath)).error,"anonymous derived frame access");
   const {audioVerified,sceneCount,...fp}=film.proof,finalProof={...fp,path:filmPath};
   await privateStore.put(filmPath,film.bytes);
   const roundtrip=await readPrivateVideoDelivery({owner,job:fixtureJob,ordinal:99},finalProof,privateStore.read);assert.deepEqual(roundtrip,film.bytes);
   await assert.rejects(()=>readPrivateVideoDelivery({owner,job:randomUUID(),ordinal:99},finalProof,privateStore.read));
   assert((await client.storage.from("central-video-private").download(filmPath)).error,"anonymous film access");
   const signedFilm=await privateStore.sign(filmPath,true);
   const downloadFilm=await fetch(signedFilm,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(30000)});assert(downloadFilm.ok);assert.equal(downloadFilm.headers.get("content-type")?.split(";")[0],"video/mp4");
   const downloaded=Buffer.from(await downloadFilm.arrayBuffer());assert.equal(downloaded.length,film.bytes.length);assert.equal(createHash("sha256").update(downloaded).digest("hex"),film.proof.sha256);
  }finally{
   const results=await Promise.all([admin.storage.from(bucket).remove([framePath]),admin.storage.from("central-video-private").remove([filmPath])]);assert(results.every(r=>!r.error),"storyboard storage fixture cleanup");
  }
  console.log("PASS storyboard private storage: actual derived JPEG, 8-second MP4, signed download integrity, anonymous and wrong-job denial, fixture cleanup; no provider call");


 }

}
main().catch(e=>{console.error("Asset library fixture acceptance failed:",e instanceof Error&&/^[a-z0-9_ ]+$/i.test(e.message)?e.message:"verification_error");process.exitCode=1});
