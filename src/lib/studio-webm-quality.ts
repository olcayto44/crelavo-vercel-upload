// Browser output check: independent media metadata, frame availability and size.
// Not a semantic or full-frame/audio quality assessment.
type Expected={width:number;height:number;expectedSeconds:number;recordedSeconds:number};
export function checkWebmMetadata(raw:{width:number;height:number;seconds:number},expected:Expected){
 if(!Number.isFinite(raw.seconds)||raw.seconds<=0||raw.width!==expected.width||raw.height!==expected.height)throw Error("Rendered video metadata or dimensions could not be verified.");
 if(!Number.isFinite(expected.expectedSeconds)||expected.expectedSeconds<=0||!Number.isFinite(expected.recordedSeconds)||expected.recordedSeconds<=0)throw Error("Invalid expected duration.");
 // Decoder/encoder startup and seek latency can add frames; tolerate 2 seconds or 15%.
 if(raw.seconds+Math.max(2,expected.expectedSeconds*.15)<expected.expectedSeconds||Math.abs(raw.seconds-expected.recordedSeconds)>Math.max(2,expected.recordedSeconds*.15))throw Error("Rendered video duration differs from the recorded timeline.");
 return raw;
}
export async function verifyWebmMetadata(url:string,expected:Expected,cancelled:()=>boolean){
 const video=document.createElement("video");video.preload="auto";video.muted=true;video.playsInline=true;
 try{
  await new Promise<void>((resolve,reject)=>{const done=()=>{clearTimeout(timer);video.removeEventListener("loadeddata",ok);video.removeEventListener("error",fail)};const ok=()=>{done();resolve()};const fail=()=>{done();reject(Error("Rendered video could not be decoded."))};const timer=window.setTimeout(fail,15000);video.addEventListener("loadeddata",ok);video.addEventListener("error",fail);video.src=url;video.load()});
  if(cancelled())throw Error("Export cancelled.");
  return checkWebmMetadata({width:video.videoWidth,height:video.videoHeight,seconds:video.duration},expected);
 }finally{video.pause();video.removeAttribute("src");video.load()}
}
