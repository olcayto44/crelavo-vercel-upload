// Run with FFmpeg and FFprobe installed; no Supabase or provider credentials.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
const dir=await mkdtemp(join(tmpdir(),"crelavo-proof-fixture-"));
const ffmpeg=process.env.FFMPEG_PATH||"ffmpeg",ffprobe=process.env.FFPROBE_PATH||"ffprobe";
try{
 const file=join(dir,"source.mp4");
 execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s=320x240:r=30:d=2","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-y",file],{timeout:30000});
 const bytes=await readFile(file);
 const proof=await verifyVideoEditSource(bytes,{ffmpeg,ffprobe});
 assert.equal(proof.width,320);assert.equal(proof.height,240);
 assert(Math.abs(proof.duration_ms-2000)<100);
 assert.equal(proof.bytes,bytes.length);assert.equal(proof.sha256,createHash("sha256").update(bytes).digest("hex"));
 await assert.rejects(()=>verifyVideoEditSource(Buffer.from("not a video"),{ffmpeg,ffprobe}));
 await assert.rejects(()=>verifyVideoEditSource(bytes.subarray(0,64),{ffmpeg,ffprobe}));
 console.log("PASS video edit source geometry, duration, decoded bytes, hash, invalid container and truncated file");
}finally{await rm(dir,{recursive:true,force:true});}
