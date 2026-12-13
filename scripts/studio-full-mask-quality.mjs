// Full-frame bounded object-removal fidelity evidence; never asserts semantic success.
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {verifyObjectMask,inspectMaskPlane} from "./studio-object-mask-proof.mjs";
import {comparePcm} from "./studio-special-quality-local.mjs";
const exec=promisify(execFile),W=160,H=90,N=W*H,limit=152;
export const maskQualityPolicy="object-full-frame-fidelity-v1";
export function assessMaskFrame(a,b,mask){
 if(!Buffer.isBuffer(a)||!Buffer.isBuffer(b)||a.length!==N*3||b.length!==N*3)throw Error("MASK_FRAME_SCOPE");
 const coverage=inspectMaskPlane(mask,W,H);
 let outside=0,inside=0,outError=0,inError=0,outLarge=0,inChanged=0;
 // Ignore a 2-pixel boundary ring, where resampling and compression can differ.
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
  const i=y*W+x;let max=0,min=255;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const v=mask[(y+dy)*W+x+dx];max=Math.max(max,v);min=Math.min(min,v);}
  const p=i*3,d=(Math.abs(a[p]-b[p])+Math.abs(a[p+1]-b[p+1])+Math.abs(a[p+2]-b[p+2]))/3;
  if(max<=32){outside++;outError+=d;if(d>25)outLarge++;}
  else if(min>=224){inside++;inError+=d;if(d>18)inChanged++;}
 }
 const outsideMae=outside?outError/outside:Infinity,insideMae=inside?inError/inside:0,outsideLarge=outside?outLarge/outside:1,insideChanged=inside?inChanged/inside:0;
 return {coverage:coverage.coverage,outsideMae,outsideLarge,insideMae,insideChanged,passed:outside>=N*.2&&inside>=10&&outsideMae<=8&&outsideLarge<=.04&&insideMae>=10&&insideChanged>=.2};
}
export function evaluateMaskFrames(frames,timing,audio,hasAudio){
 const valid=Array.isArray(frames)&&frames.length>=1&&frames.length<=limit&&frames.every(f=>f.passed===true);
 return {policy:maskQualityPolicy,decision:valid&&timing===true&&(!hasAudio||audio?.passed===true)?"candidate":"manual_review",frameCount:Array.isArray(frames)?frames.length:0,failedFrames:Array.isArray(frames)?frames.filter(f=>!f.passed).length:0,timingPassed:timing===true,audio:audio??null,fullFrameCompared:valid||Array.isArray(frames)&&frames.length>=1,semanticApproval:false};
}
export async function inspectFullMaskQuality(source,mask,result,options={}){
 const fail=reason=>({policy:maskQualityPolicy,decision:"manual_review",reason,semanticApproval:false});
 if(![source,mask,result].every(b=>Buffer.isBuffer(b)&&b.length>0&&b.length<=50000000))return fail("input_scope");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-mask-quality-"));
 try{
  const p=await verifyObjectMask(source,mask,options),a=join(dir,"source.mp4"),b=join(dir,"result.mp4"),m=join(dir,"mask.mp4");
  await Promise.all([writeFile(a,source,{mode:0o600}),writeFile(b,result,{mode:0o600}),writeFile(m,mask,{mode:0o600})]);
  const ff=options.ffmpeg||"ffmpeg",fp=options.ffprobe||"ffprobe",common=["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-threads","1","-max_pixels","921600","-protocol_whitelist","file,pipe","-f","mov"];
  const decode=async(file,fmt,ch,flags)=>(await exec(ff,[...common,"-i",file,"-map","0:V:0","-vf","scale=160:90:flags="+flags+",format="+fmt,"-fps_mode","passthrough","-frames:v",String(limit+1),"-threads","1","-pix_fmt",fmt,"-f","rawvideo","pipe:1"],{encoding:"buffer",timeout:30000,maxBuffer:N*ch*(limit+1)+1024})).stdout;
  const info=async file=>JSON.parse((await exec(fp,["-v","error","-protocol_whitelist","file,pipe","-f","mov","-show_entries","stream=codec_type,width,height,channels:format=duration","-of","json",file],{timeout:10000,maxBuffer:20000})).stdout);
  const pts=async file=>JSON.parse((await exec(fp,["-v","error","-protocol_whitelist","file,pipe","-f","mov","-select_streams","V:0","-show_frames","-show_entries","frame=best_effort_timestamp_time","-of","json",file],{timeout:15000,maxBuffer:100000})).stdout).frames.map(f=>Number(f.best_effort_timestamp_time));
  const [ai,bi]=await Promise.all([info(a),info(b)]),av=ai.streams.filter(x=>x.codec_type==="video"),bv=bi.streams.filter(x=>x.codec_type==="video"),aa=ai.streams.filter(x=>x.codec_type==="audio"),ba=bi.streams.filter(x=>x.codec_type==="audio");
  if(av.length!==1||bv.length!==1||av[0].width!==bv[0].width||av[0].height!==bv[0].height||aa.length!==ba.length||aa.length>1||!ai.streams.every(x=>["video","audio"].includes(x.codec_type))||!bi.streams.every(x=>["video","audio"].includes(x.codec_type))||aa.length&&(![1,2].includes(aa[0].channels)||aa[0].channels!==ba[0].channels)||Math.abs(Number(ai.format.duration)-Number(bi.format.duration))>.10)return fail("geometry_audio_scope");
  const [ta,tb,tm]=await Promise.all([pts(a),pts(b),pts(m)]),n=ta.length;
  if(n!==p.frames||n<1||n>limit||tb.length!==n||tm.length!==n||!ta.every((t,i)=>[t,tb[i],tm[i]].every(Number.isFinite)&&Math.abs(t-tb[i])<=.5/p.fps&&Math.abs(t-tm[i])<=.5/p.fps&&(i===0||t>ta[i-1]&&tb[i]>tb[i-1]&&tm[i]>tm[i-1])))return fail("frame_timing");
  const [ar,br,mr]=await Promise.all([decode(a,"rgb24",3,"bilinear"),decode(b,"rgb24",3,"bilinear"),decode(m,"gray",1,"neighbor")]);
  if(ar.length!==n*N*3||br.length!==ar.length||mr.length!==n*N)return fail("frame_count");
  const frames=Array.from({length:n},(_,i)=>assessMaskFrame(ar.subarray(i*N*3,(i+1)*N*3),br.subarray(i*N*3,(i+1)*N*3),mr.subarray(i*N,(i+1)*N)));
  let audio=null;
  if(aa.length){const pcm=async file=>(await exec(ff,[...common,"-i",file,"-map","0:a:0","-vn","-ac",String(aa[0].channels),"-ar","8000","-t","5.1","-c:a","pcm_s16le","-f","s16le","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:200000})).stdout;
   const [pa,pb]=await Promise.all([pcm(a),pcm(b)]);const channel=idx=>{const extract=raw=>{const n=Math.floor(raw.length/(2*aa[0].channels)),out=Buffer.alloc(n*2);for(let j=0;j<n;j++)raw.copy(out,j*2,(j*aa[0].channels+idx)*2,(j*aa[0].channels+idx)*2+2);return out;};return comparePcm(extract(pa),extract(pb));};
   const channels=Array.from({length:aa[0].channels},(_,i)=>channel(i));audio={passed:channels.every(x=>x.passed===true),channels};
  }
  return evaluateMaskFrames(frames,true,audio,aa.length>0);
 }catch{return fail("full_mask_comparison_unavailable")}finally{await rm(dir,{recursive:true,force:true})}
}
