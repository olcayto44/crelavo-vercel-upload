import type {SpaceVideoDuration} from "./space-design-video-plan.ts";
export const spacePresenterPositions=["bottom-right","bottom-left","top-right","top-left"] as const;
export const spacePresenterSizes=["small","medium"] as const;
export type SpacePresenterPosition=typeof spacePresenterPositions[number];
export type SpacePresenterSize=typeof spacePresenterSizes[number];
export type SpacePresenterLayout={position:SpacePresenterPosition;size:SpacePresenterSize;useVideoAudio:boolean};
export const defaultSpacePresenterLayout:SpacePresenterLayout={position:"bottom-right",size:"small",useVideoAudio:false};
export const SPACE_PRESENTER_IMAGE_BYTES=12*1024*1024,SPACE_PRESENTER_VIDEO_BYTES=100*1024*1024;
export const SPACE_PRESENTER_IMAGE_PIXELS=18_000_000,SPACE_PRESENTER_VIDEO_PIXELS=4096*2160,SPACE_PRESENTER_MAX_SECONDS=120;
export function isSpacePresenterLayout(v:unknown):v is SpacePresenterLayout{
 if(!v||typeof v!=="object")return false;
 const x=v as SpacePresenterLayout;return spacePresenterPositions.some(p=>p===x.position)&&spacePresenterSizes.some(s=>s===x.size)&&typeof x.useVideoAudio==="boolean";
}
export function spacePresenterFileKind(file:{type:string;size:number}):"image"|"video"|null{
 if(!Number.isSafeInteger(file.size)||file.size<1)return null;
 const type=file.type.toLowerCase();
 if(/^image\/(jpeg|png|webp)$/.test(type)&&file.size<=SPACE_PRESENTER_IMAGE_BYTES)return "image";
 if(/^video\/(mp4|webm|quicktime)$/.test(type)&&file.size<=SPACE_PRESENTER_VIDEO_BYTES)return "video";
 return null;
}
export function spacePresenterMediaValid(kind:"image"|"video",width:number,height:number,duration:number|null){
 return Number.isInteger(width)&&Number.isInteger(height)&&width>=2&&height>=2&&width*height<=(kind==="image"?SPACE_PRESENTER_IMAGE_PIXELS:SPACE_PRESENTER_VIDEO_PIXELS)&&Math.max(width,height)<=(kind==="image"?8192:4096)&&width/height>=.25&&width/height<=4&&(kind==="image"?duration===null:typeof duration==="number"&&Number.isFinite(duration)&&duration>=.1&&duration<=SPACE_PRESENTER_MAX_SECONDS);
}
export function spacePresenterRect(sourceWidth:number,sourceHeight:number,canvasWidth:number,canvasHeight:number,layout:SpacePresenterLayout){
 if(!isSpacePresenterLayout(layout)||![sourceWidth,sourceHeight,canvasWidth,canvasHeight].every(n=>Number.isFinite(n)&&n>=2))throw Error("invalid_presenter_layout");
 const margin=Math.max(2,Math.round(Math.min(canvasWidth,canvasHeight)*.03/2)*2),large=layout.size==="medium";
 const capWidth=canvasWidth*(large?.38:.27),capHeight=canvasHeight*(large?.46:.34);
 const scale=Math.min(capWidth/sourceWidth,capHeight/sourceHeight);
 const width=Math.max(2,Math.floor(sourceWidth*scale/2)*2),height=Math.max(2,Math.floor(sourceHeight*scale/2)*2);
 return {x:layout.position.endsWith("right")?canvasWidth-margin-width:margin,y:layout.position.startsWith("bottom")?canvasHeight-margin-height:margin,width,height};
}
export function spacePresenterEnd(kind:"image"|"video",mediaDuration:number|null,videoDuration:SpaceVideoDuration){
 return kind==="image"?videoDuration:Math.min(videoDuration,mediaDuration??0);
}
