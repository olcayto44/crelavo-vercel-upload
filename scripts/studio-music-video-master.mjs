// Offline mastering of an already authorized source. No provider, wallet or remote downloads.
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const exec=promisify(execFile),hash=b=>createHash("sha256").update(b).digest("hex");
export async function masterMusicVideo(video,audio,approved,{ffmpeg="ffmpeg",ffprobe="ffprobe"}={}){
 if(!Buffer.isBuffer(video)||!Buffer.isBuffer(audio)||video.length<32||audio.length<44||video.length+audio.length>50000000||video.toString("ascii",4,8)!=="ftyp"||approved?.videoSha256!==hash(video)||approved?.audioSha256!==hash(audio)||approved?.rights!=="verified"||approved?.mode!=="replace_original_audio")throw Error("MUSIC_SOURCE_UNVERIFIED");
 const wav=audio.toString("ascii",0,4)==="RIFF"&&audio.toString("ascii",8,12)==="WAVE",mp3=audio.toString("ascii",0,3)==="ID3"||(audio[0]===255&&(audio[1]&224)===224);
 if(!wav&&!mp3)throw Error("MUSIC_AUDIO_CONTAINER");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-music-master-"));
 try{
  const v=join(dir,"video.mp4"),a=join(dir,wav?"audio.wav":"audio.mp3"),o=join(dir,"master.mp4");
  await writeFile(v,video,{mode:0o600});await writeFile(a,audio,{mode:0o600});
  async function probe(file,format){const {stdout}=await exec(ffprobe,["-v","error","-protocol_whitelist","file,pipe","-f",format,"-show_streams","-show_format","-of","json",file],{timeout:15000,maxBuffer:500000});return JSON.parse(stdout);}
  const vi=await probe(v,"mov"),ai=await probe(a,wav?"wav":"mp3"),vs=vi.streams.find(s=>s.codec_type==="video"&&!s.disposition?.attached_pic),as=ai.streams.find(s=>s.codec_type==="audio");
  const duration=Number(vs?.duration??vi.format?.duration),soundDuration=Number(as?.duration??ai.format?.duration),width=Number(vs?.width),height=Number(vs?.height);
  if(!vs||!as||!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width%2||height%2||width*height>2073600||Math.max(width,height)>1920||!Number.isFinite(duration)||duration<1||duration>120||!Number.isFinite(soundDuration)||Math.abs(duration-soundDuration)>.15)throw Error("MUSIC_MASTER_TIMING_REVIEW");
  // Explicitly replace audio, never synthesize, loop, speed up, or silently shorten the song.
  await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-threads","1","-max_pixels","2073600","-protocol_whitelist","file,pipe","-f","mov","-i",v,"-protocol_whitelist","file,pipe","-f",wav?"wav":"mp3","-i",a,"-map","0:V:0","-map","1:a:0","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-preset","fast","-c:a","aac","-b:a","192k","-movflags","+faststart","-y",o],{timeout:240000,maxBuffer:500000});
  const oi=await probe(o,"mov"),ov=oi.streams.find(s=>s.codec_type==="video"),oa=oi.streams.filter(s=>s.codec_type==="audio"),actual=Number(ov?.duration??oi.format?.duration);
  const actualAudio=Number(oa[0]?.duration??oi.format?.duration);
  if(!ov||ov.width!==width||ov.height!==height||oa.length!==1||!Number.isFinite(actual)||!Number.isFinite(actualAudio)||Math.abs(actual-duration)>.15||Math.abs(actualAudio-soundDuration)>.15)throw Error("MUSIC_MASTER_OUTPUT_REVIEW");
  const bytes=await readFile(o);if(bytes.length>50000000||bytes.length<32)throw Error("MUSIC_MASTER_SIZE");
  return {bytes,sha256:hash(bytes),mime:"video/mp4",durationMs:Math.round(actual*1000),audioReplaced:true,qualityReviewRequired:true,settlementReady:false};
 }finally{await rm(dir,{recursive:true,force:true});}
}
