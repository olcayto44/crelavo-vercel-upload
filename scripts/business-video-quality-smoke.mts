import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import ffmpeg from "ffmpeg-static";
import {verifyBusinessVideoQuality} from "../src/lib/business-video-quality.ts";
if(!ffmpeg)throw Error("ffmpeg missing");
const dir=mkdtempSync(join(tmpdir(),"business-quality-fixture-"));
try{
 const make=(name:string,size:string,audio:boolean,seconds=5)=>{const path=join(dir,name+".mp4");execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s="+size+":r=2:d="+seconds,...(audio?["-f","lavfi","-i","sine=frequency=440:sample_rate=44100:duration="+seconds,"-c:a","aac"]:["-an"]),"-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-preset","ultrafast","-movflags","+faststart","-y",path]);return readFileSync(path)};
 const identity={owner:"11111111-1111-4111-8111-111111111111",jobId:"22222222-2222-4222-8222-222222222222",duration:5,aspect:"16:9" as const};
 const valid=make("valid","1920x1080",true);
 const q=await verifyBusinessVideoQuality(valid,ffmpeg,identity);
 assert.equal(q.width,1920);assert.equal(q.height,1080);assert.equal(q.technicalQualityVerified,true);assert.equal(q.deliveryVerified,false);
 await assert.rejects(()=>verifyBusinessVideoQuality(valid,ffmpeg,{...identity,aspect:"9:16"}),/creative_video_resolution_or_aspect_mismatch/);
 await assert.rejects(()=>verifyBusinessVideoQuality(make("small","320x180",true),ffmpeg,identity),/creative_video_resolution_or_aspect_mismatch/);
 await assert.rejects(()=>verifyBusinessVideoQuality(make("silent","1920x1080",false),ffmpeg,identity),/creative_video_audio_unverified/);
 const studio=make("studio-four","1920x1080",true,4);
 const s=await verifyBusinessVideoQuality(studio,ffmpeg,{...identity,duration:4},4);
 assert.equal(s.technicalQualityVerified,true);
 await assert.rejects(()=>verifyBusinessVideoQuality(studio,ffmpeg,{...identity,duration:4}),/invalid_creative_artifact_identity/);
 console.log("PASS Business video technical quality: full HD, correct aspect, audio, no false delivery.");
}finally{rmSync(dir,{recursive:true,force:true})}
