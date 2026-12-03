// Separate bounded subtitle source verifier; not valid for paid video-edit quotes.
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const exec=promisify(execFile);
export const subtitleSourcePolicy=Object.freeze({maxBytes:90000000,maxDurationMs:600000,maxPixels:2073600,maxSide:1920,maxFps:60,maxAudioChannels:8});
export async function verifySubtitleSource(bytes,{ffmpeg="ffmpeg",ffprobe="ffprobe"}={}){
 const p=subtitleSourcePolicy;
 if(!Buffer.isBuffer(bytes)||bytes.length<32||bytes.length>p.maxBytes||bytes.toString("ascii",4,8)!=="ftyp")throw Error("SUBTITLE_SOURCE_CONTAINER");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-subtitle-source-"));
 try{
  const file=join(dir,"source.mp4");await writeFile(file,bytes,{mode:0o600});
  const {stdout}=await exec(ffprobe,["-v","error","-protocol_whitelist","file,pipe","-f","mov","-show_streams","-show_format","-of","json",file],{timeout:15000,maxBuffer:500000});
  const info=JSON.parse(stdout),v=info.streams?.find(s=>s.codec_type==="video"&&!s.disposition?.attached_pic),a=info.streams?.find(s=>s.codec_type==="audio");
  const width=Number(v?.width),height=Number(v?.height),seconds=Number(v?.duration??info.format?.duration),channels=Number(a?.channels),rate=Number(a?.sample_rate);
  const [num,den]=String(v?.avg_frame_rate||"0/1").split("/").map(Number),fps=num/den;
  if(!v||!a||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>p.maxPixels||Math.max(width,height)>p.maxSide||!Number.isFinite(seconds)||seconds<=0||seconds*1000>p.maxDurationMs||!Number.isFinite(fps)||fps<=0||fps>p.maxFps||!Number.isInteger(channels)||channels<1||channels>p.maxAudioChannels||!Number.isFinite(rate)||rate<8000||rate>96000)throw Error("SUBTITLE_SOURCE_POLICY");
  // Verify the complete first video/audio streams; never process attachments or arbitrary URLs.
  const {stdout:progress}=await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-threads","1","-max_pixels",String(p.maxPixels),"-protocol_whitelist","file,pipe","-f","mov","-i",file,"-map","0:V:0","-map","0:a:0","-progress","pipe:1","-nostats","-f","null","-"],{timeout:180000,maxBuffer:1000000});
  const frame=Number(Array.from(progress.matchAll(/^frame=(\d+)$/gm)).at(-1)?.[1]||0),clock=Number(Array.from(progress.matchAll(/^out_time_us=(\d+)$/gm)).at(-1)?.[1])/1000000;
  if(!/^progress=end$/m.test(progress)||frame<1||!Number.isFinite(clock)||Math.abs(clock-seconds)>.5)throw Error("SUBTITLE_SOURCE_DECODE");
  const durationMs=Math.ceil(Math.max(seconds,clock)*1000);
  if(durationMs>p.maxDurationMs)throw Error("SUBTITLE_SOURCE_DURATION");
  return {purpose:"subtitle_preparation",proofVersion:1,sha256:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length,durationMs,width,height,hasAudio:true,fps,paidVideoEditEligible:false};
 }finally{await rm(dir,{recursive:true,force:true});}
}
