import assert from "node:assert/strict";
import {assessMaskFrame,evaluateMaskFrames,inspectFullMaskQuality} from "./studio-full-mask-quality.mjs";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
const n=160*90,a=Buffer.alloc(n*3,60),b=Buffer.from(a),m=Buffer.alloc(n);
for(let y=20;y<60;y++)for(let x=40;x<80;x++){const i=y*160+x;m[i]=255;a.fill(200,i*3,i*3+3);b.fill(60,i*3,i*3+3);}
const frame=assessMaskFrame(a,b,m);assert.equal(frame.passed,true);
assert.equal(assessMaskFrame(a,a,m).passed,false);
assert.equal(assessMaskFrame(a,Buffer.alloc(n*3,0),m).passed,false);
assert.equal(evaluateMaskFrames([frame],true,{passed:true},true).decision,"candidate");
assert.equal(evaluateMaskFrames([frame],true,{passed:false},true).decision,"manual_review");
assert.equal(evaluateMaskFrames([frame],true,null,false).semanticApproval,false);
const exec=promisify(execFile),dir=await mkdtemp(join(tmpdir(),"full-mask-test-"));
try{
 const orig=join(dir,"source.mp4"),mask=join(dir,"mask.mp4"),out=join(dir,"result.mp4"),bad=join(dir,"bad.mp4");
 const mk=async(path,filter,audio)=>exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i",filter,...(audio?["-f","lavfi","-i","sine=frequency=440:sample_rate=48000"]:[]),"-t","2","-c:v","libx264","-threads","1","-pix_fmt","yuv420p",...(audio?["-c:a","aac","-ac","2"]:["-an"]),"-y",path],{timeout:20000});
 const base="color=c=gray:s=320x180:r=25";
 await mk(orig,base+",drawbox=x=80:y=40:w=80:h=80:color=red:t=fill",true);
 await mk(mask,"color=c=black:s=320x180:r=25,drawbox=x=80:y=40:w=80:h=80:color=white:t=fill",false);
 await mk(out,base,true);
 await mk(bad,"color=c=blue:s=320x180:r=25",true);
 const [s,m,r,d]=await Promise.all([orig,mask,out,bad].map(path=>readFile(path)));
 const ok=await inspectFullMaskQuality(s,m,r);assert.equal(ok.decision,"candidate",JSON.stringify(ok));assert.equal(ok.frameCount,50);assert.equal(ok.audio.channels.length,2);
 assert.equal((await inspectFullMaskQuality(s,m,s)).decision,"manual_review");
 assert.equal((await inspectFullMaskQuality(s,m,d)).decision,"manual_review");
 console.log("PASS full-frame 50-frame object mask comparison, outside-region fidelity, unchanged and destructive negatives, stereo audio; no semantic approval");
}finally{await rm(dir,{recursive:true,force:true})}
