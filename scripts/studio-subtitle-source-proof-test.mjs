import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {verifySubtitleSource,subtitleSourcePolicy} from "./studio-subtitle-source-proof.mjs";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
import {extractCaptionAudioChunks} from "./studio-video-edit-special-media.mjs";
const dir=await mkdtemp(join(tmpdir(),"crelavo-long-subtitle-test-"));
const ffmpeg=process.env.FFMPEG_PATH||"ffmpeg",ffprobe=process.env.FFPROBE_PATH||"ffprobe",opts={ffmpeg,ffprobe};
try{
 const file=join(dir,"long.mp4"),silent=join(dir,"silent.mp4");
 const gen=args=>execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-y",...args],{timeout:60000});
 gen(["-f","lavfi","-i","color=c=blue:s=160x120:r=10:d=65","-f","lavfi","-i","sine=frequency=440:sample_rate=16000:duration=65","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-shortest",file]);
 gen(["-f","lavfi","-i","color=c=blue:s=160x120:r=10:d=2","-c:v","libx264","-threads","1","-pix_fmt","yuv420p",silent]);
 const bytes=await readFile(file),p=await verifySubtitleSource(bytes,opts);
 assert.equal(p.purpose,"subtitle_preparation");assert.equal(p.paidVideoEditEligible,false);assert.equal(p.bytes,bytes.length);assert(p.durationMs>=65000&&p.durationMs<=65500);
 await assert.rejects(()=>verifyVideoEditSource(bytes,opts),/SOURCE_GEOMETRY_OR_DURATION_LIMIT/);
 await assert.rejects(()=>readFile(silent).then(b=>verifySubtitleSource(b,opts)),/SUBTITLE_SOURCE_POLICY/);
 await assert.rejects(()=>verifySubtitleSource(bytes.subarray(0,64),opts));
 const chunks=[];
 const res=await extractCaptionAudioChunks(file,async c=>{const start=Math.round(c.start*1000),end=Math.round((c.start+c.duration)*1000);assert.equal(c.bytes.toString("ascii",0,4),"RIFF");chunks.push({start,end,bytes:c.bytes.length});},{...opts,chunkSeconds:30,expectedDurationMs:p.durationMs});
 assert.equal(res.chunkCount,3);assert.equal(chunks[0].start,0);assert.equal(chunks[1].start,30000);assert.equal(chunks[2].start,60000);assert.equal(chunks[2].end,p.durationMs);assert(chunks.every((x,i)=>i===0||x.start===chunks[i-1].end));
 assert.equal(subtitleSourcePolicy.maxDurationMs,600000);
 console.log("PASS: real 65-second MP4, separate subtitle proof, three continuous WAV chunks, silent/truncated rejection, existing paid proof still denies >30s");
}finally{await rm(dir,{recursive:true,force:true});}
