import "server-only";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {isSpaceVideoDuration,spaceVideoDimensions,type SpaceVideoRatio,type SpaceVideoDuration} from "./space-design-video-plan";
const run=promisify(execFile);
export async function validateSpaceAnimationVideo(bytes:Buffer,seconds:SpaceVideoDuration,expected:{ratio?:SpaceVideoRatio;narration?:boolean}={}){
 if(!isSpaceVideoDuration(seconds))throw Error("invalid_video_duration");
 if(!Buffer.isBuffer(bytes)||bytes.length<1024||bytes.length>100000000||bytes.toString("ascii",4,8)!=="ftyp")throw Error("invalid_mp4");
 const dir=await mkdtemp(join(tmpdir(),"space-video-"));
 try{
 const file=join(dir,"animation.mp4");
 await writeFile(file,bytes);
 const {stdout}=await run(process.env.FFPROBE_PATH||"ffprobe",["-v","error","-show_streams","-show_format","-of","json",file],{timeout:30000,maxBuffer:1024*1024});
 const info=JSON.parse(stdout);
 const videos=(info.streams||[]).filter((s:{codec_type:string})=>s.codec_type==="video");
 const audios=(info.streams||[]).filter((s:{codec_type:string})=>s.codec_type==="audio");
 if(videos.length!==1)throw Error("invalid_video_stream");
 const v=videos[0],duration=Number(info.format?.duration);
 if(!Number.isFinite(duration)||Math.abs(duration-seconds)>0.75||!Number.isInteger(v.width)||!Number.isInteger(v.height)||Math.min(v.width,v.height)<720||Math.max(v.width,v.height)<1080||Math.max(v.width,v.height)>4096)throw Error("video_quality_mismatch");
 if(expected.ratio){const size=spaceVideoDimensions(expected.ratio);if(v.width!==size.width||v.height!==size.height)throw Error("video_ratio_mismatch");}
 if(expected.narration===true&&(audios.length!==1||audios[0].codec_name!=="aac"||!Number.isFinite(Number(audios[0].duration))||Math.abs(Number(audios[0].duration)-seconds)>.25))throw Error("video_narration_missing");
 if(expected.narration===false&&audios.length!==0)throw Error("unexpected_video_audio");
 await run(process.env.FFMPEG_PATH||"ffmpeg",["-nostdin","-v","error","-xerror","-threads","2","-i",file,"-map","0:v:0",...(expected.narration?["-map","0:a:0"]:[]),"-f","null","-"],{timeout:seconds>15?240000:90000,maxBuffer:1024*1024});
 return {duration,width:v.width,height:v.height,hasAudio:audios.length===1,decoded:true as const};
 }finally{await rm(dir,{recursive:true,force:true});}
}
// Technical validation only; visual geometry and provider cost settlement must also pass.
