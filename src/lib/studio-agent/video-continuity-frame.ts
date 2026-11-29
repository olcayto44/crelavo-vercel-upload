import {execFile} from "node:child_process";
import {mkdtemp,rm,writeFile,readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import sharp from "sharp";
const exec=promisify(execFile);
// Decode all frames near the end and use the last decoded one. Never process a remote URL.
export async function extractContinuityFrame(bytes:Buffer,ffmpeg:string,durationSeconds:number){
 if(bytes.length<32||bytes.length>50_000_000||!Number.isFinite(durationSeconds)||durationSeconds<1||durationSeconds>600)throw Error("continuity_source_invalid");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-continuity-"));
 try{
  const input=join(dir,"source.mp4"),output=join(dir,"last.jpg");
  await writeFile(input,bytes,{mode:0o600});
  await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-ss",String(Math.max(0,durationSeconds-1)),"-f","mov","-i",input,"-map","0:V:0","-an","-vf","scale=1920:1920:force_original_aspect_ratio=decrease:force_divisible_by=2","-c:v","mjpeg","-q:v","3","-f","image2","-update","1",output],{timeout:20000,maxBuffer:1024*1024});
  const frame=await readFile(output);if(frame.length<32||frame.length>2_000_000)throw Error("continuity_frame_size");
  const meta=await sharp(frame,{limitInputPixels:16_000_000,failOn:"error"}).metadata();
  if(meta.format!=="jpeg"||!meta.width||!meta.height)throw Error("continuity_frame_invalid");
  return {bytes:frame,width:meta.width,height:meta.height};
 }finally{await rm(dir,{recursive:true,force:true})}
}
