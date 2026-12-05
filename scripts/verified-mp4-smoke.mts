import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ffmpeg from "ffmpeg-static";
import { verifyMp4Bytes, readBoundedVideo, MAX_VIDEO_BYTES } from "../src/lib/verified-mp4.ts";
import { verifyBusinessVideoQuality, remuxStudioUnspecifiedSar } from "../src/lib/business-video-quality.ts";
if (!ffmpeg) throw Error("ffmpeg missing");
const dir=mkdtempSync(join(tmpdir(),"crelavo-video-fixture-"));
try {
 const file=join(dir,"valid.mp4");
 execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s=160x120:r=10:d=1","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart","-y",file]);
 const bytes=readFileSync(file), proof=await verifyMp4Bytes(bytes,ffmpeg);
 assert.equal(proof.status,"decoded_mp4");assert.equal(proof.byteLength,bytes.length);assert.match(proof.sha256,/^[0-9a-f]{64}$/);assert.ok(proof.durationSeconds>0);
 await assert.rejects(()=>verifyMp4Bytes(Buffer.from("<html>not a video</html>"),ffmpeg));
 const fake=Buffer.alloc(128);fake.write("ftyp",4);fake.write("isom",8);await assert.rejects(()=>verifyMp4Bytes(fake,ffmpeg));
 await assert.rejects(()=>verifyMp4Bytes(bytes.subarray(0,64),ffmpeg));
 await assert.rejects(()=>readBoundedVideo(new Response("fake",{headers:{"content-type":"text/html"}})));
 await assert.rejects(()=>readBoundedVideo(new Response("fake",{headers:{"content-type":"video/mp4","content-length":String(MAX_VIDEO_BYTES+1)}})));
 assert.deepEqual(await readBoundedVideo(new Response(new Uint8Array(bytes),{headers:{"content-type":"video/mp4","content-length":String(bytes.length)}})),bytes);
 console.log("PASS: real MP4 decoding, malformed/truncated files and bounded downloads");
 // Reproduce the real MAGI-2 pilot's unspecified frame SAR without a provider call.
 const source=join(dir,"sar-source.mp4"),fixed=join(dir,"sar-fixed.mp4"),wrong=join(dir,"sar-wrong.mp4");
 execFileSync(ffmpeg,["-hide_banner","-v","error","-f","lavfi","-i","color=c=blue:s=1920x1080:r=12","-f","lavfi","-i","sine=frequency=440:sample_rate=44100","-t","4","-vf","setsar=0","-c:v","libx264","-preset","ultrafast","-threads","2","-pix_fmt","yuv420p","-c:a","aac",source],{timeout:30000});
 const input={owner:"11111111-1111-4111-8111-111111111111",jobId:"22222222-2222-4222-8222-222222222222",duration:4,aspect:"16:9" as const};
 const original=readFileSync(source);
 await assert.rejects(()=>verifyBusinessVideoQuality(original,ffmpeg,input,4),/creative_video_unspecified_sar/);
 const repaired=await remuxStudioUnspecifiedSar(original,ffmpeg,"16:9");
 writeFileSync(fixed,repaired);
 const validated=await verifyBusinessVideoQuality(repaired,ffmpeg,input,4);
 assert.equal(validated.width,1920);assert.equal(validated.height,1080);assert.equal(validated.technicalQualityVerified,true);
 const hashes=(file:string)=>execFileSync(ffmpeg,["-hide_banner","-v","error","-i",file,"-map","0:V:0","-map","0:a:0","-c","copy","-f","streamhash","-hash","sha256","-"],{timeout:15000}).toString();
 assert.equal(hashes(source),hashes(fixed));
 execFileSync(ffmpeg,["-hide_banner","-v","error","-i",source,"-map","0:V:0","-map","0:a:0","-c","copy","-aspect","4:3",wrong],{timeout:15000});
 await assert.rejects(()=>verifyBusinessVideoQuality(readFileSync(wrong),ffmpeg,input,4),/creative_video_resolution_or_aspect_mismatch/);
 console.log("PASS: exact 1080p unspecified SAR remux, identical compressed audio/video hashes, strict post-remux QC, explicit wrong SAR rejected.");

} finally {rmSync(dir,{recursive:true,force:true});}
