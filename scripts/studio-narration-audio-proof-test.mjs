import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {verifyNarrationAudio} from "./studio-narration-audio-proof.mjs";
const dir=await mkdtemp(join(tmpdir(),"narration-audio-test-")),sha=b=>createHash("sha256").update(b).digest("hex");
const gen=(input,path,rate=44100)=>execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y","-f","lavfi","-i",input,"-t","2","-ar",String(rate),"-c:a","libmp3lame","-b:a","128k",path],{timeout:30000});
try{
 const p=join(dir,"tone.mp3"),s=join(dir,"silent.mp3"),r=join(dir,"wrong-rate.mp3");
 gen("sine=frequency=440:sample_rate=44100",p);gen("anullsrc=r=44100:cl=mono",s);gen("sine=frequency=440:sample_rate=48000",r,48000);
 const data=await readFile(p),proof=await verifyNarrationAudio(data,sha(data));
 assert(proof.durationMs>=1950&&proof.durationMs<=2050);assert.equal(proof.sampleRate,44100);assert.equal(proof.technicalDecodePassed,true);assert.equal(proof.settlementReady,false);assert.equal(proof.semanticReviewRequired,true);
 await assert.rejects(()=>verifyNarrationAudio(data,"a".repeat(64)),/NARRATION_BYTES_UNVERIFIED/);
 const silent=await readFile(s),wrong=await readFile(r);await assert.rejects(()=>verifyNarrationAudio(silent,sha(silent)),/NARRATION_DECODE_REVIEW/);await assert.rejects(()=>verifyNarrationAudio(wrong,sha(wrong)),/NARRATION_AUDIO_POLICY/);
 const fake=Buffer.alloc(256);fake.write("ID3");await assert.rejects(()=>verifyNarrationAudio(fake,sha(fake)));
 console.log("PASS actual MP3 decode and duration, SHA mismatch, silence, wrong sample rate and fake container rejected; no paid call");
}finally{await rm(dir,{recursive:true,force:true});}
