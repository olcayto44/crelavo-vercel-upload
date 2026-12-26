import {spaceVideoDurations,spaceVideoRatios,type SpaceDelivery} from "./space-design-product.ts";
export type SpaceVideoRatio=SpaceDelivery["ratio"];
export type SpaceVideoDuration=SpaceDelivery["duration"];
export const SPACE_VOICE_MAX_BYTES=15*1024*1024;
export const SPACE_VIDEO_BACKGROUND="#101827";
export const spaceVideoDimensions=(ratio:SpaceVideoRatio)=>ratio==="16:9"?{width:1920,height:1080}:ratio==="9:16"?{width:1080,height:1920}:{width:1080,height:1080};
export function isSpaceVideoRatio(v:unknown):v is SpaceVideoRatio{return spaceVideoRatios.some(x=>x===v)}
export function isSpaceVideoDuration(v:unknown):v is SpaceVideoDuration{return spaceVideoDurations.some(x=>x===v)}
export function spaceVideoTimeline(duration:SpaceVideoDuration){
 if(!isSpaceVideoDuration(duration))throw Error("invalid_video_duration");
 const transition=Math.min(3,duration*.6),offset=(duration-transition)/2;
 return {duration,transition,offset};
}
export function spaceVideoProgress(seconds:number,duration:SpaceVideoDuration){
 const {transition,offset}=spaceVideoTimeline(duration);
 return Math.min(1,Math.max(0,(seconds-offset)/transition));
}
export function spaceVideoContain(width:number,height:number,canvasWidth:number,canvasHeight:number){
 if(![width,height,canvasWidth,canvasHeight].every(x=>Number.isFinite(x)&&x>0))throw Error("invalid_video_geometry");
 const scale=Math.min(canvasWidth/width,canvasHeight/height),w=width*scale,h=height*scale;
 return {x:(canvasWidth-w)/2,y:(canvasHeight-h)/2,width:w,height:h};
}
export function spaceVoiceFits(seconds:number,duration:SpaceVideoDuration){
 return Number.isFinite(seconds)&&seconds>=.1&&seconds<=duration+.08&&isSpaceVideoDuration(duration);
}
export function isSpaceVoiceFile(file:{name:string;type:string;size:number}){
 if(!Number.isSafeInteger(file.size)||file.size<1||file.size>SPACE_VOICE_MAX_BYTES)return false;
 const mime=file.type.toLowerCase().split(";")[0];
 return /^audio\/(mpeg|mp3|mp4|x-m4a|wav|x-wav|ogg|webm|aac|flac|x-flac)$/.test(mime)||(!mime||mime==="application/octet-stream")&&/\.(mp3|m4a|wav|ogg|webm|aac|flac)$/i.test(file.name);
}

// 30 fps integer scene boundaries keep the preview and server export in lockstep.
export const SPACE_VIDEO_FPS=30;
export const SPACE_VIDEO_MIN_SCENE_FRAMES=60;
export function spaceVideoScenes(duration:SpaceVideoDuration,count:number){
 if(!isSpaceVideoDuration(duration)||!Number.isInteger(count)||count<1||count>6||duration*SPACE_VIDEO_FPS<count*SPACE_VIDEO_MIN_SCENE_FRAMES)throw Error("invalid_scene_duration");
 const total=duration*SPACE_VIDEO_FPS;
 return Array.from({length:count},(_,i)=>{
  const startFrame=Math.floor(total*i/count),endFrame=Math.floor(total*(i+1)/count),frames=endFrame-startFrame;
  const seconds=frames/SPACE_VIDEO_FPS,transition=Math.min(3,seconds*.6),offset=(seconds-transition)/2;
  return {index:i,startFrame,endFrame,frames,start:startFrame/SPACE_VIDEO_FPS,end:endFrame/SPACE_VIDEO_FPS,duration:seconds,transition,offset};
 });
}
export function spaceVideoSceneAt(seconds:number,duration:SpaceVideoDuration,count:number){
 const scenes=spaceVideoScenes(duration,count),frame=Math.min(duration*SPACE_VIDEO_FPS-1,Math.max(0,Math.floor(seconds*SPACE_VIDEO_FPS+1e-6)));
 const scene=scenes.find(s=>frame<s.endFrame)!;
 const progress=Math.min(1,Math.max(0,(seconds-scene.start-scene.offset)/scene.transition));
 return {...scene,progress};
}
export function spaceVideoMinimumDuration(count:number){
 return Number.isInteger(count)&&count>=1&&count<=6?spaceVideoDurations.find(d=>d*SPACE_VIDEO_FPS>=count*SPACE_VIDEO_MIN_SCENE_FRAMES):undefined;
}
