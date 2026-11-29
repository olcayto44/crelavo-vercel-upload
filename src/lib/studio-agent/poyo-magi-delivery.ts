import {execFile} from "node:child_process";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import {readBoundedVideo,verifyMp4Bytes,verifyMp4Geometry,MAX_VIDEO_BYTES} from "../verified-mp4.ts";
import {trustedProviderOutput,verifiedVideoPath,readPrivateVideoDelivery,type VideoIdentity} from "./central-video-delivery.ts";
const exec=promisify(execFile);
type Store={put:(path:string,bytes:Buffer)=>Promise<void>;read:(path:string)=>Promise<Buffer>};
export async function verifyPoyoAudio(bytes:Buffer,ffmpeg:string){
 if(bytes.length<32||bytes.length>MAX_VIDEO_BYTES)throw Error("audio_input_invalid");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-poyo-audio-"));
 try{
  const file=join(dir,"artifact.mp4");await writeFile(file,bytes,{mode:0o600});
  // Required audio map (not optional), decode to completion, require progress.
  const {stdout}=await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-threads","1","-protocol_whitelist","file,pipe","-f","mov","-i",file,"-map","0:a:0","-vn","-progress","pipe:1","-nostats","-f","null","-"],{timeout:20000,maxBuffer:1024*1024});
  const t=Array.from(stdout.matchAll(/^out_time_us=(\d+)$/gm)).at(-1);
  if(!/^progress=end$/m.test(stdout)||Number(t?.[1]??0)<3000000)throw Error("audio_decode_incomplete");
  return true as const;
 }finally{await rm(dir,{recursive:true,force:true});}
}
export async function preparePoyoMagiDelivery(id:VideoIdentity,providerUrl:string,allowedOrigins:readonly string[],ffmpeg:string,store:Store,transport:typeof fetch=fetch){
 const url=trustedProviderOutput(providerUrl,allowedOrigins);
 const bytes=await readBoundedVideo(await transport(url,{method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(30000)}));
 const result=await verifyMp4Bytes(bytes,ffmpeg);
 if(Math.abs(result.durationSeconds-4)>0.5)throw Error("poyo_duration_mismatch");
 await verifyMp4Geometry(bytes,ffmpeg,{width:1920,height:1080});
 const audioVerified=await verifyPoyoAudio(bytes,ffmpeg);
 const path=verifiedVideoPath(id,result.sha256);
 const proof={...result,width:1920,height:1080,path};
 await store.put(path,bytes);
 await readPrivateVideoDelivery(id,proof,store.read);
 return {...proof,audioVerified};
}
