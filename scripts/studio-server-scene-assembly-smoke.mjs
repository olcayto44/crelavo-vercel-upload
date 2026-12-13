import assert from "node:assert/strict";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {createHash} from "node:crypto";
import {renderSceneFilm} from "./studio-server-scene-assembly.mjs";
const exec=promisify(execFile),dir=await mkdtemp(join(tmpdir(),"studio-film-test-"));
const rows=[{index:1,model:"magi",prompt:"Synthetic portrait scene",aspect:"9:16",jobId:"11111111-1111-4111-8111-111111111111"},{index:2,model:"wan",prompt:"Synthetic wide scene",aspect:"16:9",jobId:"22222222-2222-4222-8222-222222222222"}];
try{
 const a=join(dir,"a.mp4"),b=join(dir,"b.mp4");
 await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","testsrc2=size=180x320:rate=25","-f","lavfi","-i","sine=frequency=440:sample_rate=48000","-t","4","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-y",a],{timeout:20000});
 await exec("ffmpeg",["-hide_banner","-nostdin","-v","error","-f","lavfi","-i","testsrc2=size=320x180:rate=25","-t","5","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-an","-y",b],{timeout:20000});
 const files=[await readFile(a),await readFile(b)],seen=[];
 const result=await renderSceneFilm(rows,async s=>{seen.push(s.jobId);return files[s.index-1]});
 assert.deepEqual(seen,rows.map(s=>s.jobId));assert.equal(result.seconds,9);assert.equal(result.width,720);assert.equal(result.height,1280);
 assert.equal(result.sha256,createHash("sha256").update(result.bytes).digest("hex"));assert.ok(result.bytes.length>1024);
 const output=join(dir,"output.mp4");await writeFile(output,result.bytes);
 const stats=await exec("ffmpeg",["-hide_banner","-nostdin","-v","info","-i",output,"-map","0:a:0","-t","3","-af","volumedetect","-f","null","-"],{timeout:15000});
 assert.match(stats.stderr,/mean_volume: -(?:1[0-9]|2[0-9]|3[0-9])(?:\.\d+)? dB/);
 await assert.rejects(()=>renderSceneFilm(rows,async()=>Buffer.alloc(2000)),/ASSEMBLY_INPUT_INVALID/);
 console.log("PASS synthetic 9s MP4 assembly, portrait/wide normalization, original audio, silent scene and output digest; no provider or database calls");
}finally{await rm(dir,{recursive:true,force:true})}
