import "server-only";
import sharp from "sharp";
import ffmpeg from "ffmpeg-static";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {isSpacePresenterLayout,spacePresenterMediaValid,spacePresenterRect,spacePresenterEnd,SPACE_PRESENTER_IMAGE_BYTES,SPACE_PRESENTER_VIDEO_BYTES,SPACE_PRESENTER_IMAGE_PIXELS,type SpacePresenterLayout} from "./space-design-presenter";
import {isSpaceVideoDuration,isSpaceVideoRatio,spaceVideoDimensions,type SpaceVideoDuration,type SpaceVideoRatio} from "./space-design-video-plan";
const run=promisify(execFile);
type Stream={codec_type:string;codec_name?:string;width?:number;height?:number;duration?:string;sample_aspect_ratio?:string;tags?:{rotate?:string};side_data_list?:{rotation?:number}[];disposition?:{attached_pic?:number}};
type Probe={streams?:Stream[];format?:{duration?:string}};
export type SpacePresenterMedia={kind:"image"|"video";bytes:Buffer;layout:SpacePresenterLayout};
function container(bytes:Buffer){if(bytes.length<12)return null;return bytes.toString("ascii",4,8)==="ftyp"?"mp4":bytes.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]))?"webm":null}
async function probe(path:string):Promise<Probe>{
 const {stdout}=await run(process.env.FFPROBE_PATH||"ffprobe",["-v","error","-protocol_whitelist","file,pipe","-show_streams","-show_format","-of","json",path],{timeout:20000,maxBuffer:1048576});return JSON.parse(stdout)
}
function oneVideo(info:Probe){const streams=(info.streams||[]).filter(s=>s.codec_type==="video"&&!s.disposition?.attached_pic);if(streams.length!==1)throw Error("invalid_presenter_video");return streams[0]}
function audioCount(info:Probe){return (info.streams||[]).filter(s=>s.codec_type==="audio").length}
// Private worker utility. Caller must have established consent, asset ownership, and any charge before invoking.
// No public media upload endpoint or avatar/lip-sync service is activated by this module.
export async function renderSpacePresenter(base:Buffer,presenter:SpacePresenterMedia,options:{ratio:SpaceVideoRatio;duration:SpaceVideoDuration}){
 const binary=process.env.FFMPEG_PATH||ffmpeg;
 if(!binary||!isSpaceVideoRatio(options.ratio)||!isSpaceVideoDuration(options.duration)||!isSpacePresenterLayout(presenter.layout))throw Error("invalid_presenter_layout");
 if(!Buffer.isBuffer(base)||base.length<1024||base.length>100000000||container(base)!=="mp4")throw Error("invalid_presenter_base");
 if(!["image","video"].includes(presenter.kind)||!Buffer.isBuffer(presenter.bytes)||!presenter.bytes.length||presenter.bytes.length>(presenter.kind==="image"?SPACE_PRESENTER_IMAGE_BYTES:SPACE_PRESENTER_VIDEO_BYTES))throw Error("invalid_presenter_media");
 if(presenter.kind==="image"&&presenter.layout.useVideoAudio)throw Error("invalid_presenter_audio");
 const {width:w,height:h}=spaceVideoDimensions(options.ratio),dir=await mkdtemp(join(tmpdir(),"space-presenter-"));
 try{
  const basePath=join(dir,"base.mp4"),out=join(dir,"with-presenter.mp4");await writeFile(basePath,base);
  const baseInfo=await probe(basePath),baseVideo=oneVideo(baseInfo),baseAudio=audioCount(baseInfo);
  if(baseVideo.width!==w||baseVideo.height!==h||Math.abs(Number(baseInfo.format?.duration)-options.duration)>.25||!Number.isFinite(Number(baseInfo.format?.duration))||baseAudio>1)throw Error("invalid_presenter_base_geometry");
  let width:number,height:number,mediaDuration:number|null=null;
  const path=join(dir,presenter.kind==="image"?"presenter.png":"presenter."+container(presenter.bytes));
  if(presenter.kind==="image"){
   const image=sharp(presenter.bytes,{limitInputPixels:SPACE_PRESENTER_IMAGE_PIXELS}),meta=await image.metadata();
   if(!["jpeg","png","webp"].includes(meta.format||"")||(meta.pages||1)!==1)throw Error("invalid_presenter_image");
   const rotated=await image.autoOrient().png().toBuffer({resolveWithObject:true});width=rotated.info.width;height=rotated.info.height;
   if(!spacePresenterMediaValid("image",width,height,null))throw Error("invalid_presenter_image");
   await writeFile(path,rotated.data);
  }else{
   if(!container(presenter.bytes))throw Error("invalid_presenter_video");
   await writeFile(path,presenter.bytes);const info=await probe(path),v=oneVideo(info);
   if(!v.width||!v.height||!(["1:1","N/A",undefined].includes(v.sample_aspect_ratio)))throw Error("invalid_presenter_video");
   const rotation=Number(v.side_data_list?.find(s=>s.rotation!==undefined)?.rotation??v.tags?.rotate??0);
   if(!Number.isFinite(rotation)||rotation%90!==0)throw Error("invalid_presenter_video");
   const sideways=Math.abs(rotation%180)===90;width=sideways?v.height:v.width;height=sideways?v.width:v.height;
   mediaDuration=Number(v.duration||info.format?.duration);
   if(!spacePresenterMediaValid("video",width,height,mediaDuration))throw Error("invalid_presenter_video");
   if(presenter.layout.useVideoAudio){if(baseAudio)throw Error("ambiguous_presenter_audio");if(audioCount(info)<1)throw Error("presenter_audio_missing")}
  }
  const rect=spacePresenterRect(width,height,w,h,presenter.layout),end=spacePresenterEnd(presenter.kind,mediaDuration,options.duration);
  const filter="[0:v]setpts=PTS-STARTPTS,setsar=1[main];[1:v]setpts=PTS-STARTPTS,scale="+rect.width+":"+rect.height+",setsar=1,format=rgba[person];[main][person]overlay=x="+rect.x+":y="+rect.y+":eof_action=pass:repeatlast=0:enable='lt(t,"+end+")',format=yuv420p[v]";
  const audio=presenter.layout.useVideoAudio?["-map","1:a:0","-af","atrim=duration="+end+",asetpts=PTS-STARTPTS,apad,atrim=duration="+options.duration,"-c:a","aac","-b:a","128k"]:baseAudio?["-map","0:a:0","-c:a","copy"]:["-an"];
  await run(binary,["-nostdin","-hide_banner","-loglevel","error","-protocol_whitelist","file,pipe","-i",basePath,...(presenter.kind==="image"?["-loop","1","-framerate","30"]:[]),"-protocol_whitelist","file,pipe","-i",path,"-filter_complex_threads","1","-filter_complex",filter,"-map","[v]",...audio,"-t",String(options.duration),"-c:v","libx264","-preset","fast","-crf","20","-threads","2","-movflags","+faststart",out],{timeout:options.duration>15?240000:90000,maxBuffer:1048576});
  const bytes=await readFile(out);if(bytes.length<1024||bytes.length>100000000)throw Error("invalid_presenter_output");
  return {bytes,width:w,height:h,duration:options.duration,mime:"video/mp4",hasNarration:presenter.layout.useVideoAudio||baseAudio===1,presenterEnd:end,rect};
 }finally{await rm(dir,{recursive:true,force:true})}
}
