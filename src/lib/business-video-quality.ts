import {execFile} from "node:child_process";
import {mkdtemp,rm,writeFile,readFile,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import {verifyBusinessVideoArtifact} from "./business-video-artifact.ts";
const exec=promisify(execFile);
const sizes={"16:9":[1920,1080],"9:16":[1080,1920],"1:1":[1080,1080]} as const;
export async function verifyBusinessVideoQuality(bytes:Buffer,ffmpeg:string,input:{owner:string;jobId:string;duration:number;aspect:keyof typeof sizes},minimumSeconds:4|5=5){
 const expected=sizes[input.aspect];
 if(!expected)throw Error("creative_video_format_unverified");
 const proof=await verifyBusinessVideoArtifact(bytes,ffmpeg,input,minimumSeconds);
 const dir=await mkdtemp(join(tmpdir(),"crelavo-business-quality-"));
 try{
 const file=join(dir,"artifact.mp4");await writeFile(file,bytes,{mode:0o600});
 const base=["-hide_banner","-nostdin","-xerror","-err_detect","explode","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov","-i",file];
 const video=await exec(ffmpeg,[...base,"-v","info","-map","0:V:0","-an","-vf","showinfo","-progress","pipe:1","-nostats","-f","null","-"],{timeout:45000,maxBuffer:8*1024*1024});
 const frames=video.stderr.split("\n").filter(line=>line.includes("Parsed_showinfo")&&/\bn:\s*\d+\b/.test(line)&&/\bs:\d+x\d+\b/.test(line));
 // Bounded numeric-only diagnostics for the explicitly authorized owner recovery.
 // Never log frame metadata, filenames, signed URLs or credentials.
 if(minimumSeconds===4&&process.env.CRELAVO_VIDEO_OWNER_ACCEPTANCE==="approved-one-magi2-4s"&&process.env.VERCEL_ENV==="production"&&process.env.VERCEL_GIT_COMMIT_REF==="integration/crelavo-final-20261205"){
  const formats=new Set<string>();
  for(const frame of frames){const size=frame.match(/\bs:(\d+)x(\d+)\b/),sar=frame.match(/\bsar:(\d+)\/(\d+)\b/);if(size&&sar)formats.add(size[1]+"x"+size[2]+" sar "+sar[1]+"/"+sar[2]);if(formats.size>=8)break;}
  console.log("OWNER_VIDEO_QUALITY_EVIDENCE "+JSON.stringify({expected,decodedFrameCount:frames.length,formats:[...formats]}));
 }
 // 0/1 means unspecified, not a verified square-pixel aspect. Do not accept it.
 // The controlled Studio worker may perform a lossless metadata-only remux and reverify.
 if(minimumSeconds===4&&frames.length&&frames.every(frame=>{const size=frame.match(/\bs:(\d+)x(\d+)\b/),sar=frame.match(/\bsar:(\d+)\/(\d+)\b/);return !!size&&Number(size[1])===expected[0]&&Number(size[2])===expected[1]&&!!sar&&Number(sar[1])===0&&Number(sar[2])===1}))throw Error("creative_video_unspecified_sar");
 if(!frames.length||frames.some(frame=>{const size=frame.match(/\bs:(\d+)x(\d+)\b/),sar=frame.match(/\bsar:(\d+)\/(\d+)\b/);return !size||Number(size[1])!==expected[0]||Number(size[2])!==expected[1]||!sar||Number(sar[1])!==Number(sar[2])||Number(sar[1])===0}))throw Error("creative_video_resolution_or_aspect_mismatch");
 const videoSeconds=Number(Array.from(video.stdout.matchAll(/^out_time_us=(\d+)$/gm)).at(-1)?.[1])/1000000;
 if(!/^progress=end$/m.test(video.stdout)||!Number.isFinite(videoSeconds)||Math.abs(videoSeconds-input.duration)>0.5)throw Error("creative_video_duration_mismatch");
 const audio=await exec(ffmpeg,[...base,"-v","error","-map","0:a:0","-vn","-progress","pipe:1","-nostats","-f","null","-"],{timeout:30000,maxBuffer:1024*1024}).catch(()=>{throw Error("creative_video_audio_unverified")});
 const audioSeconds=Number(Array.from(audio.stdout.matchAll(/^out_time_us=(\d+)$/gm)).at(-1)?.[1])/1000000;
 if(!/^progress=end$/m.test(audio.stdout)||!Number.isFinite(audioSeconds)||Math.abs(audioSeconds-input.duration)>0.5)throw Error("creative_video_audio_duration_mismatch");
 return {...proof,width:expected[0],height:expected[1],videoSeconds,audioSeconds,aspect:input.aspect,technicalQualityVerified:true as const};
 }finally{await rm(dir,{recursive:true,force:true})}
}

/** Repair only an already decoded, exact-resolution Studio pilot with unspecified SAR.
 * Stream copy preserves compressed video/audio; no scale, crop, re-encoding or provider call.
 * Callers must run the complete strict verifier again on the returned bytes.
 */
export async function remuxStudioUnspecifiedSar(bytes:Buffer,ffmpeg:string,aspect:keyof typeof sizes){
 const cap=50*1024*1024;
 if(!sizes[aspect]||bytes.length<32||bytes.length>cap)throw Error("creative_video_remux_input");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-studio-sar-"));
 try{
  const source=join(dir,"original.mp4"),output=join(dir,"normalized.mp4");
  await writeFile(source,bytes,{mode:0o600});
  await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov","-i",source,"-map","0:V:0","-map","0:a:0","-c","copy","-aspect",aspect,"-movflags","+faststart","-fs",String(cap),"-f","mp4",output],{timeout:30000,maxBuffer:1024*1024});
  const info=await stat(output);
  if(!info.isFile()||info.size<32||info.size>cap)throw Error("creative_video_remux_size");
  const result=await readFile(output);
  if(result.length!==info.size)throw Error("creative_video_remux_read");
  return result;
 }finally{await rm(dir,{recursive:true,force:true})}
}
