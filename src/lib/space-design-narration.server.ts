import "server-only";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import ffmpeg from "ffmpeg-static";
import {spaceLanguages,type SpaceLanguage} from "./space-design-i18n";
import {SPACE_VOICE_MAX_BYTES,isSpaceVideoDuration,type SpaceVideoDuration} from "./space-design-video-plan";
import {buildSpaceSpeechPlan,buildSpaceCaptionCues,encodeSpaceCaptions,spaceCaptionLanguage,type SpaceSpeechPlan,type SpaceCaptionCue} from "./space-design-narration";
const run=promisify(execFile),rate=48000;
function wav(pcm:Buffer){
 const header=Buffer.alloc(44);header.write("RIFF");header.writeUInt32LE(pcm.length+36,4);header.write("WAVEfmt ",8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write("data",36);header.writeUInt32LE(pcm.length,40);return Buffer.concat([header,pcm]);
}
function supportedAudio(b:Buffer){
 return b.length>=12&&(b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WAVE"||b.toString("ascii",0,3)==="ID3"||b[0]===0xff&&(b[1]&0xe0)===0xe0||b.toString("ascii",0,4)==="fLaC"||b.toString("ascii",0,4)==="OggS");
}
// Internal only: inputs must already be authorized private audio/provider responses.
// Do not submit paid jobs here. No provider, HTTP, storage or billing calls.
export async function assembleSpaceNarration(plan:SpaceSpeechPlan,speech:readonly (Buffer|null)[]){
 const binary=process.env.FFMPEG_PATH||ffmpeg;
 if(!binary||!isSpaceVideoDuration(plan.duration)||!Array.isArray(speech)||speech.length!==plan.segments.length)throw Error("invalid_narration_plan");
 const safe=buildSpaceSpeechPlan(plan.language,plan.duration,plan.segments);
 if(!safe.valid)throw Error("invalid_narration_plan");
 const timeline=Buffer.alloc(safe.duration*rate*2),durations:number[]=[];
 const dir=await mkdtemp(join(tmpdir(),"space-narration-"));
 try{
  for(const [i,segment] of safe.segments.entries()){
   const audio=speech[i];
   if(!segment.text){if(audio!==null)throw Error("unexpected_scene_speech");durations.push(0);continue}
   if(!Buffer.isBuffer(audio)||audio.length>SPACE_VOICE_MAX_BYTES||!supportedAudio(audio))throw Error("invalid_scene_speech");
   const source=join(dir,"scene-"+i+".audio"),out=join(dir,"scene-"+i+".pcm");
   await writeFile(source,audio);
   await run(binary,["-nostdin","-hide_banner","-loglevel","error","-protocol_whitelist","file,pipe","-i",source,"-map","0:a:0","-vn","-sn","-dn","-t",String(segment.duration+.25),"-ar",String(rate),"-ac","1","-f","s16le",out],{timeout:30000,maxBuffer:1048576});
   const pcm=await readFile(out),frames=pcm.length/2,maxFrames=Math.round(segment.end*rate)-Math.round(segment.start*rate);
   if(pcm.length%2||frames<rate*.05||frames>maxFrames)throw Error("scene_speech_duration_mismatch");
   pcm.copy(timeline,Math.round(segment.start*rate)*2);durations.push(frames/rate);
  }
  const cues=buildSpaceCaptionCues(safe.segments,safe.language,durations);
  return {wav:wav(timeline),cues,srt:encodeSpaceCaptions(cues,safe.duration,"srt"),vtt:encodeSpaceCaptions(cues,safe.duration,"vtt"),durations,language:safe.language,duration:safe.duration};
 }finally{await rm(dir,{recursive:true,force:true})}
}
// Mux a selectable subtitle track (not permanently burned into pixels).
export async function muxSpaceCaptions(mp4:Buffer,cues:readonly SpaceCaptionCue[],language:SpaceLanguage,duration:SpaceVideoDuration){
 const binary=process.env.FFMPEG_PATH||ffmpeg;
 if(!binary||!isSpaceVideoDuration(duration)||!spaceLanguages.includes(language)||!Buffer.isBuffer(mp4)||mp4.length<12||mp4.length>150*1024*1024||mp4.toString("ascii",4,8)!=="ftyp")throw Error("invalid_caption_video");
 const srt=encodeSpaceCaptions(cues,duration,"srt"),vtt=encodeSpaceCaptions(cues,duration,"vtt");
 const dir=await mkdtemp(join(tmpdir(),"space-captions-"));
 try{
  const source=join(dir,"video.mp4"),subtitle=join(dir,"subtitle.srt"),out=join(dir,"captioned.mp4");
  await Promise.all([writeFile(source,mp4),writeFile(subtitle,srt)]);
  await run(binary,["-nostdin","-hide_banner","-loglevel","error","-protocol_whitelist","file,pipe","-i",source,"-f","srt","-i",subtitle,"-map","0:v:0","-map","0:a:0?","-map","1:s:0","-c:v","copy","-c:a","copy","-c:s","mov_text","-metadata:s:s:0","language="+spaceCaptionLanguage[language],"-t",String(duration),"-movflags","+faststart",out],{timeout:30000,maxBuffer:1048576});
  return {bytes:await readFile(out),srt,vtt,language};
 }finally{await rm(dir,{recursive:true,force:true})}
}
