import "server-only";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const run=promisify(execFile);
export async function validateSpaceAnimationVideo(bytes:Buffer,seconds:5|10|15){
 if(!Buffer.isBuffer(bytes)||bytes.length<1024||bytes.length>100000000||bytes.toString("ascii",4,8)!=="ftyp")throw Error("invalid_mp4");
 const dir=await mkdtemp(join(tmpdir(),"space-video-"));
 try{
 const file=join(dir,"animation.mp4");
 await writeFile(file,bytes);
 const {stdout}=await run(process.env.FFPROBE_PATH||"ffprobe",["-v","error","-show_streams","-show_format","-of","json",file],{timeout:30000,maxBuffer:1024*1024});
 const info=JSON.parse(stdout);
 const videos=(info.streams||[]).filter((s:{codec_type:string})=>s.codec_type==="video");
 if(videos.length!==1)throw Error("invalid_video_stream");
 const v=videos[0],duration=Number(info.format?.duration);
 if(!Number.isFinite(duration)||Math.abs(duration-seconds)>0.75||!Number.isInteger(v.width)||!Number.isInteger(v.height)||Math.min(v.width,v.height)<720||Math.max(v.width,v.height)<1080||Math.max(v.width,v.height)>4096)throw Error("video_quality_mismatch");
 await run(process.env.FFMPEG_PATH||"ffmpeg",["-nostdin","-v","error","-xerror","-threads","2","-i",file,"-map","0:v:0","-f","null","-"],{timeout:90000,maxBuffer:1024*1024});
 return {duration,width:v.width,height:v.height,decoded:true as const};
 }finally{await rm(dir,{recursive:true,force:true});}
}
// Technical validation only; visual geometry and provider cost settlement must also pass.
