"use client";
import {useEffect,useRef,useState} from "react";
import {extractSubjectPatch,matchSubjectPatch,trackedCrop,TRACK_W,TRACK_H,R,type SubjectTrack} from "@/lib/studio-local-subject-track";
function seek(v:HTMLVideoElement,event:"loadeddata"|"seeked",signal:AbortSignal,fn:()=>void){
 return new Promise<void>((ok,fail)=>{
  const finish=(e?:Error)=>{clearTimeout(timer);v.removeEventListener(event,done);v.removeEventListener("error",bad);signal.removeEventListener("abort",abort);e?fail(e):ok()};
  const done=()=>finish(),bad=()=>finish(Error("decode")),abort=()=>finish(Error("cancelled")),timer=setTimeout(()=>finish(Error("timeout")),5000);
  v.addEventListener(event,done,{once:true});v.addEventListener("error",bad,{once:true});signal.addEventListener("abort",abort,{once:true});
  if(signal.aborted){abort();return;}try{fn()}catch{bad()}
 });
}
export default function LocalSubjectTrack({file,start,end,disabled,tr,onApply}:{file:File;start:number;end:number;disabled:boolean;tr:boolean;onApply:(track:SubjectTrack)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),job=useRef<AbortController|null>(null),alive=useRef(true);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[point,setPoint]=useState<{x:number;y:number}|null>(null),[result,setResult]=useState<SubjectTrack|null>(null),[status,setStatus]=useState(""),[progress,setProgress]=useState(0);
 const t=(a:string,b:string)=>tr?b:a;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;job.current?.abort()}},[]);
 useEffect(()=>{if(disabled)job.current?.abort()},[disabled]);
 async function run(track:boolean){
  if(disabled||job.current||!Number.isFinite(start)||!Number.isFinite(end)||end-start<.5||end-start>30){setStatus(t("Choose a 0.5–30 second clip.","0,5–30 saniyelik klip seçin."));return;}
  const marker=point;if(track&&!marker)return;
  const ctrl=new AbortController();job.current=ctrl;const sig=ctrl.signal,deadline=setTimeout(()=>ctrl.abort(),120000),v=document.createElement("video"),url=URL.createObjectURL(file);
  setBusy(true);setResult(null);setProgress(0);setStatus("");
  try{
   v.preload="auto";v.muted=true;v.playsInline=true;await seek(v,"loadeddata",sig,()=>{v.src=url;v.load()});
   if(v.videoWidth<16||v.videoHeight<16||!Number.isFinite(v.duration)||end>v.duration+.05)throw Error("duration");
   const scratch=document.createElement("canvas");scratch.width=TRACK_W;scratch.height=TRACK_H;const ctx=scratch.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("canvas");
   async function frame(at:number){const decoded=Math.min(at+.04,v.duration-.01,end-.001);if(Math.abs(v.currentTime-decoded)>.005)await seek(v,"seeked",sig,()=>{v.currentTime=decoded});await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));if(sig.aborted||v.readyState<2)throw Error("decode");ctx!.drawImage(v,0,0,TRACK_W,TRACK_H);return ctx!.getImageData(0,0,TRACK_W,TRACK_H);}
   const first=await frame(start);if(!alive.current||sig.aborted)return;
   canvas.current?.getContext("2d")?.putImageData(first,0,0);setReady(true);
   if(!track||!marker){setPoint(null);return;}
   const template=extractSubjectPatch(first.data,marker.x,marker.y);let x=marker.x,y=marker.y;
   const points=[{at:start,x:x/TRACK_W,y:y/TRACK_H}],n=Math.ceil((end-start)/.25);
   for(let i=1;i<=n;i++){const at=start+(end-start)*i/n,image=await frame(at),m=matchSubjectPatch(image.data,template,x,y);x=m.x;y=m.y;points.push({at,x:x/TRACK_W,y:y/TRACK_H});if(alive.current)setProgress(Math.round(100*i/n));}
   const out={width:v.videoWidth,height:v.videoHeight,start,end,points};
   if(points.some(p=>!trackedCrop(out,p.at,out.width,out.height)))throw Error("crop");
   if(!sig.aborted&&alive.current){setResult(out);setStatus(t("Tracking ready. Review and apply the crop.","Takip hazır. Kadrajı inceleyip uygulayın."));}
  }catch{if(alive.current)setStatus(t("Tracking unavailable or uncertain. Keep full frame or select a more distinctive subject.","Takip belirsiz veya kullanılamıyor. Tam görüntüyü koruyun ya da daha belirgin bir nesne seçin."));}
  finally{clearTimeout(deadline);v.pause();v.removeAttribute("src");v.load();URL.revokeObjectURL(url);job.current=null;if(alive.current)setBusy(false);}
 }
 return <div className="studio-setting-card" style={{display:"grid",gap:8}}><strong>{t("Local subject tracking","Yerel nesne takibi")}</strong><small>{t("Choose a textured subject. Local appearance matching, not semantic AI; uncertain tracks are rejected. Local WebM export and private project save. MP4 admission requires release.","Belirgin dokulu bir nesne seçin. Yerel görüntü eşleştirme; semantik AI değildir. Belirsiz takip reddedilir. Yerel WebM çıktısı ve özel proje kaydı. MP4 için aktivasyon gerekir.")}</small>
 <button type="button" disabled={busy||disabled} onClick={()=>void run(false)}>{t("Load first frame","İlk kareyi getir")}</button>
 <div style={{position:"relative",display:ready?"block":"none"}}><canvas ref={canvas} width={TRACK_W} height={TRACK_H} style={{width:"100%",display:"block",cursor:"crosshair"}} aria-label={t("Select subject on video frame","Video karesinde nesne seç")} onClick={e=>{if(busy||disabled)return;const r=e.currentTarget.getBoundingClientRect(),x=Math.max(R,Math.min(TRACK_W-R-1,Math.round((e.clientX-r.left)/r.width*TRACK_W))),y=Math.max(R,Math.min(TRACK_H-R-1,Math.round((e.clientY-r.top)/r.height*TRACK_H)));setPoint({x,y});setResult(null)}}/>{point&&<span style={{position:"absolute",pointerEvents:"none",left:(point.x-R)/TRACK_W*100+"%",top:(point.y-R)/TRACK_H*100+"%",width:2*R/TRACK_W*100+"%",height:2*R/TRACK_H*100+"%",border:"2px solid #fff"}}/>}</div>
 <button type="button" disabled={busy||disabled||!point} onClick={()=>void run(true)}>{t("Track selected subject","Seçilen nesneyi takip et")}</button>{busy&&<><progress max={100} value={progress}/><button type="button" onClick={()=>job.current?.abort()}>{t("Cancel","İptal")}</button></>}
 {result&&<button type="button" disabled={busy||disabled} onClick={()=>{onApply(result);setResult(null)}}>{t("Apply tracked vertical crop","Takipli dikey kadrajı uygula")}</button>}<small role="status">{status}</small></div>
}
