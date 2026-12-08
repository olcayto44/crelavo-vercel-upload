import {scribeWordsToCaptions} from "./studio-video-edit-special-provider";
// Provider payload preparation only; no network, reservation, or execution.
export const VIDEO_EDIT_MODELS={
 enhance:"fal-ai/bytedance-upscaler/upscale/video",
 upscale:"fal-ai/bytedance-upscaler/upscale/video",
 subtitles:"fal-ai/elevenlabs/speech-to-text/scribe-v2",
 background:"bria/video/background-removal",
 object:"fal-ai/void-video-inpainting"
} as const;
export type VideoEditResolution="1080p"|"2k"|"4k";
type Resolution=VideoEditResolution;
export const VIDEO_EDIT_TARGET_SHORT_EDGE:Record<Resolution,number>={"1080p":1080,"2k":1440,"4k":2160};
// Conservative admission for the tested upscale provider; equal/lower resolution is not enhancement.
export function upscaleGeometryEligible(width:number|null|undefined,height:number|null|undefined,target:Resolution){
 return typeof width==="number"&&typeof height==="number"&&Number.isSafeInteger(width)&&Number.isSafeInteger(height)&&width>0&&height>0&&Math.max(width,height)<=3840&&width*height<=8294400&&Object.hasOwn(VIDEO_EDIT_TARGET_SHORT_EDGE,target)&&Math.min(width,height)<VIDEO_EDIT_TARGET_SHORT_EDGE[target];
}
type Operation=keyof typeof VIDEO_EDIT_MODELS;
type Source={owner:string;projectId:string;duration:number;width:number;height:number;bytes:number};
type EditRequest={operation:Operation;target?:Resolution;objectPrompt?:string;backgroundPrompt?:string};
export function planVideoEdit(source:Source,request:EditRequest){
 if(!source.owner||!source.projectId||!Number.isFinite(source.duration)||source.duration<=0||!Number.isSafeInteger(source.width)||source.width<1||!Number.isSafeInteger(source.height)||source.height<1||!Number.isSafeInteger(source.bytes)||source.bytes<1)throw Error("Verified source metadata required");
 if(!Object.hasOwn(VIDEO_EDIT_MODELS,request.operation))throw Error("Unsupported video operation");
 // Internal initial clip limit, not a claim about every provider's maximum.
 if(request.operation!=="subtitles"&&(source.duration>30||source.bytes>90_000_000||Math.max(source.width,source.height)>3840))throw Error("Initial video-edit limit exceeded");
 let settings:Record<string,unknown>={};
 if(request.operation==="enhance"||request.operation==="upscale"){
  const target=request.target||"1080p";if(!["1080p","2k","4k"].includes(target))throw Error("Unsupported target");
  settings={target_resolution:target,target_fps:30,enhancement_preset:"general",enhancement_tier:"standard",fidelity:"high"};
 }else if(request.operation==="background"){
  settings={output_container_and_codec:"webm_vp9",background_color:"Transparent",preserve_audio:true};
 }else if(request.operation==="object"){
  const mask=request.objectPrompt?.trim()||"",background=request.backgroundPrompt?.trim()||"";
  if(!mask||!background||mask.length>500||background.length>500)throw Error("Specify removal target and replacement background");
  settings={mask_prompt:mask,prompt:background};
 }else{
  if(source.duration>7200)throw Error("Audio source exceeds initial duration limit");
  settings={model:VIDEO_EDIT_MODELS.subtitles,tag_audio_events:false,diarize:false,requiresExtractedAudio:true,maxAudioBytes:25_000_000,timing:"word"};
 }
 return {operation:request.operation,model:VIDEO_EDIT_MODELS[request.operation],settings,executionReady:false,estimatedCostMicroUSD:null,requires:["verified_media_ownership","verified_provider_tariff","explicit_credit_reservation_and_approval","private_reference_delivery","verified_output_and_settlement"]};
}
export type TimedCaption={start:number;end:number;text:string};
export function normalizeCaptionSegments(value:unknown,duration:number):TimedCaption[]{
 if(value&&typeof value==="object"&&Array.isArray((value as {words?:unknown}).words))return scribeWordsToCaptions(value,duration);
 if(!Number.isFinite(duration)||duration<=0||!value||typeof value!=="object"||!Array.isArray((value as {segments?:unknown}).segments))throw Error("Invalid timed transcript");
 const rows=(value as {segments:unknown[]}).segments;
 if(rows.length>500)throw Error("Transcript requires chunked subtitle review");
 const cues:TimedCaption[]=[];
 for(const item of rows){
  if(!item||typeof item!=="object")throw Error("Invalid transcript segment");
  const s=item as Record<string,unknown>;
  if(typeof s.start!=="number"||typeof s.end!=="number"||!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start<0||s.end<=s.start||s.end>duration+.25||typeof s.text!=="string"||!s.text.trim())throw Error("Invalid transcript segment");
  cues.push({start:s.start,end:Math.min(s.end,duration),text:s.text.trim()});
 }
 return cues.filter(c=>c.end>c.start).sort((a,b)=>a.start-b.start);
}
