import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import sharp from "sharp";
import {assertPoyoFfmpegAvailable} from "./poyo-ffmpeg-runtime.ts";
const exec=promisify(execFile);
export const libraryMime={
 "image/jpeg":{kind:"image",limit:29999999},"image/png":{kind:"image",limit:29999999},"image/webp":{kind:"image",limit:29999999},
 "video/mp4":{kind:"video",limit:50000000},"video/quicktime":{kind:"video",limit:50000000},
 "audio/mpeg":{kind:"audio",limit:14999999},"audio/wav":{kind:"audio",limit:14999999}
} as const;
export type LibraryMime=keyof typeof libraryMime;
export async function verifyLibraryMedia(bytes:Buffer,mime:LibraryMime){
 const rule=libraryMime[mime];if(bytes.length<32||bytes.length>rule.limit)throw Error("media_size");
 const sha256=createHash("sha256").update(bytes).digest("hex");
 if(rule.kind==="image"){
  const img=sharp(bytes,{limitInputPixels:16_000_000,failOn:"error"});
  const meta=await img.metadata();
  if(meta.format!==({"image/jpeg":"jpeg","image/png":"png","image/webp":"webp"} as Record<string,string>)[mime]||!meta.width||!meta.height||meta.pages&&meta.pages>1)throw Error("image_format");
  await img.resize(64,64,{fit:"inside"}).raw().toBuffer();
  return {sha256,duration_ms:null};
 }
 const format=rule.kind==="video"?"mov":mime==="audio/mpeg"?"mp3":"wav";
 if(rule.kind==="video"&&(bytes.toString("ascii",4,8)!=="ftyp"||mime==="video/quicktime"&&bytes.toString("ascii",8,12)!=="qt  "))throw Error("video_format");
 if(mime==="audio/wav"&&(bytes.toString("ascii",0,4)!=="RIFF"||bytes.toString("ascii",8,12)!=="WAVE"))throw Error("audio_format");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-library-"));
 try{
  const path=join(dir,"original");await writeFile(path,bytes,{mode:0o600});
  const args=["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f",format,"-i",path,"-t","31","-map",rule.kind==="video"?"0:V:0":"0:a:0"];
  if(rule.kind==="video")args.push("-map","0:a?");
  args.push("-progress","pipe:1","-nostats","-f","null","-");
  const r=await exec(assertPoyoFfmpegAvailable(),args,{timeout:45000,maxBuffer:1024*1024});
  const ms=Math.round(Number(Array.from(r.stdout.matchAll(/^out_time_us=(\d+)$/gm)).at(-1)?.[1])/1000);
  if(!/^progress=end$/m.test(r.stdout)||!Number.isFinite(ms)||ms<2000||ms>30000||rule.kind==="video"&&Number(Array.from(r.stdout.matchAll(/^frame=(\d+)$/gm)).at(-1)?.[1]??0)<1)throw Error("reference_duration_or_decode");
  return {sha256,duration_ms:ms};
 }finally{await rm(dir,{recursive:true,force:true})}
}
