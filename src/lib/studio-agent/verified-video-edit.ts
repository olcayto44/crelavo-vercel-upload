import {execFile} from "node:child_process";
import {mkdtemp,writeFile,readFile,stat,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import {z} from "zod";
import {MAX_VIDEO_BYTES,verifyMp4Bytes,verifyMp4Geometry} from "../verified-mp4.ts";
const run=promisify(execFile);
const base=["-hide_banner","-nostdin","-v","info","-xerror","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov"];
export const VideoTrim=z.strictObject({start:z.number().finite().min(0).max(600),end:z.number().finite().positive().max(600),aspect:z.enum(["16:9","9:16","1:1"])}).refine(v=>v.end-v.start>=0.5&&v.end-v.start<=60,"clip_length");
export async function analyzeVerifiedSceneCuts(bytes:Buffer,ffmpeg:string){
 const proof=await verifyMp4Bytes(bytes,ffmpeg);
 const dir=await mkdtemp(join(tmpdir(),"crelavo-cuts-"));
 try{const file=join(dir,"source.mp4");await writeFile(file,bytes,{mode:0o600});
 const {stderr}=await run(ffmpeg,[...base,"-i",file,"-map","0:V:0","-an","-vf","scale=320:-2,select='gt(scene,0.32)',showinfo","-f","null","-"],{timeout:60000,maxBuffer:2*1024*1024});
 const cuts=Array.from(new Set(Array.from(stderr.matchAll(/\bpts_time:([0-9]+(?:\.[0-9]+)?)/g),m=>Math.round(Number(m[1])*1000)/1000).filter(t=>t>0&&t<proof.durationSeconds))).sort((a,b)=>a-b).slice(0,500);
 return {durationSeconds:proof.durationSeconds,cuts,analysis:"visual_scene_boundaries" as const,semanticGenreVerified:false as const};
 }finally{await rm(dir,{recursive:true,force:true})}
}
export async function trimVerifiedVideo(bytes:Buffer,raw:unknown,ffmpeg:string){
 const v=VideoTrim.parse(raw),source=await verifyMp4Bytes(bytes,ffmpeg);
 if(v.end>source.durationSeconds+0.025)throw Error("clip_outside_source");
 const [width,height]=v.aspect==="16:9"?[1280,720]:v.aspect==="9:16"?[720,1280]:[720,720];
 const dir=await mkdtemp(join(tmpdir(),"crelavo-trim-"));
 try{
 const input=join(dir,"source.mp4"),output=join(dir,"trim.mp4");await writeFile(input,bytes,{mode:0o600});
 await run(ffmpeg,[...base,"-i",input,"-ss",String(v.start),"-t",String(v.end-v.start),"-map","0:V:0","-map","0:a:0?","-vf",`scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`,"-c:v","libx264","-threads","1","-preset","veryfast","-crf","23","-pix_fmt","yuv420p","-c:a","aac","-b:a","128k","-movflags","+faststart","-fs",String(MAX_VIDEO_BYTES),"-y",output],{timeout:70000,maxBuffer:2*1024*1024});
 const info=await stat(output);if(info.size<32||info.size>=MAX_VIDEO_BYTES)throw Error("trim_size_limit");
 const result=await readFile(output),proof=await verifyMp4Bytes(result,ffmpeg);
 if(Math.abs(proof.durationSeconds-(v.end-v.start))>0.25)throw Error("trim_duration_mismatch");
 const geometry=await verifyMp4Geometry(result,ffmpeg,{width,height});
 return {bytes:result,proof:{...proof,...geometry},sourceSha256:source.sha256,edit:v};
 }finally{await rm(dir,{recursive:true,force:true})}
}
