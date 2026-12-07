"use client";
import {useEffect,useRef,useState} from "react";
import {frameChangeScore,localSceneSampleTimes,suggestLocalCuts,sceneDecodeTime} from "@/lib/studio-local-scene-cuts";
function waitFor(v:HTMLVideoElement,event:"loadeddata"|"seeked",signal:AbortSignal,action:()=>void){
 return new Promise<void>((resolve,reject)=>{
  const finish=(err?:Error)=>{clearTimeout(timer);v.removeEventListener(event,success);v.removeEventListener("error",fail);signal.removeEventListener("abort",abort);err?reject(err):resolve()};
  const success=()=>finish(),fail=()=>finish(Error("decode")),abort=()=>finish(Error("cancelled"));
  const timer=window.setTimeout(()=>finish(Error("decode_timeout")),5000);
  v.addEventListener(event,success,{once:true});v.addEventListener("error",fail,{once:true});signal.addEventListener("abort",abort,{once:true});
  if(signal.aborted){abort();return;}try{action();}catch{fail();}
 });
}
export default function LocalSceneCuts({file,start,end,disabled,tr,onCut}:{file:File;start:number;end:number;disabled:boolean;tr:boolean;onCut:(time:number)=>void}){
 const [busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[cuts,setCuts]=useState<{time:number;score:number}[]>([]),[message,setMessage]=useState("");
 const job=useRef<AbortController|null>(null);const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;job.current?.abort()}},[]);
 useEffect(()=>{if(disabled)job.current?.abort()},[disabled]);
 const t=(en:string,tu:string)=>tr?tu:en;
 async function analyze(){
  if(job.current||disabled)return;
  let times:number[];try{times=localSceneSampleTimes(start,end);}catch{setMessage(t("Trim a 3–240 second section first.","Önce 3–240 saniyelik bir bölüm seçin."));return;}
  const controller=new AbortController();job.current=controller;const signal=controller.signal;
  const deadline=window.setTimeout(()=>controller.abort(),60000);
  setBusy(true);setProgress(0);setCuts([]);setMessage("");
  const v=document.createElement("video"),url=URL.createObjectURL(file);
  try{
   v.muted=true;v.playsInline=true;v.preload="auto";
   await waitFor(v,"loadeddata",signal,()=>{v.src=url;v.load()});
   if(!Number.isFinite(v.duration)||end>v.duration+.05)throw Error("duration");
   const canvas=document.createElement("canvas");canvas.width=64;canvas.height=36;
   const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("canvas");
   let previous:Uint8ClampedArray|null=null;const samples:{time:number;score:number}[]=[];
   for(let i=0;i<times.length;i++){
    if(signal.aborted)throw Error("cancelled");const time=times[i],decodeTime=sceneDecodeTime(time,end,v.duration);
    if(Math.abs(v.currentTime-decodeTime)>.01)await waitFor(v,"seeked",signal,()=>{v.currentTime=decodeTime});
    // A seek at a frame boundary can expose the preceding decoded frame. Sample slightly
    // inside the next frame interval and allow the paused video to update its image.
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    if(signal.aborted||v.readyState<2||Math.abs(v.currentTime-decodeTime)>.2)throw Error("frame");
    ctx.drawImage(v,0,0,64,36);const frame=ctx.getImageData(0,0,64,36).data;
    if(previous)samples.push({time,score:frameChangeScore(previous,frame)});previous=frame;
    if(alive.current)setProgress(Math.round((i+1)*100/times.length));
   }
   const result=suggestLocalCuts(start,end,samples);if(!signal.aborted&&alive.current){setCuts(result);setMessage(result.length?t("Review the suggested cut points before splitting.","Bölmeden önce önerilen kesim noktalarını inceleyin."):t("No strong frame changes detected.","Belirgin görüntü değişimi bulunamadı."));}
  }catch{if(alive.current)setMessage(t("Analysis cancelled or browser could not decode the section.","Analiz durduruldu veya tarayıcı bölümü çözemedi."))}
  finally{clearTimeout(deadline);v.pause();v.removeAttribute("src");v.load();URL.revokeObjectURL(url);job.current=null;if(alive.current)setBusy(false)}
 }
 return <div className="studio-setting-card" style={{display:"grid",gap:8}}><strong>{t("Local scene-change detection","Yerel sahne değişimi algılama")}</strong><small>{t("Approximate visual changes, sampled every ~2 s. Not AI highlight selection. No upload or credit use.","Yaklaşık 2 saniyelik örneklerle görüntü değişimi. AI en iyi an seçimi değildir. Yükleme veya kredi harcaması yok.")}</small>
 <button type="button" disabled={busy||disabled} onClick={()=>void analyze()}>{t("Analyze selected section","Seçili bölümü analiz et")}</button>
 {busy&&<><progress value={progress} max={100}/><button type="button" onClick={()=>job.current?.abort()}>{t("Cancel","İptal")}</button></>}
 {cuts.map(c=><button key={c.time} type="button" disabled={busy||disabled} onClick={()=>{onCut(c.time);setCuts([])}}>{t("Split at","Şurada böl")} {c.time.toFixed(1)} s</button>)}
 <small role="status">{message}</small></div>
}
