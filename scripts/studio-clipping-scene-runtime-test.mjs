// Actual FFmpeg scene-change fixture; no external media or provider calls.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {sceneProbeFilter,parseClipProbe,planClipWindows} from "../src/lib/studio-clipping-scene-plan.ts";
const dir=mkdtempSync(join(tmpdir(),"crelavo-scene-probe-"));
try{
 const path=join(dir,"source.mp4");
 execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=black:s=320x180:r=25:d=6","-f","lavfi","-i","color=c=white:s=320x180:r=25:d=6","-filter_complex","[0:v][1:v]concat=n=2:v=1:a=0[v]","-map","[v]","-c:v","libx264","-pix_fmt","yuv420p","-threads","1","-y",path],{timeout:30000});
 const {spawnSync}=await import("node:child_process");
 const probe=spawnSync("ffmpeg",["-hide_banner","-nostdin","-i",path,"-map","0:v:0","-an","-sn","-dn","-vf",sceneProbeFilter,"-f","null","-"],{encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024});
 assert.equal(probe.status,0);
 const result=parseClipProbe(probe.stderr);
 assert.equal(result.duration,12);assert.deepEqual(result.candidates,[6]);
 const windows=planClipWindows(result.duration,2,10,result.candidates);
 assert(windows.some(w=>w.selection==="scene_change"&&w.timestamp===6));
 assert(windows.every(w=>w.start>=0&&w.start+w.duration<=result.duration));
 const pipeline=readFileSync(new URL("../src/lib/pipelines/video-clipping-pipeline.ts",import.meta.url),"utf8");
 assert(pipeline.includes('"-vf", sceneProbeFilter'));
 console.log("PASS real FFmpeg fixture: 12s duration, 6s cut, bounded windows");
}finally{rmSync(dir,{recursive:true,force:true});}
