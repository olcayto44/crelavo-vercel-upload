import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {masterMusicVideo} from "./studio-music-video-master.mjs";
const dir=await mkdtemp(join(tmpdir(),"music-test-")),sha=b=>createHash("sha256").update(b).digest("hex"),gen=args=>execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y",...args],{timeout:30000});
try{
 const v=join(dir,"v.mp4"),a=join(dir,"a.wav"),short=join(dir,"short.wav");
 gen(["-f","lavfi","-i","color=c=blue:s=320x240:r=10:d=4","-f","lavfi","-i","sine=frequency=220:duration=4","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-shortest",v]);
 gen(["-f","lavfi","-i","sine=frequency=880:duration=4","-c:a","pcm_s16le",a]);gen(["-f","lavfi","-i","sine=frequency=880:duration=2","-c:a","pcm_s16le",short]);
 const vb=await readFile(v),ab=await readFile(a),sb=await readFile(short),scope={videoSha256:sha(vb),audioSha256:sha(ab),rights:"verified",mode:"replace_original_audio"};
 const out=await masterMusicVideo(vb,ab,scope);assert.equal(out.durationMs,4000);assert.equal(out.sha256,sha(out.bytes));assert.equal(out.audioReplaced,true);assert.equal(out.settlementReady,false);
 await assert.rejects(()=>masterMusicVideo(vb,ab,{...scope,rights:"revoked"}));await assert.rejects(()=>masterMusicVideo(vb,sb,scope));await assert.rejects(()=>masterMusicVideo(vb,sb,{...scope,audioSha256:sha(sb)}),/MUSIC_MASTER_TIMING_REVIEW/);
 console.log("PASS actual FFmpeg music master, approved SHA binding, exact duration, revoked/mismatched sources denied");
}finally{await rm(dir,{recursive:true,force:true});}
