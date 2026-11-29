import {execFile} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdtemp,rm,writeFile,readFile,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import {verifyMp4Bytes,verifyMp4Geometry} from "../verified-mp4.ts";
import {verifyPoyoAudio} from "./poyo-magi-delivery.ts";
const exec=promisify(execFile);
type Scene={ordinal:number;bytes:Buffer;sha256:string;durationSeconds:number};
// Bounded technical assembly. Caller must supply owner-scoped verified receipts.
// This function neither fetches provider URLs nor dispatches, settles or bills jobs.
export async function assembleStoryboardMp4(scenes:readonly Scene[],ffmpeg:string,geometry:{width:number;height:number},audio:boolean){
 if(scenes.length<2||scenes.length>20||!Number.isInteger(geometry.width)||!Number.isInteger(geometry.height)||geometry.width<2||geometry.height<2||geometry.width%2||geometry.height%2||geometry.width*geometry.height>8294400)throw Error("assembly_shape");
 const duration=scenes.reduce((n,s)=>n+s.durationSeconds,0);
 if(!Number.isFinite(duration)||duration>600||scenes.reduce((n,s)=>n+s.bytes.length,0)>100_000_000)throw Error("assembly_limit");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-film-"));
 try{
  const inputs:string[]=[],filters:string[]=[],labels:string[]=[];
  for(const [i,s] of scenes.entries()){
   if(s.ordinal!==i||s.bytes.length<32||s.bytes.length>50_000_000||!Number.isFinite(s.durationSeconds)||s.durationSeconds<4||s.durationSeconds>30||createHash("sha256").update(s.bytes).digest("hex")!==s.sha256)throw Error("assembly_scene_receipt");
   const proof=await verifyMp4Bytes(s.bytes,ffmpeg);
   if(Math.abs(proof.durationSeconds-s.durationSeconds)>0.5)throw Error("assembly_scene_duration");
   await verifyMp4Geometry(s.bytes,ffmpeg,geometry);
   if(audio)await verifyPoyoAudio(s.bytes,ffmpeg);
   const path=join(dir,"scene-"+i+".mp4");await writeFile(path,s.bytes,{mode:0o600});
   inputs.push("-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov","-i",path);
   filters.push("["+i+":v:0]fps=25,setsar=1,setpts=PTS-STARTPTS,format=yuv420p[v"+i+"]");
   labels.push("[v"+i+"]");
   if(audio){filters.push("["+i+":a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[a"+i+"]");labels.push("[a"+i+"]")}
  }
  const output=join(dir,"film.mp4");
  filters.push(labels.join("")+"concat=n="+scenes.length+":v=1:a="+(audio?1:0)+"[v]"+(audio?"[a]":""));
  await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror",...inputs,"-filter_complex_threads","2","-filter_complex",filters.join(";"),"-map","[v]",...(audio?["-map","[a]","-c:a","aac","-b:a","160k"]:["-an"]),"-c:v","libx264","-preset","veryfast","-crf","22","-threads","2","-pix_fmt","yuv420p","-movflags","+faststart","-fs","50000000",output],{timeout:110000,maxBuffer:1024*1024});
  const size=(await stat(output)).size;if(size<32||size>=50_000_000)throw Error("assembly_output_limit");
  const bytes=await readFile(output),proof=await verifyMp4Bytes(bytes,ffmpeg);
  if(Math.abs(proof.durationSeconds-duration)>Math.min(2,scenes.length*.5))throw Error("assembly_duration");
  await verifyMp4Geometry(bytes,ffmpeg,geometry);
  if(audio)await verifyPoyoAudio(bytes,ffmpeg);
  return {bytes,proof:{...proof,...geometry,audioVerified:audio,sceneCount:scenes.length},providerCalled:false as const};
 }finally{await rm(dir,{recursive:true,force:true})}
}
