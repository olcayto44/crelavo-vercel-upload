import "server-only";
import sharp from "sharp";
import {mkdtemp,writeFile,readFile,rm,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import ffmpeg from "ffmpeg-static";
import {SPACE_VIDEO_BACKGROUND,SPACE_VOICE_MAX_BYTES,isSpaceVideoRatio,isSpaceVideoDuration,spaceVideoDimensions,spaceVideoTimeline,spaceVoiceFits,type SpaceVideoRatio,type SpaceVideoDuration} from "./space-design-video-plan";
const run=promisify(execFile);
export type SpaceCurtainOptions={ratio?:SpaceVideoRatio;duration?:SpaceVideoDuration;narration?:Buffer};
function recognizableAudio(b:Buffer){
 return b.length>=12&&(b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WAVE"||b.toString("ascii",0,4)==="OggS"||b.toString("ascii",0,4)==="fLaC"||b.toString("ascii",4,8)==="ftyp"||b.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))||b.toString("ascii",0,3)==="ID3"||b[0]===0xff&&(b[1]&0xe0)===0xe0);
}
async function normalizeNarration(binary:string,dir:string,narration:Buffer,duration:SpaceVideoDuration){
 if(!Buffer.isBuffer(narration)||narration.length>SPACE_VOICE_MAX_BYTES||!recognizableAudio(narration))throw Error("invalid_narration_file");
 const source=join(dir,"narration.source"),pcm=join(dir,"narration.pcm");
 await writeFile(source,narration);
 // Local file only; never let media content select remote I/O or external attachments.
 await run(binary,["-nostdin","-hide_banner","-loglevel","error","-protocol_whitelist","file,pipe","-i",source,"-map","0:a:0","-vn","-sn","-dn","-t",String(duration+.5),"-ar","48000","-ac","1","-f","s16le",pcm],{timeout:30000,maxBuffer:1048576});
 const length=(await stat(pcm)).size/96000;
 if(!spaceVoiceFits(length,duration))throw Error("narration_duration_mismatch");
 return pcm;
}
export async function renderSpaceCurtain(original:Buffer,design:Buffer,direction:"left"|"right"="left",options:SpaceCurtainOptions={}){
 const binary=process.env.FFMPEG_PATH||ffmpeg,duration=options.duration??5;
 if(!binary||!["left","right"].includes(direction)||!isSpaceVideoDuration(duration)||(options.ratio!==undefined&&!isSpaceVideoRatio(options.ratio)))throw new Error("Transition unavailable");
 for(const b of [original,design])if(!Buffer.isBuffer(b)||!b.length||b.length>25000000)throw new Error("Invalid source");
 const a=await sharp(original,{limitInputPixels:24000000}).autoOrient().png().toBuffer({resolveWithObject:true});
 const b=await sharp(design,{limitInputPixels:24000000}).autoOrient().png().toBuffer({resolveWithObject:true});
 const ratio=a.info.width/a.info.height;
 if(Math.abs(ratio/(b.info.width/b.info.height)-1)>.01)throw new Error("Mismatched image geometry");
 const scale=Math.min(1920/a.info.width,1920/a.info.height);
 const natural={width:Math.max(2,Math.round(a.info.width*scale/2)*2),height:Math.max(2,Math.round(a.info.height*scale/2)*2)};
 const {width:w,height:h}=options.ratio?spaceVideoDimensions(options.ratio):natural;
 const {transition,offset}=spaceVideoTimeline(duration);
 const dir=await mkdtemp(join(tmpdir(),"space-curtain-"));
 try{
 const paths=[join(dir,"original.png"),join(dir,"design.png")],out=join(dir,"transition.mp4");
 await Promise.all([a.data,b.data].map(async(bytes,i)=>writeFile(paths[i],await sharp(bytes).resize(w,h,{fit:"contain",background:SPACE_VIDEO_BACKGROUND}).flatten({background:SPACE_VIDEO_BACKGROUND}).png().toBuffer())));
 const voice=options.narration===undefined?null:await normalizeNarration(binary,dir,options.narration,duration);
 const filter="[0:v]fps=30,setsar=1,format=yuv444p,settb=1/30[a];[1:v]fps=30,setsar=1,format=yuv444p,settb=1/30[b];[a][b]xfade=transition="+(direction==="left"?"wipeleft":"wiperight")+":duration="+transition+":offset="+offset+",format=yuv420p[v]";
 await run(binary,["-nostdin","-hide_banner","-loglevel","error","-filter_complex_threads","1","-loop","1","-framerate","30","-t",String(offset+transition),"-i",paths[0],"-loop","1","-framerate","30","-t",String(duration-offset),"-i",paths[1],...(voice?["-f","s16le","-ar","48000","-ac","1","-i",voice]:[]),"-filter_complex",filter,"-map","[v]",...(voice?["-map","2:a:0","-af","apad","-c:a","aac","-b:a","128k"]:["-an"]),"-t",String(duration),"-c:v","libx264","-preset","fast","-crf","20","-threads","2","-movflags","+faststart",out],{timeout:duration>15?240000:90000,maxBuffer:1048576});
 return {bytes:await readFile(out),mime:"video/mp4",width:w,height:h,duration,hasNarration:!!voice};
 }finally{await rm(dir,{recursive:true,force:true});}
}
// Internal worker renderer only. Voice files require an authorized private asset binding before commercial use.
