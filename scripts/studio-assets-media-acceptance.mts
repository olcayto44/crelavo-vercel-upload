import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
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
  for(const [mime,bytes] of fixtures){
   const path="preflight-assets/"+randomUUID()+"/original";paths.push(path);
   const signed=await admin.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});assert(!signed.error&&signed.data?.token);
   const upload=await client.storage.from(bucket).uploadToSignedUrl(path,signed.data.token,bytes,{contentType:mime});assert(!upload.error,"signed upload failed");
   const download=await admin.storage.from(bucket).download(path);assert(!download.error&&download.data);
   const actual=Buffer.from(await download.data.arrayBuffer());assert.deepEqual(actual,bytes);
   const proof=await verifyLibraryMedia(actual,mime);assert(/^[0-9a-f]{64}$/.test(proof.sha256));assert(mime==="image/png"?proof.duration_ms===null:proof.duration_ms!==null&&Math.abs(proof.duration_ms-3000)<100);
   const denied=await client.storage.from(bucket).download(path);assert(denied.error,"private fixture unexpectedly readable without authorization");
  }
  await assert.rejects(()=>verifyLibraryMedia(Buffer.alloc(100),"image/png"));
  await assert.rejects(()=>verifyLibraryMedia(Buffer.alloc(100),"audio/wav"));
  await assert.rejects(()=>verifyLibraryMedia(Buffer.alloc(100),"video/mp4"));
 }finally{
  const removed=await admin.storage.from(bucket).remove(paths);await rm(dir,{recursive:true,force:true});assert(!removed.error,"fixture cleanup failed");
 }
 console.log("PASS asset library: real signed private PNG/WAV/MP4 upload, read-back and decode, invalid media rejection, anonymous access blocked, fixture cleanup; no provider call");
}
main().catch(e=>{console.error("Asset library fixture acceptance failed:",e instanceof Error&&/^[a-z0-9_ ]+$/i.test(e.message)?e.message:"verification_error");process.exitCode=1});
