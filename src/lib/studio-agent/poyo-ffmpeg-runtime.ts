import ffmpegStatic from "ffmpeg-static";
import {accessSync,constants} from "node:fs";
import {join,isAbsolute} from "node:path";
import {execFileSync} from "node:child_process";
// Static dependency import keeps the binary package visible to Next's file tracer.
let verifiedPath:string|undefined;
export function assertPoyoFfmpegAvailable():string{
 if(verifiedPath)return verifiedPath;
 const candidates=[ffmpegStatic,join(process.cwd(),"node_modules","ffmpeg-static","ffmpeg"),"/var/task/node_modules/ffmpeg-static/ffmpeg"];
 for(const path of new Set(candidates)){
  if(typeof path!=="string"||!isAbsolute(path))continue;
  try{
   accessSync(path,constants.X_OK);
   const version=execFileSync(path,["-version"],{encoding:"utf8",timeout:3000,maxBuffer:65536});
   if(!/^ffmpeg version /i.test(version))continue;
   verifiedPath=path;return path;
  }catch{/* try only trusted packaged paths */}
 }
 throw Error("poyo_preflight_ffmpeg_unavailable");
}
