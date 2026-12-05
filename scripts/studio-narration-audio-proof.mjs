// Offline, bounded MP3 decode verification. Does not prove voice identity, speech accuracy or billing.
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const exec=promisify(execFile),sha=b=>createHash("sha256").update(b).digest("hex");
export async function verifyNarrationAudio(bytes,expectedHash,{ffmpeg="ffmpeg",ffprobe="ffprobe"}={}){
 if(!Buffer.isBuffer(bytes)||bytes.length<128||bytes.length>15000000||!/^[a-f0-9]{64}$/.test(expectedHash||"")||sha(bytes)!==expectedHash||!(bytes.toString("ascii",0,3)==="ID3"||(bytes[0]===255&&(bytes[1]&224)===224)))throw Error("NARRATION_BYTES_UNVERIFIED");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-narration-proof-"));
 try{
  const file=join(dir,"candidate.mp3");await writeFile(file,bytes,{mode:0o600});
  const {stdout}=await exec(ffprobe,["-v","error","-protocol_whitelist","file,pipe","-f","mp3","-show_streams","-show_format","-of","json",file],{timeout:15000,maxBuffer:250000});
  const info=JSON.parse(stdout),streams=info.streams||[],a=streams.find(s=>s.codec_type==="audio");
  const seconds=Number(a?.duration??info.format?.duration),rate=Number(a?.sample_rate),channels=Number(a?.channels);
  if(streams.length!==1||a?.codec_name!=="mp3"||!Number.isFinite(seconds)||seconds<.25||seconds>300||rate!==44100||![1,2].includes(channels))throw Error("NARRATION_AUDIO_POLICY");
  const {stdout:progress,stderr}=await exec(ffmpeg,["-hide_banner","-nostdin","-v","info","-xerror","-err_detect","explode","-threads","1","-protocol_whitelist","file,pipe","-f","mp3","-i",file,"-map","0:a:0","-af","volumedetect","-progress","pipe:1","-nostats","-f","null","-"],{timeout:60000,maxBuffer:1000000});
  const decoded=Number(Array.from(progress.matchAll(/^out_time_us=(\d+)$/gm)).at(-1)?.[1])/1000000;
  const peak=Number(stderr.match(/max_volume:\s*(-?[\d.]+) dB/)?.[1]);
  if(!/^progress=end$/m.test(progress)||!Number.isFinite(decoded)||decoded<.25||Math.abs(seconds-decoded)>.15||!Number.isFinite(peak)||peak<=-60)throw Error("NARRATION_DECODE_REVIEW");
  return {purpose:"narration_audio",proofVersion:1,sha256:expectedHash,bytes:bytes.length,durationMs:Math.round(decoded*1000),sampleRate:rate,channels,technicalDecodePassed:true,semanticReviewRequired:true,settlementReady:false};
 }finally{await rm(dir,{recursive:true,force:true});}
}
