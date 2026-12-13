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
  const meta=checkWebmMetadata({width:video.videoWidth,height:video.videoHeight,seconds:video.duration},expected);let review:ReturnType<typeof sampledFrameWarnings>|null=null;try{review=await reviewSampledFrames(video,cancelled)}catch{if(cancelled())throw Error('Export cancelled.')}return {...meta,review};
 }finally{video.pause();video.removeAttribute("src");video.load()}
}

export function sampledFrameWarnings(samples:Uint8Array[]){
 if(samples.length<3||samples.some(s=>s.length!==64*36*4))throw Error("Frame review incomplete.");
 const luma=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b;
 const dark=samples.map(s=>{let n=0;for(let i=0;i<s.length;i+=4)if(luma(s[i],s[i+1],s[i+2])<12)n++;return n/(s.length/4)>.98;});
 const staticPairs=samples.slice(1).map((s,j)=>{const a=samples[j];let delta=0;for(let i=0;i<s.length;i+=4)delta+=Math.abs(luma(s[i],s[i+1],s[i+2])-luma(a[i],a[i+1],a[i+2]));return delta/(s.length/4)<.75});
 return {samples:samples.length,nearBlackFrames:dark.filter(Boolean).length,mostlyStatic:staticPairs.every(Boolean)};
}
async function seekSample(video:HTMLVideoElement,at:number){
 if(Math.abs(video.currentTime-at)<.001&&video.readyState>=2)return;
 await new Promise<void>((resolve,reject)=>{const clear=()=>{window.clearTimeout(timer);video.removeEventListener("seeked",ok);video.removeEventListener("error",fail)};const ok=()=>{clear();resolve()};const fail=()=>{clear();reject(Error("Frame sampling unavailable."))};const timer=window.setTimeout(fail,4000);video.addEventListener("seeked",ok);video.addEventListener("error",fail);try{video.currentTime=at}catch{fail()}});
}
export async function reviewSampledFrames(video:HTMLVideoElement,cancelled:()=>boolean){
 const canvas=document.createElement("canvas");canvas.width=64;canvas.height=36;const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Frame sampling unavailable.");
 const samples:Uint8Array[]=[];for(const ratio of [.1,.3,.5,.7,.9]){if(cancelled())throw Error("Export cancelled.");await seekSample(video,video.duration*ratio);if(cancelled())throw Error("Export cancelled.");ctx.drawImage(video,0,0,64,36);samples.push(new Uint8Array(ctx.getImageData(0,0,64,36).data));}return sampledFrameWarnings(samples);
}
