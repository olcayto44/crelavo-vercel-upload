"use client";
import {useEffect,useRef,useState} from "react";
import type {SpaceLanguage} from "@/lib/space-design-i18n";
import {studioText} from "@/lib/space-studio-copy";
import {presenterText} from "@/lib/space-design-presenter-copy";
import {spacePresenterFileKind,spacePresenterMediaValid,spacePresenterPositions,spacePresenterSizes,type SpacePresenterLayout} from "@/lib/space-design-presenter";
import css from "./SpaceDesignWorkspace.module.css";
export type SpacePresenterAsset={url:string;name:string;kind:"image"|"video";width:number;height:number;duration:number|null;media:HTMLImageElement|HTMLVideoElement};
export function releaseSpacePresenter(asset:SpacePresenterAsset){
 if(asset.kind==="video"){const video=asset.media as HTMLVideoElement;video.pause();video.removeAttribute("src");video.load()}
 URL.revokeObjectURL(asset.url);
}
async function openPresenter(file:File):Promise<SpacePresenterAsset>{
 const kind=spacePresenterFileKind(file);if(!kind)throw Error("invalid_presenter");
 const url=URL.createObjectURL(file);let media:HTMLImageElement|HTMLVideoElement|undefined;
 try{
  if(kind==="image"){const img=new Image();media=img;img.src=url;await img.decode();const width=img.naturalWidth,height=img.naturalHeight;if(!spacePresenterMediaValid(kind,width,height,null))throw Error("invalid_presenter");return {url,name:file.name,kind,width,height,duration:null,media:img}}
  const video=document.createElement("video");media=video;video.muted=true;video.playsInline=true;video.preload="auto";
  await new Promise<void>((resolve,reject)=>{
   const timeout=setTimeout(()=>finish(false),12000);
   function finish(ok:boolean){clearTimeout(timeout);video.onloadeddata=null;video.onerror=null;video.onloadedmetadata=null;ok?resolve():reject(Error("invalid_presenter"))}
   video.onloadedmetadata=()=>{if(!spacePresenterMediaValid(kind,video.videoWidth,video.videoHeight,video.duration))finish(false)};
   video.onloadeddata=()=>finish(spacePresenterMediaValid(kind,video.videoWidth,video.videoHeight,video.duration));
   video.onerror=()=>finish(false);video.src=url;video.load()
  });
  return {url,name:file.name,kind,width:video.videoWidth,height:video.videoHeight,duration:video.duration,media:video};
 }catch(error){if(media instanceof HTMLVideoElement){media.pause();media.removeAttribute("src");media.load()}URL.revokeObjectURL(url);throw error}
}
export default function SpacePresenterInput({lang,asset,layout,onAsset,onLayout,active,audioAllowed}:{lang:SpaceLanguage;asset:SpacePresenterAsset|null;layout:SpacePresenterLayout;onAsset:(asset:SpacePresenterAsset|null)=>void;onLayout:(layout:SpacePresenterLayout)=>void;active:boolean;audioAllowed:boolean}){
 const t=(key:Parameters<typeof presenterText>[1])=>presenterText(lang,key);
 const [loading,setLoading]=useState(false),[error,setError]=useState("");
 const generation=useRef(0),change=useRef(onAsset);change.current=onAsset;
 useEffect(()=>{if(!active){generation.current++;setLoading(false)}return()=>{generation.current++}},[active]);
 async function select(file:File){
  if(loading||!active)return;const id=++generation.current;setLoading(true);setError("");
  try{const next=await openPresenter(file);if(id!==generation.current){releaseSpacePresenter(next);return}change.current(next)}
  catch{if(id===generation.current)setError(t("invalid"))}
  finally{if(id===generation.current)setLoading(false)}
 }
 return <section className={css.presenterSettings}>
  <strong>{t("title")}</strong><label>{t("upload")}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" disabled={loading||!active} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void select(file)}}/></label>
  <small className={css.muted}>{t("hint")}</small>
  {loading&&<p role="status">{t("loading")}</p>}{error&&<p role="alert">{error}</p>}
  {asset&&<div className={css.asset}><span>{asset.name} · {asset.width}×{asset.height}{asset.duration!==null?" · "+asset.duration.toFixed(1)+" s":""}</span>{asset.kind==="image"&&<img className={css.presenterThumb} src={asset.url} alt="" width={120}/>}<button type="button" className={css.secondary} disabled={loading} onClick={()=>change.current(null)}>{studioText(lang,"removeFile")}</button><small>{asset.kind==="image"?t("imageHint"):t("clipHint")}</small></div>}
  <div className={css.fields}><label>{t("position")}<select value={layout.position} onChange={e=>{const position=spacePresenterPositions.find(x=>x===e.target.value);if(position)onLayout({...layout,position})}}>{spacePresenterPositions.map(p=><option key={p} value={p}>{t(p)}</option>)}</select></label>
  <label>{t("size")}<select value={layout.size} onChange={e=>{const size=spacePresenterSizes.find(x=>x===e.target.value);if(size)onLayout({...layout,size})}}>{spacePresenterSizes.map(s=><option key={s} value={s}>{t(s)}</option>)}</select></label></div>
  {asset?.kind==="video"&&<><label className={css.checkRow}><input type="checkbox" checked={layout.useVideoAudio&&audioAllowed} disabled={!audioAllowed} onChange={e=>onLayout({...layout,useVideoAudio:e.target.checked})}/>{t("videoAudio")}</label><small>{t("audioHint")}</small></>}
  <small className={css.muted}>{t("localOnly")}</small>
 </section>
}
