// Local worker verification only: no API, wallet or customer data transfers.
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,readFile,rm,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
const exec=promisify(execFile);
const opts={timeout:30000,maxBuffer:500000};
const tools=(o={})=>({ffmpeg:o.ffmpeg||"ffmpeg",ffprobe:o.ffprobe||"ffprobe"});
async function probe(file,ffprobe,format){
 const {stdout}=await exec(ffprobe,["-v","error","-protocol_whitelist","file,pipe",...(format?["-f",format]:[]),"-show_streams","-show_format","-of","json",file],opts);
 const p=JSON.parse(stdout);if(!Array.isArray(p.streams))throw Error("MEDIA_PROBE_FAILED");return p;
}
export async function inspectTransparentWebm(bytes,options={}){
 if(!Buffer.isBuffer(bytes)||bytes.length<32||bytes.length>50000000||bytes.readUInt32BE(0)!==0x1a45dfa3)throw Error("INVALID_WEBM");
 const {ffmpeg,ffprobe}=tools(options),dir=await mkdtemp(join(tmpdir(),"crelavo-alpha-"));
 try{
  const file=join(dir,"output.webm");await writeFile(file,bytes,{mode:0o600});
  const info=await probe(file,ffprobe,"matroska");
  const v=info.streams.find(s=>s.codec_type==="video"&&!s.disposition?.attached_pic);
  const width=Number(v?.width),height=Number(v?.height),duration=Number(info.format?.duration);
  if(info.streams.filter(s=>s.codec_type==="video").length!==1)throw Error("WEBM_VIDEO_STREAM_SCOPE");
  if(!v||v.codec_name!=="vp9"||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>8294400||Math.max(width,height)>3840||!Number.isFinite(duration)||duration<.5||duration>30.5)throw Error("WEBM_GEOMETRY_OR_CODEC_REVIEW");
  const base=["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","matroska","-c:v","libvpx-vp9"];
  // FFmpeg's default native VP9 decoder can drop alpha. Explicitly decode with libvpx.
  const {stdout:progress}=await exec(ffmpeg,[...base,"-i",file,"-map","0:V:0","-map","0:a?","-progress","pipe:1","-nostats","-f","null","-"],{timeout:90000,maxBuffer:1000000});
  if(!/^progress=end$/m.test(progress))throw Error("WEBM_DECODE_INCOMPLETE");
  const sampleCount=5;let framesWithMixedAlpha=0;
  for(let i=0;i<sampleCount;i++){
   const at=duration*(i+.5)/sampleCount;
   const {stdout}=await exec(ffmpeg,[...base,"-ss",String(at),"-i",file,"-map","0:V:0","-vf","alphaextract,scale=64:36","-frames:v","1","-pix_fmt","gray","-f","rawvideo","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:8192});
   if(stdout.length!==2304)throw Error("ALPHA_DECODE_INCOMPLETE");
   let transparent=0,opaque=0;
   for(const a of stdout){if(a<=16)transparent++;if(a>=239)opaque++;}
   if(transparent>=24&&opaque>=24)framesWithMixedAlpha++;
   else if(opaque===0||transparent===0)throw Error("ALPHA_SAMPLE_EMPTY_OR_OPAQUE");
  }
  if(framesWithMixedAlpha<Math.ceil(sampleCount*.67))throw Error("ALPHA_COVERAGE_REVIEW");
  return {geometry:{width,height,durationMs:Math.round(duration*1000),hasAudio:info.streams.some(s=>s.codec_type==="audio"),decoded:true},review:{codec:"vp9",mime:"video/webm",sampleCount,framesWithMixedAlpha,verifiedBy:"worker_decoded_alpha"},sha256:createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length};
 }finally{await rm(dir,{recursive:true,force:true});}
}
// Caller owns the verified local MP4 path. Deliver bounded, timestamped WAV chunks
// one at a time to a consumer; avoid holding a whole long video/audio track in memory.
export async function extractCaptionAudioChunks(file,consume,options={}){
 const {ffmpeg,ffprobe}=tools(options);
 const metadata=await stat(file);
 if(!metadata.isFile()||metadata.size<32||metadata.size>500000000)throw Error("CAPTION_SOURCE_SIZE");
 const info=await probe(file,ffprobe,"mov");
 const v=info.streams.find(s=>s.codec_type==="video"&&!s.disposition?.attached_pic);
 const a=info.streams.find(s=>s.codec_type==="audio");
 const sourceDuration=Number(v?.duration??info.format?.duration);
 if(!v||!a||!Number.isFinite(sourceDuration)||sourceDuration<=0||sourceDuration>7200)throw Error("CAPTION_AUDIO_OR_DURATION_INVALID");
 // Source proof uses the larger of the decoded clock and video stream clock.
 // Reconcile that verified millisecond duration rather than losing AAC padding.
 const expected=options.expectedDurationMs;
 if(expected!==undefined&&(!Number.isSafeInteger(expected)||expected<1||expected>7200000||Math.abs(expected/1000-sourceDuration)>.5))throw Error("CAPTION_SOURCE_CLOCK_MISMATCH");
 const duration=expected===undefined?sourceDuration:expected/1000;
 const maxChunk=options.chunkSeconds??600;
 if(!Number.isInteger(maxChunk)||maxChunk<1||maxChunk>600||Math.ceil(duration/maxChunk)>120)throw Error("CAPTION_CHUNK_POLICY");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-caption-audio-"));
 try{
  for(let start=0,index=0;start<duration;start+=maxChunk,index++){
   const seconds=Math.min(maxChunk,duration-start);
   const output=join(dir,"chunk.wav");
   // Trim decoded audio against the original media clock, padding short audio tracks.
   await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-protocol_whitelist","file,pipe","-f","mov","-ss",String(start),"-i",file,"-map","0:a:0","-vn","-af","apad","-t",String(seconds),"-ac","1","-ar","16000","-c:a","pcm_s16le","-f","wav","-y",output],{timeout:90000,maxBuffer:500000});
   const bytes=await readFile(output);
   if(bytes.length<44||bytes.length>25000000)throw Error("CAPTION_AUDIO_CHUNK_SIZE");
   const chunk=await probe(output,ffprobe,"wav");
   if(Math.abs(Number(chunk.format?.duration)-seconds)>.05||chunk.streams[0]?.codec_name!=="pcm_s16le"||Number(chunk.streams[0]?.sample_rate)!==16000||chunk.streams[0]?.channels!==1)throw Error("CAPTION_AUDIO_CHUNK_REVIEW");
   await consume({index,start,duration:seconds,mime:"audio/wav",bytes});
  }
  return {duration,chunkCount:Math.ceil(duration/maxChunk)};
 }finally{await rm(dir,{recursive:true,force:true});}
}

// Review evidence only. A human must assess whether the requested object actually disappeared.
export async function extractObjectReviewPairs(sourceBytes,resultBytes,consume,options={}){
 const {verifyVideoEditSource}=await import("./studio-video-edit-source-proof.mjs");
 const {ffmpeg,ffprobe}=tools(options);
 const source=await verifyVideoEditSource(sourceBytes,{ffmpeg,ffprobe,includeMediaDetails:true});
 const result=await verifyVideoEditSource(resultBytes,{ffmpeg,ffprobe,requireAudio:source.hasAudio});
 if(source.width!==result.width||source.height!==result.height||Math.abs(source.duration_ms-result.duration_ms)>500)throw Error("OBJECT_OUTPUT_GEOMETRY_REVIEW");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-object-review-"));
 try{
  const a=join(dir,"source.mp4"),b=join(dir,"result.mp4");
  await writeFile(a,sourceBytes,{mode:0o600});await writeFile(b,resultBytes,{mode:0o600});
  const duration=Math.min(source.duration_ms,result.duration_ms)/1000;
  async function frame(file,at){
   const {stdout}=await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov","-ss",String(at),"-i",file,"-map","0:V:0","-vf","scale=320:320:force_original_aspect_ratio=decrease","-frames:v","1","-threads","1","-c:v","png","-f","image2pipe","pipe:1"],{encoding:"buffer",timeout:15000,maxBuffer:1000000});
   if(stdout.length<32||stdout.readUInt32BE(0)!==0x89504e47)throw Error("OBJECT_REVIEW_FRAME_UNAVAILABLE");
   return stdout;
  }
  for(let i=0;i<5;i++){
   const at=duration*(i+.5)/5;
   await consume({at,sourcePng:await frame(a,at),resultPng:await frame(b,at)});
  }
  return {sourceSha256:source.sha256,resultSha256:result.sha256,reviewedFramePairs:5,semanticReviewRequired:true};
 }finally{await rm(dir,{recursive:true,force:true});}
}
