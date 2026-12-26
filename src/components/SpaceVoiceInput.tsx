"use client";
import {useEffect,useRef,useState} from "react";
import {studioText} from "@/lib/space-studio-copy";
import {videoText} from "@/lib/space-design-video-copy";
import type {SpaceLanguage} from "@/lib/space-design-i18n";
import {isSpaceVoiceFile,SPACE_VOICE_MAX_BYTES,spaceVoiceFits,type SpaceVideoDuration} from "@/lib/space-design-video-plan";
import css from "./SpaceDesignWorkspace.module.css";
export type SpaceVoiceAsset={url:string;name:string;type:string;duration:number};
type Props={lang:SpaceLanguage;duration:SpaceVideoDuration;active:boolean;asset:SpaceVoiceAsset|null;onChange:(asset:SpaceVoiceAsset|null)=>void};
export default function SpaceVoiceInput({lang,duration,active,asset,onChange}:Props){
 const t=(key:Parameters<typeof videoText>[1])=>videoText(lang,key);
 const [state,setState]=useState<"idle"|"loading"|"recording">("idle"),[elapsed,setElapsed]=useState(0),[error,setError]=useState("");
 const stream=useRef<MediaStream|null>(null),recorder=useRef<MediaRecorder|null>(null),timer=useRef<ReturnType<typeof setInterval>|null>(null),generation=useRef(0);
 const changeRef=useRef(onChange);changeRef.current=onChange;
 const clearTimer=()=>{if(timer.current!==null){clearInterval(timer.current);timer.current=null}};
 const release=()=>{clearTimer();stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;recorder.current=null};
 useEffect(()=>{if(!active){generation.current++;if(recorder.current?.state==="recording")recorder.current.stop();release();setState("idle");setElapsed(0)}return()=>{generation.current++;if(recorder.current?.state==="recording")recorder.current.stop();release()}},[active]);
 async function upload(file:File){
  if(state!=="idle")return;
  if(!isSpaceVoiceFile(file)){setError(t("voiceInvalid"));return}
  const id=++generation.current;
  setState("loading");setError("");
  const url=URL.createObjectURL(file),element=new Audio();
  try{
   const length=await new Promise<number>((resolve,reject)=>{
    const timeout=setTimeout(()=>{finish();reject(Error())},9000);
    function finish(){clearTimeout(timeout);element.onloadedmetadata=null;element.onerror=null;}
    element.onloadedmetadata=()=>{const value=element.duration;finish();Number.isFinite(value)&&value>=.1&&value<=600?resolve(value):reject(Error())};
    element.onerror=()=>{finish();reject(Error())};element.preload="metadata";element.src=url;
   });
   if(id!==generation.current){URL.revokeObjectURL(url);return}
   changeRef.current({url,name:file.name,type:file.type,duration:length});
  }catch{URL.revokeObjectURL(url);if(id===generation.current)setError(t("voiceInvalid"))}
  finally{element.removeAttribute("src");element.load();if(id===generation.current)setState("idle")}
 }
 async function record(){
  if(state!=="idle")return;
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined"){setError(t("recordUnavailable"));return}
  const id=++generation.current;setError("");setElapsed(0);setState("loading");
  try{
   const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
   if(id!==generation.current||!active){mic.getTracks().forEach(track=>track.stop());return}
   stream.current=mic;
   const mime=["audio/webm;codecs=opus","audio/mp4","audio/ogg;codecs=opus"].find(x=>MediaRecorder.isTypeSupported(x));
   const rec=new MediaRecorder(mic,mime?{mimeType:mime}:undefined);recorder.current=rec;
   const chunks:Blob[]=[];let bytes=0,start=performance.now(),length=0;
   rec.ondataavailable=e=>{if(e.data.size){bytes+=e.data.size;chunks.push(e.data);if(bytes>SPACE_VOICE_MAX_BYTES&&rec.state==="recording")rec.stop()}};
   rec.onerror=()=>{if(id===generation.current){setError(t("recordUnavailable"));setState("idle")}generation.current++;release()};
   rec.onstop=()=>{
    length=Math.max(length,(performance.now()-start)/1000);
    if(id!==generation.current)return;
    release();setState("idle");
    const blob=new Blob(chunks,{type:rec.mimeType||mime||"audio/webm"});
    if(blob.size<1||blob.size>SPACE_VOICE_MAX_BYTES||length<.1){setError(t("voiceInvalid"));return}
    const seconds=Math.round(length*100)/100,ext=blob.type.includes("mp4")?"m4a":blob.type.includes("ogg")?"ogg":"webm";
    changeRef.current({url:URL.createObjectURL(blob),name:t("recordedName")+"."+ext,type:blob.type,duration:seconds});
   };
   rec.start(200);start=performance.now();setState("recording");
   timer.current=setInterval(()=>{if(id!==generation.current)return;length=(performance.now()-start)/1000;setElapsed(Math.min(duration,length));if(length>=duration-.15&&rec.state==="recording"){clearTimer();rec.stop()}},50);
  }catch{if(id===generation.current){release();setState("idle");setError(t("recordUnavailable"))}}
 }
 return <div className={css.mediaField}>
  <label>{studioText(lang,"selectFile")}<input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm,.aac,.flac" disabled={state!=="idle"} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(f)}}/></label>
  <div className={css.voiceButtons}>{state==="recording"?<button type="button" onClick={()=>{clearTimer();if(recorder.current?.state==="recording")recorder.current.stop()}}>{t("stop")} · {elapsed.toFixed(1)} s / {duration} s</button>:<button type="button" className={css.secondary} disabled={state!=="idle"||!active} onClick={()=>void record()}>{t("record")}</button>}{state==="recording"&&<span role="status" className={css.recording}>{t("recording")}</span>}</div>
  {asset&&<div className={css.asset}><span>{asset.name} · {asset.duration.toFixed(1)} s</span><audio controls preload="metadata" src={asset.url}/><button type="button" className={css.secondary} disabled={state!=="idle"} onClick={()=>changeRef.current(null)}>{studioText(lang,"removeFile")}</button>{!spaceVoiceFits(asset.duration,duration)&&<p role="alert" className={css.geometryNote}>{t("voiceLong")}</p>}</div>}
  <p className={css.muted}>{t("voiceLocal")}</p>
  {error&&<p role="alert">{error}</p>}
 </div>
}
