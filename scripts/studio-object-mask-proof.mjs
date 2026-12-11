// Decode the actual mask and reject empty, full, non-binary and mismatched masks.
// Private local processing only; caller must establish asset ownership.
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {createHash} from "node:crypto";
import {verifyVideoEditSource} from "./studio-video-edit-source-proof.mjs";
const exec=promisify(execFile),sha=b=>createHash("sha256").update(b).digest("hex");
export function inspectMaskPlane(b,width,height){
 if(!Buffer.isBuffer(b)||b.length!==width*height||b.length<1)throw Error("MASK_PLANE");
 let white=0,black=0;for(const x of b){if(x>=224)white++;else if(x<=32)black++;}
 const fraction=white/b.length,gray=1-(white+black)/b.length;
 if(fraction<.001||fraction>.6||gray>.03)throw Error("MASK_COVERAGE_REVIEW");
 return {coverage:fraction,grayFraction:gray};
}
export async function verifyObjectMask(source,mask,options={}){
 const a=await verifyVideoEditSource(source,{...options,includeMediaDetails:true}),b=await verifyVideoEditSource(mask,{...options,includeMediaDetails:true});
 if(a.sha256===b.sha256||a.duration_ms<500||a.duration_ms>5000||a.width!==b.width||a.height!==b.height||a.width*a.height>921600||Math.max(a.width,a.height)>1280||b.hasAudio||!Number.isFinite(a.fps)||a.fps<1||a.fps>30.1||!Number.isFinite(b.fps)||Math.abs(a.fps-b.fps)>.1||Math.abs(a.duration_ms-b.duration_ms)>Math.ceil(1000/a.fps)+50)throw Error("MASK_GEOMETRY");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-object-mask-"));
 try{
  const file=join(dir,"mask.mp4");await writeFile(file,mask,{mode:0o600});
  const n=160*90,{stdout:raw}=await exec(options.ffmpeg||"ffmpeg",["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-max_pixels","921600","-protocol_whitelist","file,pipe","-f","mov","-i",file,"-map","0:V:0","-vf","scale=160:90:flags=neighbor,format=gray","-threads","1","-frames:v","153","-pix_fmt","gray","-f","rawvideo","pipe:1"],{encoding:"buffer",timeout:30000,maxBuffer:n*154});
  const frames=raw.length/n;if(!Number.isInteger(frames)||frames<1||frames>152||Math.abs(frames-a.fps*b.duration_ms/1000)>3)throw Error("MASK_FRAME_COUNT");
  const measurements=[];for(let i=0;i<frames;i++)measurements.push(inspectMaskPlane(raw.subarray(i*n,(i+1)*n),160,90));
  const record={policy:"private-mask-proof-v1",sourceSha:a.sha256,maskSha:b.sha256,width:b.width,height:b.height,durationMs:b.duration_ms,fps:b.fps,frames,minCoverage:Math.min(...measurements.map(x=>x.coverage)),maxCoverage:Math.max(...measurements.map(x=>x.coverage)),maxGray:Math.max(...measurements.map(x=>x.grayFraction))};
  return {...record,maskProofSha:sha(Buffer.from(JSON.stringify(record)))};
 }finally{await rm(dir,{recursive:true,force:true});}
}
