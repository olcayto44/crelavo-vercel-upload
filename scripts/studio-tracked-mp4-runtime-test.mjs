import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtemp,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {composeMp4,validateTimeline,runFfmpeg} from "./studio-ffmpeg-compose.mjs";
const dir=await mkdtemp(join(tmpdir(),"track-mp4-")),source=join(dir,"source.mp4"),output=join(dir,"output.mp4");
const ffmpeg=process.env.FFMPEG_PATH||"ffmpeg",ffprobe=process.env.FFPROBE_PATH||"ffprobe";
try{
 // Static red left half / blue right half, with track traveling from left to right.
 await runFfmpeg(ffmpeg,["-hide_banner","-v","error","-f","lavfi","-i","color=red:s=320x180:r=30:d=2","-f","lavfi","-i","sine=frequency=440:sample_rate=48000:duration=2","-vf","drawbox=x=160:y=0:w=160:h=180:color=blue:t=fill","-c:v","libx264","-pix_fmt","yuv420p","-threads","1","-c:a","aac","-shortest","-y",source]);
 const points=Array.from({length:9},(_,i)=>({at:i/4,x:.25+.5*i/8,y:.5}));
 const clip={path:"u/p/source.mp4",start:0,end:2,duration:2,subjectTrack:{width:320,height:180,start:0,end:2,points}};
 const raw={clips:[clip],ratio:"9:16",resolution:480,includeAudio:true,framing:"blur"};
 const timeline=validateTimeline(raw,"u","p");
 assert.throws(()=>validateTimeline({...raw,ratio:"16:9"},"u","p"));
 assert.throws(()=>validateTimeline({...raw,clips:[{...clip,rotation:90}]},"u","p"));
 assert.throws(()=>validateTimeline({...raw,clips:[{...clip,subjectTrack:{...clip.subjectTrack,points:[points[0],points[8]]}}]},"u","p"));
 await composeMp4({ffmpeg,ffprobe,timeline,sourceFiles:[source],dir,output});
 const probe=JSON.parse(execFileSync(ffprobe,["-v","error","-show_streams","-show_format","-of","json",output],{encoding:"utf8"}));
 assert(probe.streams.some(s=>s.codec_type==="video"&&s.codec_name==="h264"&&s.width===timeline.width&&s.height===timeline.height));assert(probe.streams.some(s=>s.codec_type==="audio"&&s.codec_name==="aac"));assert(Math.abs(Number(probe.format.duration)-2)<.25);
 const pixel=at=>execFileSync(ffmpeg,["-v","error","-ss",String(at),"-i",output,"-vf","scale=1:1","-frames:v","1","-pix_fmt","rgb24","-f","rawvideo","pipe:1"]);
 const early=pixel(.1),late=pixel(1.8);assert(early[0]>early[2]+80&&late[2]>late[0]+80,"time-varying crop must actually move from red to blue");
 console.log("PASS real tracked 9:16 H264/AAC MP4, duration and moving crop");
}finally{await rm(dir,{recursive:true,force:true});}
