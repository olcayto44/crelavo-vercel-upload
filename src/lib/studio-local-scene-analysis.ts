// Bounded local scene analysis; not semantic AI or speech recognition.
export type SceneSample={at:number;change:number};
export type SceneSuggestion={start:number;end:number;score:number};
export function frameChange(a:Uint8ClampedArray,b:Uint8ClampedArray){
 if(a.length!==b.length||!a.length||a.length%4)throw Error("Invalid sample");
 let sum=0;for(let i=0;i<a.length;i+=4)sum+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
 return sum/(a.length/4*765);
}
export function rankSceneWindows(samples:SceneSample[],start:number,end:number,seconds:number):SceneSuggestion[]{
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||!Number.isFinite(seconds)||seconds<=0)return [];
 const span=Math.min(seconds,end-start);
 const candidates=samples.filter(s=>Number.isFinite(s.at)&&s.at>=start&&s.at<=end&&Number.isFinite(s.change)&&s.change>0).map(s=>{
  const a=Math.max(start,Math.min(end-span,s.at-span/2));
  const score=samples.filter(v=>v.at>=a&&v.at<=a+span&&Number.isFinite(v.change)).reduce((n,v)=>n+Math.max(0,Math.min(1,v.change)),0)/Math.max(1,samples.filter(v=>v.at>=a&&v.at<=a+span).length);
  return {start:a,end:a+span,score};
 }).sort((a,b)=>b.score-a.score||a.start-b.start);
 const chosen:SceneSuggestion[]=[];
 for(const c of candidates){if(c.score<=0||chosen.some(v=>Math.max(0,Math.min(v.end,c.end)-Math.max(v.start,c.start))>span*.25))continue;chosen.push(c);if(chosen.length===3)break;}
 return chosen;
}
export async function analyzeLocalScenes(url:string,start:number,end:number,seconds:number,signal:AbortSignal){
 if(!url.startsWith("blob:")||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end-start>7200)throw Error("Invalid local clip");
 const video=document.createElement("video");video.muted=true;video.preload="auto";video.playsInline=true;
 const canvas=document.createElement("canvas");canvas.width=48;canvas.height=27;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Canvas unavailable");
 const event=(name:string,action:()=>void)=>new Promise<void>((resolve,reject)=>{
  if(signal.aborted){reject(Error("Analysis cancelled"));return;}
  const done=()=>{cleanup();resolve()},fail=()=>{cleanup();reject(Error("Video analysis unavailable or cancelled"))};
  const timer=setTimeout(fail,5000);function cleanup(){clearTimeout(timer);video.removeEventListener(name,done);video.removeEventListener("error",fail);signal.removeEventListener("abort",fail);}
  video.addEventListener(name,done,{once:true});video.addEventListener("error",fail,{once:true});signal.addEventListener("abort",fail,{once:true});try{action()}catch{fail()}
 });
 try{
  await event("loadeddata",()=>{video.src=url;video.load()});
  if(!Number.isFinite(video.duration)||end>video.duration+.1)throw Error("Clip duration unavailable");
  const count=Math.min(48,Math.max(2,Math.ceil((end-start)/2)));
  const samples:SceneSample[]=[];let prior:Uint8ClampedArray|undefined;
  for(let i=0;i<count;i++){
   if(signal.aborted)throw Error("Analysis cancelled");
   const at=Math.min(end-.02,start+(end-start)*i/count);
   if(Math.abs(video.currentTime-at)>.005||video.seeking)await event("seeked",()=>{video.currentTime=at});
   ctx.drawImage(video,0,0,48,27);const pixels=ctx.getImageData(0,0,48,27).data;
   if(prior)samples.push({at,change:frameChange(prior,pixels)});prior=pixels;
  }
  return rankSceneWindows(samples,start,end,seconds);
 }finally{video.pause();video.removeAttribute("src");video.load();}
}
