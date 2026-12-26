"use client";
import {useEffect,useRef,useState} from "react";
import type {SpaceLanguage} from "@/lib/space-design-i18n";
import {videoText} from "@/lib/space-design-video-copy";
import {SPACE_VIDEO_BACKGROUND,spaceVideoDimensions,spaceVideoContain,spaceVideoProgress,spaceVoiceFits,type SpaceVideoRatio,type SpaceVideoDuration} from "@/lib/space-design-video-plan";
import type {SpaceVoiceAsset} from "./SpaceVoiceInput";
import css from "./SpaceDesignWorkspace.module.css";
export type SpacePreviewLayer={img:HTMLImageElement;x:number;y:number;size:number};
export type SpacePreviewFrames={base?:HTMLImageElement;after?:HTMLImageElement;layers:readonly SpacePreviewLayer[];sampleBefore:string;sampleAfter:string};
type Props={lang:SpaceLanguage;active:boolean;ratio:SpaceVideoRatio;duration:SpaceVideoDuration;voice:SpaceVoiceAsset|null;frames:SpacePreviewFrames};
type Images={before:HTMLImageElement;after:HTMLImageElement;layers:readonly SpacePreviewLayer[]};
export default function SpaceVideoPreview({lang,active,ratio,duration,voice,frames}:Props){
 const t=(key:Parameters<typeof videoText>[1])=>videoText(lang,key);
 const canvas=useRef<HTMLCanvasElement>(null),audio=useRef<HTMLAudioElement>(null),images=useRef<Images|null>(null),raf=useRef<number|null>(null),position=useRef(0),session=useRef(0),starting=useRef(false);
 const [ready,setReady]=useState(false),[playing,setPlaying]=useState(false),[seconds,setSeconds]=useState(0),[error,setError]=useState("");
 const current=!!frames.base,available=!current||!!frames.after||frames.layers.length>0;
 const hasVoice=!!voice&&spaceVoiceFits(voice.duration,duration);
 const {width,height}=spaceVideoDimensions(ratio);
 const previewScale=Math.min(1,960/Math.max(width,height));
 const w=Math.round(width*previewScale),h=Math.round(height*previewScale);
 function halt(){starting.current=false;if(raf.current!==null){cancelAnimationFrame(raf.current);raf.current=null}audio.current?.pause()}
 function draw(time:number){
  const c=canvas.current,p=images.current;if(!c||!p)return;
  const ctx=c.getContext("2d");if(!ctx)return;
  const fit=spaceVideoContain(p.before.naturalWidth,p.before.naturalHeight,c.width,c.height);
  ctx.fillStyle=SPACE_VIDEO_BACKGROUND;ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(p.before,fit.x,fit.y,fit.width,fit.height);
  const progress=spaceVideoProgress(time,duration);
  if(progress>0){
   ctx.save();ctx.beginPath();ctx.rect(fit.x+fit.width*(1-progress),fit.y,fit.width*progress,fit.height);ctx.clip();
   ctx.drawImage(p.after,fit.x,fit.y,fit.width,fit.height);
   for(const layer of p.layers){const lw=Math.min(layer.size*fit.width,fit.height*layer.img.naturalWidth/layer.img.naturalHeight),lh=lw*layer.img.naturalHeight/layer.img.naturalWidth;ctx.drawImage(layer.img,fit.x+layer.x*fit.width-lw/2,fit.y+layer.y*fit.height-lh/2,lw,lh)}
   ctx.restore();
  }
 }
 useEffect(()=>{
  const id=++session.current;
  halt();images.current=null;position.current=0;setSeconds(0);setPlaying(false);setReady(false);setError("");
  if(!active||!available)return;
  async function prepare(){
   try{
    if(frames.base){images.current={before:frames.base,after:frames.after||frames.base,layers:frames.layers}}
    else{
     const before=new Image(),after=new Image();before.src=frames.sampleBefore;after.src=frames.sampleAfter;await Promise.all([before.decode(),after.decode()]);
     if(id!==session.current)return;images.current={before,after,layers:[]};
    }
    if(id!==session.current)return;
    draw(0);setReady(true);
   }catch{if(id===session.current)setError(t("loadError"))}
  }
  void prepare();
  return()=>{session.current++;halt();images.current=null};
 },[active,available,frames.base,frames.after,frames.layers,frames.sampleBefore,frames.sampleAfter,ratio,duration,voice?.url]);
 async function play(fromStart=false){
  if(!ready||playing||starting.current||!active)return;
  starting.current=true;
  const id=++session.current;setError("");
  if(fromStart||position.current>=duration)position.current=0;
  const start=position.current,a=audio.current;
  if(a&&hasVoice){
   try{if(start<voice!.duration){a.currentTime=start;await a.play()}}catch{if(id===session.current){starting.current=false;setError(t("audioError"))}return}
   if(id!==session.current){a.pause();return}
  }
  const mark=performance.now();let last=-1;
  function tick(now:number){
   if(id!==session.current)return;
   const time=Math.min(duration,start+(now-mark)/1000);position.current=time;draw(time);
   if(time-last>.08||time===duration){last=time;setSeconds(time)}
   if(time>=duration){halt();setPlaying(false);return}
   raf.current=requestAnimationFrame(tick);
  }
  starting.current=false;setPlaying(true);raf.current=requestAnimationFrame(tick);
 }
 function pause(){session.current++;halt();setPlaying(false);setSeconds(position.current)}
 function restart(){pause();position.current=0;draw(0);setSeconds(0)}
 return <section className={css.videoPreview}>
  <div className={css.videoPreviewHead}><strong>{t("preview")}</strong><span>{ratio} · {duration} s</span></div>
  {!available?<p className={css.geometryNote}>{t("missing")}</p>:<>
   <span className={css.muted}>{current?t("current"):t("sample")}</span>
   <div className={css.videoStage}><canvas ref={canvas} width={w} height={h} aria-label={t("preview")} style={{aspectRatio:width+"/"+height,maxHeight:420}}/></div>
   {hasVoice&&<audio ref={audio} preload="metadata" src={voice!.url}/>}
   <progress aria-label={t("preview")} value={seconds} max={duration}/>
   <div className={css.videoControls}><button type="button" disabled={!ready||!active} onClick={()=>playing?pause():void play()}>{playing?t("pause"):t("play")}</button><button type="button" className={css.secondary} disabled={!ready} onClick={restart}>{t("restart")}</button><span>{seconds.toFixed(1)} / {duration} s</span></div>
  </>}
  {voice&&!hasVoice&&<small role="alert">{t("voiceLong")}</small>}
  {error&&<p role="alert">{error}</p>}
  <small className={css.muted}>{t("localNote")}</small>
 </section>
}
