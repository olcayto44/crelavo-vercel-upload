"use client";
import {useEffect,useRef,useState} from "react";
import type {SpaceLanguage} from "@/lib/space-design-i18n";
import {videoText} from "@/lib/space-design-video-copy";
import {SPACE_VIDEO_BACKGROUND,spaceVideoDimensions,spaceVideoContain,spaceVideoSceneAt,spaceVideoMinimumDuration,spaceVoiceFits,type SpaceVideoRatio,type SpaceVideoDuration} from "@/lib/space-design-video-plan";
import {spacePresenterRect,spacePresenterEnd,type SpacePresenterLayout} from "@/lib/space-design-presenter";
import {presenterText} from "@/lib/space-design-presenter-copy";
import {matchesSpaceLocalVoice,spaceCaptionAt,spaceSpeechLocales,type SpaceCaptionCue,type SpaceSpeechPlan} from "@/lib/space-design-narration";
import {narrationText} from "@/lib/space-design-narration-copy";
import type {SpacePresenterAsset} from "./SpacePresenterInput";
import type {SpaceVoiceAsset} from "./SpaceVoiceInput";
import css from "./SpaceDesignWorkspace.module.css";
export type SpacePreviewLayer={img:HTMLImageElement;x:number;y:number;size:number};
export type SpaceVideoScene={id:string;label:string;base?:HTMLImageElement;after?:HTMLImageElement;layers:readonly SpacePreviewLayer[];beforeUrl?:string;afterUrl?:string};
export type SpacePreviewFrames={scenes:readonly SpaceVideoScene[];alternatives?:readonly {id:string;label:string;image:HTMLImageElement}[];sampleBefore:string;sampleAfter:string;sampleLabel:string};
export const spaceSceneReady=(s:SpaceVideoScene)=>s.base?!!s.after||s.layers.length>0:!!s.beforeUrl&&!!s.afterUrl;
type Props={lang:SpaceLanguage;active:boolean;ratio:SpaceVideoRatio;duration:SpaceVideoDuration;voice:SpaceVoiceAsset|null;scenes:readonly SpaceVideoScene[];sample:boolean;presenter:{asset:SpacePresenterAsset;layout:SpacePresenterLayout}|null;presenterRequested:boolean;captionCues?:readonly SpaceCaptionCue[];speechPlan:SpaceSpeechPlan|null;speechVoice:SpeechSynthesisVoice|null;speechInvalid:boolean};
type Images={before:HTMLImageElement;after:HTMLImageElement;layers:readonly SpacePreviewLayer[]};
export default function SpaceVideoPreview({lang,active,ratio,duration,voice,scenes,sample,presenter,presenterRequested,captionCues,speechPlan,speechVoice,speechInvalid}:Props){
 const t=(key:Parameters<typeof videoText>[1])=>videoText(lang,key);
 const canvas=useRef<HTMLCanvasElement>(null),audio=useRef<HTMLAudioElement>(null),images=useRef<Images[]>([]),raf=useRef<number|null>(null),position=useRef(0),session=useRef(0),starting=useRef(false),utterance=useRef<SpeechSynthesisUtterance|null>(null);
 const [ready,setReady]=useState(false),[playing,setPlaying]=useState(false),[seconds,setSeconds]=useState(0),[error,setError]=useState("");
 const min=spaceVideoMinimumDuration(scenes.length),timing=!!min&&duration>=min;
 const available=scenes.length>0&&scenes.every(spaceSceneReady)&&timing&&(!presenterRequested||!!presenter)&&!speechInvalid;
 const presenterVideo=presenter?.asset.kind==="video"?presenter.asset.media as HTMLVideoElement:null;
 const presenterEnd=presenter?spacePresenterEnd(presenter.asset.kind,presenter.asset.duration,duration):0;
 const hasVoice=!!voice&&spaceVoiceFits(voice.duration,duration);
 const canSpeak=!!speechPlan&&!!speechVoice&&matchesSpaceLocalVoice(speechVoice,speechPlan.language);
 const {width,height}=spaceVideoDimensions(ratio),scale=Math.min(1,960/Math.max(width,height)),w=Math.round(width*scale),h=Math.round(height*scale);
 function halt(){if(utterance.current){utterance.current=null;try{window.speechSynthesis.cancel()}catch{}}starting.current=false;if(raf.current!==null){cancelAnimationFrame(raf.current);raf.current=null}audio.current?.pause();presenterVideo?.pause()}
 function draw(time:number){
  const c=canvas.current;if(!c||!images.current.length)return;
  const scene=spaceVideoSceneAt(time,duration,scenes.length),p=images.current[scene.index];if(!p)return;
  const ctx=c.getContext("2d");if(!ctx)return;
  const fit=spaceVideoContain(p.before.naturalWidth,p.before.naturalHeight,c.width,c.height);
  ctx.fillStyle=SPACE_VIDEO_BACKGROUND;ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(p.before,fit.x,fit.y,fit.width,fit.height);
  const progress=scene.progress;
  if(progress>0){
   ctx.save();ctx.beginPath();ctx.rect(fit.x+fit.width*(1-progress),fit.y,fit.width*progress,fit.height);ctx.clip();ctx.drawImage(p.after,fit.x,fit.y,fit.width,fit.height);
   for(const layer of p.layers){const lw=Math.min(layer.size*fit.width,fit.height*layer.img.naturalWidth/layer.img.naturalHeight),lh=lw*layer.img.naturalHeight/layer.img.naturalWidth;ctx.drawImage(layer.img,fit.x+layer.x*fit.width-lw/2,fit.y+layer.y*fit.height-lh/2,lw,lh)}
   ctx.restore();
  }
  if(presenter&&(presenter.asset.kind==="image"||time<presenterEnd)&&(!presenterVideo||presenterVideo.readyState>=2)){
   const rect=spacePresenterRect(presenter.asset.width,presenter.asset.height,c.width,c.height,presenter.layout);
   ctx.drawImage(presenter.asset.media,rect.x,rect.y,rect.width,rect.height);
  }
 }
 function seekPresenter(time:number,id:number){
  const video=presenterVideo;if(!video||time>=presenterEnd)return;
  if(Math.abs(video.currentTime-time)<.03)return;
  video.addEventListener("seeked",()=>{if(id===session.current)draw(position.current)},{once:true});video.currentTime=time;
 }
 useEffect(()=>{
  const id=++session.current;
  halt();images.current=[];position.current=0;setSeconds(0);setPlaying(false);setReady(false);setError("");
  if(!active||!available)return;
  async function prepare(){
   try{
    const loaded=await Promise.all(scenes.map(async s=>{
     if(s.base)return {before:s.base,after:s.after||s.base,layers:s.layers};
     const before=new Image(),after=new Image();before.src=s.beforeUrl!;after.src=s.afterUrl!;await Promise.all([before.decode(),after.decode()]);return {before,after,layers:[]};
    }));
    if(id!==session.current)return;images.current=loaded;seekPresenter(0,id);draw(0);setReady(true);
   }catch{if(id===session.current)setError(t("loadError"))}
  }
  void prepare();
  return()=>{session.current++;halt();images.current=[]};
 },[active,available,scenes,ratio,duration,voice?.url,presenter,speechPlan,speechVoice?.voiceURI,captionCues]);
 function speakScene(index:number,id:number){
  if(!canSpeak||!speechPlan||!speechVoice)return true;
  const segment=speechPlan.segments[index];if(!segment?.text)return true;
  const u=new SpeechSynthesisUtterance(segment.text);u.lang=spaceSpeechLocales[speechPlan.language];u.voice=speechVoice;u.rate=1;
  utterance.current=u;
  u.onend=()=>{if(utterance.current===u)utterance.current=null};
  u.onerror=()=>{if(id!==session.current||utterance.current!==u)return;utterance.current=null;halt();setPlaying(false);setError(narrationText(lang,"speechError"))};
  try{window.speechSynthesis.speak(u);return true}catch{utterance.current=null;halt();setPlaying(false);setError(narrationText(lang,"speechError"));return false}
 }
 async function play(){
  if(!ready||playing||starting.current||!active)return;
  starting.current=true;const id=++session.current;setError("");
  if(position.current>=duration)position.current=0;
  if(canSpeak)position.current=spaceVideoSceneAt(position.current,duration,scenes.length).start;
  const start=position.current,a=audio.current,video=presenterVideo;
  try{
   const pending:Promise<void>[]=[];
   if(video&&start<presenterEnd){video.muted=!presenter!.layout.useVideoAudio||hasVoice||canSpeak;video.currentTime=start;pending.push(video.play())}
   if(a&&hasVoice&&start<voice!.duration){a.currentTime=start;pending.push(a.play())}
   await Promise.all(pending);
  }catch{if(id===session.current){halt();setError(video?presenterText(lang,"playbackError"):t("audioError"))}return}
  if(id!==session.current){a?.pause();video?.pause();return}
  const mark=performance.now();let last=-1,spoken=spaceVideoSceneAt(start,duration,scenes.length).index;
  if(canSpeak&&!speakScene(spoken,id))return;
  function tick(now:number){
   if(id!==session.current)return;
   const time=Math.min(duration,start+(now-mark)/1000),next=spaceVideoSceneAt(time,duration,scenes.length).index;
   if(canSpeak&&(next!==spoken||time>=duration)&&utterance.current){halt();setPlaying(false);setError(narrationText(lang,"speechOverrun"));position.current=speechPlan!.segments[spoken].start;draw(position.current);setSeconds(position.current);return}
   if(canSpeak&&next!==spoken){spoken=next;if(!speakScene(spoken,id))return}
   position.current=time;
   if(video?.error){halt();setPlaying(false);setError(presenterText(lang,"playbackError"));return}
   if(video&&time>=presenterEnd)video.pause();
   else if(video&&!video.seeking&&Math.abs(video.currentTime-time)>.30)video.currentTime=time;
   draw(time);
   if(time-last>.08||time===duration){last=time;setSeconds(time)}
   if(time>=duration){halt();setPlaying(false);return}
   raf.current=requestAnimationFrame(tick);
  }
  starting.current=false;setPlaying(true);raf.current=requestAnimationFrame(tick);
 }
 function pause(){session.current++;halt();setPlaying(false);setSeconds(position.current)}
 function restart(){pause();position.current=0;seekPresenter(0,session.current);draw(0);setSeconds(0)}
 const current=available?spaceVideoSceneAt(seconds,duration,scenes.length):null;
 const caption=captionCues?spaceCaptionAt(captionCues,seconds):"";
 return <section className={css.videoPreview}>
  <div className={css.videoPreviewHead}><strong>{t("preview")}</strong><span>{ratio} · {duration} s</span></div>
  {!available?<p className={css.geometryNote}>{!timing?t("sceneMinimum"):presenterRequested&&!presenter?presenterText(lang,"missing"):speechInvalid?narrationText(lang,"tooLong"):t("scenesIncomplete")}</p>:<>
   <span className={css.muted}>{sample?t("sample"):t("current")}</span>
   {presenter&&<small className={css.presenterReady}>{presenterText(lang,"ready")}</small>}
   <div className={css.videoStage}><div className={css.captionStage}><canvas ref={canvas} width={w} height={h} aria-label={t("preview")} style={{aspectRatio:width+"/"+height,maxHeight:420}}/>{caption&&<div className={css.captionText} lang={speechPlan?.language} dir="auto">{caption}</div>}</div></div>
   {current&&<div className={css.sceneActive} aria-live="off"><strong>{current.index+1}/{scenes.length}</strong><span>{scenes[current.index].label}</span></div>}
   {canSpeak&&<small className={css.muted}>{narrationText(lang,"voiceHint")}</small>}
   {hasVoice&&<audio ref={audio} preload="metadata" src={voice!.url}/>}
   <progress aria-label={t("preview")} value={seconds} max={duration}/>
   <div className={css.videoControls}><button type="button" disabled={!ready||!active} onClick={()=>playing?pause():void play()}>{playing?t("pause"):t("play")}</button><button type="button" className={css.secondary} disabled={!ready} onClick={restart}>{t("restart")}</button><span>{seconds.toFixed(1)} / {duration} s</span></div>
  </>}
  {voice&&!hasVoice&&<small role="alert">{t("voiceLong")}</small>}
  {error&&<p role="alert">{error}</p>}
  <small className={css.muted}>{narrationText(lang,"localNote")}</small>
 </section>
}
