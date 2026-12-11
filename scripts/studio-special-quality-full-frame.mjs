// Strict bounded enhancement machine-review candidate. Never makes provider calls.
// Every decoded frame and its presentation time is compared. Inconclusive results
// remain manual; detail gain is a conservative proxy, not a semantic guarantee.
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {compareLuma,compareRgb,comparePcm,assessEnhancement} from "./studio-special-quality-local.mjs";
const exec=promisify(execFile),size=160*90,frameMax=152;
export const fullFramePolicy="enhance-full-frame-fidelity-v2";
export function evaluateFullFrame({frames,timingPassed,geometryPassed,hasAudio,audio}){
 const count=Array.isArray(frames)?frames.length:0,base=assessEnhancement({frames,audio,hasAudio,geometryPassed});
 const meanDetailRatio=count?frames.reduce((sum,f)=>sum+f.detailRatio,0)/count:0;
 const detailGain=Number.isFinite(meanDetailRatio)&&meanDetailRatio>=1.02;
 const summary={policy:fullFramePolicy,decision:base.decision==="eligible"&&count<=frameMax&&timingPassed===true&&detailGain?"eligible":"manual_review",frameCount:count,timingPassed:timingPassed===true,geometryPassed:geometryPassed===true,meanDetailRatio,detailGain,hasAudio,audio:audio??null};
 if(count&&count<=frameMax)Object.assign(summary,{minSsim:Math.min(...frames.map(f=>f.ssim)),maxMae:Math.max(...frames.map(f=>f.mae)),maxLargeChange:Math.max(...frames.map(f=>f.largeChange)),minSourceDetail:Math.min(...frames.map(f=>f.sourceDetail)),minDetailRatio:Math.min(...frames.map(f=>f.detailRatio)),maxDetailRatio:Math.max(...frames.map(f=>f.detailRatio)),maxEdgeError:Math.max(...frames.map(f=>f.edgeError)),maxColorMae:Math.max(...frames.map(f=>f.colorMae)),maxColorLargeChange:Math.max(...frames.map(f=>f.colorLargeChange))});
 return summary;
}
export async function inspectFullFrameEnhancement(source,result,p,g,options={}){
 const fail=reason=>({policy:fullFramePolicy,decision:"manual_review",reason});
 if(!Buffer.isBuffer(source)||!Buffer.isBuffer(result)||source.length>50000000||result.length>50000000||!Number.isSafeInteger(p.duration_ms)||p.duration_ms<500||p.duration_ms>5000||!Number.isFinite(p.fps)||p.fps<1||p.fps>30.1||!Number.isFinite(g.fps)||Math.abs(p.fps-g.fps)>.05||p.width!==g.width||p.height!==g.height||Math.abs(p.duration_ms-g.duration_ms)>100||p.hasAudio!==g.hasAudio)return fail("geometry_or_timing_scope");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-full-quality-"));
 try{
  const a=join(dir,"source.mp4"),b=join(dir,"result.mp4");await writeFile(a,source,{mode:0o600});await writeFile(b,result,{mode:0o600});
  const ffmpeg=options.ffmpeg||"ffmpeg",ffprobe=options.ffprobe||"ffprobe",base=["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-threads","1","-max_pixels","921600","-protocol_whitelist","file,pipe","-f","mov"];
  const decode=async(file,fmt,channels)=>(await exec(ffmpeg,[...base,"-i",file,"-map","0:V:0","-vf","scale=160:90,format="+fmt,"-fps_mode","passthrough","-frames:v",String(frameMax+1),"-threads","1","-pix_fmt",fmt,"-f","rawvideo","pipe:1"],{encoding:"buffer",timeout:30000,maxBuffer:size*channels*(frameMax+1)+1024})).stdout;
  const timestamps=async(file)=>{const {stdout}=await exec(ffprobe,["-v","error","-protocol_whitelist","file,pipe","-f","mov","-select_streams","V:0","-show_frames","-show_entries","frame=best_effort_timestamp_time","-of","json",file],{timeout:15000,maxBuffer:100000});return JSON.parse(stdout).frames.map(f=>Number(f.best_effort_timestamp_time));};
  const streams=async(file)=>{const {stdout}=await exec(ffprobe,["-v","error","-protocol_whitelist","file,pipe","-f","mov","-show_entries","stream=codec_type,channels:stream_disposition=attached_pic","-of","json",file],{timeout:15000,maxBuffer:20000});return JSON.parse(stdout).streams;};
  const [sa,sb]=await Promise.all([streams(a),streams(b)]);
  // Mono only for automated waveform comparison; stereo/multitrack stays manual.
  const scoped=s=>s.filter(x=>x.codec_type==="video").length===1&&!s.some(x=>x.disposition?.attached_pic)&&s.every(x=>["video","audio"].includes(x.codec_type))&&s.filter(x=>x.codec_type==="audio").length===(p.hasAudio?1:0)&&s.filter(x=>x.codec_type==="audio").every(x=>x.channels===1);
  if(!scoped(sa)||!scoped(sb))return fail("audio_or_stream_scope");
  const [ta,tb]=await Promise.all([timestamps(a),timestamps(b)]),n=ta.length;
  if(n<5||n>frameMax||tb.length!==n||!ta.every((t,i)=>Number.isFinite(t)&&Number.isFinite(tb[i])&&Math.abs(t-tb[i])<=.5/p.fps&&(i===0||t>ta[i-1]&&tb[i]>tb[i-1])))return fail("frame_timing");
  const ag=await decode(a,"gray",1),bg=await decode(b,"gray",1),ac=await decode(a,"rgb24",3),bc=await decode(b,"rgb24",3);
  if(ag.length!==n*size||bg.length!==n*size||ac.length!==n*size*3||bc.length!==n*size*3)return fail("frame_count");
  const frames=[];for(let i=0;i<n;i++){frames.push({...compareLuma(ag.subarray(i*size,(i+1)*size),bg.subarray(i*size,(i+1)*size)),...compareRgb(ac.subarray(i*size*3,(i+1)*size*3),bc.subarray(i*size*3,(i+1)*size*3))});}
  const pcm=async(file)=>(await exec(ffmpeg,[...base,"-i",file,"-map","0:a:0","-vn","-ac","1","-ar","8000","-t","5.1","-c:a","pcm_s16le","-f","s16le","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:100000})).stdout;
  const audio=p.hasAudio?comparePcm(await pcm(a),await pcm(b)):null;
  return evaluateFullFrame({frames,timingPassed:true,geometryPassed:true,hasAudio:p.hasAudio,audio});
 }catch{return fail("full_frame_comparison_unavailable");}finally{await rm(dir,{recursive:true,force:true});}
}
