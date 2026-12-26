"use client";
import {useEffect,useState} from "react";
import {spaceLanguages,spaceLanguageNames,type SpaceLanguage} from "@/lib/space-design-i18n";
import {spaceOutputs,spaceImageFormats,spaceResolutions,spaceVideoDurations,spaceVideoRatios,spacePresenters,spaceNarrations,resolveSpaceDelivery,spaceDeliverySpec,type SpaceDelivery} from "@/lib/space-design-product";
import {studioText,type SpaceStudioKey} from "@/lib/space-studio-copy";
import css from "./SpaceDesignWorkspace.module.css";
type Asset={url:string;name:string;type:string};
const presenterKeys={none:"noPresenter",self:"ownPresenter",catalog:"catalogPresenter"} as const;
const narrationKeys={none:"silent",recording:"recording",ai:"aiVoice"} as const;
export default function SpaceDeliveryConfigurator({lang,configuration}:{lang:SpaceLanguage;configuration:{property:string;area:string;style:string;level:string;purpose:string}}){
 const t=(key:SpaceStudioKey)=>studioText(lang,key);
 const [draft,setDraft]=useState(()=>resolveSpaceDelivery());
 const [voiceLanguage,setVoiceLanguage]=useState<SpaceLanguage|null>(null);
 const [presenterAsset,setPresenterAsset]=useState<Asset|null>(null),[voiceAsset,setVoiceAsset]=useState<Asset|null>(null);
 const [permission,setPermission]=useState(false),[notice,setNotice]=useState("");
 const choice=resolveSpaceDelivery({...draft,language:voiceLanguage??lang});
 const spec=spaceDeliverySpec(choice),video=choice.output==="video",own=video&&(choice.presenter==="self"||choice.narration==="recording");
 const set=(patch:Partial<SpaceDelivery>)=>{setDraft(p=>resolveSpaceDelivery({...p,...patch}));setNotice("")};
 useEffect(()=>()=>{if(presenterAsset)URL.revokeObjectURL(presenterAsset.url)},[presenterAsset]);
 useEffect(()=>()=>{if(voiceAsset)URL.revokeObjectURL(voiceAsset.url)},[voiceAsset]);
 function selectFile(file:File,kind:"presenter"|"voice"){
  const ok=kind==="voice"?/^audio\/(mpeg|mp4|wav|x-wav|ogg|webm|aac|flac)$/.test(file.type):/^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime))$/.test(file.type);
  const limit=file.type.startsWith("image/")?12:100;
  if(!ok||file.size===0||file.size>limit*1024*1024){setNotice(t("invalidFile"));return;}
  setPermission(false);setNotice("");const asset={name:file.name,type:file.type,url:URL.createObjectURL(file)};if(kind==="voice")setVoiceAsset(asset);else setPresenterAsset(asset);
 }
 function save(){
  const plan={version:1,kind:"space-design-plan",configuration,delivery:video?choice:{output:choice.output,imageFormat:choice.imageFormat,resolution:choice.resolution,views:choice.views},specification:spec,localMedia:{presenter:video&&choice.presenter==="self"&&!!presenterAsset,voice:video&&choice.narration==="recording"&&!!voiceAsset,permission:own?permission:false},notice:"Planning only. No media files, production order, payment or credit charge."};
  const url=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="crelavo-space-design-plan.json";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice(t("planSaved"));
 }
 const assetField=(kind:"presenter"|"voice",asset:Asset|null)=> <div className={css.mediaField}><label>{t("selectFile")}<input type="file" accept={kind==="voice"?"audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm,audio/aac,audio/flac":"image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)selectFile(f,kind)}}/></label>{asset&&<div className={css.asset}><span>{asset.name}</span>{asset.type.startsWith("image/")?<img src={asset.url} alt="" width={160}/>:asset.type.startsWith("video/")?<video controls preload="metadata" src={asset.url}/>:<audio controls preload="metadata" src={asset.url}/>}<button type="button" className={css.secondary} onClick={()=>{kind==="voice"?setVoiceAsset(null):setPresenterAsset(null);setPermission(false)}}>{t("removeFile")}</button></div>}</div>;
 return <div className={css.delivery}>
  <h2>{t("outputTitle")}</h2>
  <div role="group" aria-label={t("outputTitle")} className={css.outputGrid}>{spaceOutputs.map((id,i)=><button type="button" className={css.outputCard} key={id} aria-pressed={choice.output===id} onClick={()=>set({output:id})}><span className={css.outputIcon} aria-hidden="true">{["▧","▦","▤","◫","⇆","▣","▶"][i]}</span><strong>{t(id)}</strong><small>{id==="video"?"1 MP4":id==="presentation"?"1 PDF":id==="alternatives"||id==="budgets"?"4 PNG / JPG":id==="views"?"2–6 PNG / JPG":"1 PNG / JPG"}</small></button>)}</div>
  <div className={css.fields}>
   {choice.output!=="video"&&choice.output!=="presentation"&&<label>{t("format")}<select value={choice.imageFormat} onChange={e=>{const v=spaceImageFormats.find(x=>x===e.target.value);if(v)set({imageFormat:v})}}>{spaceImageFormats.map(v=><option key={v}>{v}</option>)}</select></label>}
   {choice.output!=="presentation"&&<label>{t("resolution")}<select value={choice.resolution} onChange={e=>{const v=spaceResolutions.find(x=>x===e.target.value);if(v)set({resolution:v})}}>{(video?["HD"]:spaceResolutions).map(v=><option key={v}>{v}</option>)}</select></label>}
   {choice.output==="views"&&<label>{t("viewCount")}<select value={choice.views} onChange={e=>set({views:Number(e.target.value)})}>{[2,3,4,5,6].map(v=><option key={v}>{v}</option>)}</select></label>}
  </div>
  {choice.output==="views"&&<p className={css.muted}>{t("viewNote")}</p>}
  {video&&<section className={css.videoSettings} aria-label={t("video")}>
   <h3>{t("video")}</h3>
   <div className={css.fields}>
    <label>{t("duration")}<select value={choice.duration} onChange={e=>{const v=spaceVideoDurations.find(x=>x===Number(e.target.value));if(v)set({duration:v})}}>{spaceVideoDurations.map(v=><option key={v} value={v}>{v} s</option>)}</select></label>
    <label>{t("ratio")}<select value={choice.ratio} onChange={e=>{const v=spaceVideoRatios.find(x=>x===e.target.value);if(v)set({ratio:v})}}>{spaceVideoRatios.map(v=><option key={v}>{v}</option>)}</select></label>
    <label>{t("narrationLanguage")}<select value={choice.language} onChange={e=>{const v=spaceLanguages.find(x=>x===e.target.value);if(v)setVoiceLanguage(v)}}>{spaceLanguages.map(v=><option value={v} key={v}>{spaceLanguageNames[v]}</option>)}</select></label>
    <label>{t("presenter")}<select value={choice.presenter} onChange={e=>{const v=spacePresenters.find(x=>x===e.target.value);if(v){set({presenter:v});setPermission(false);if(v!=="self")setPresenterAsset(null)}}}>{spacePresenters.map(v=><option value={v} key={v}>{t(presenterKeys[v])}</option>)}</select></label>
    <label>{t("narration")}<select value={choice.narration} onChange={e=>{const v=spaceNarrations.find(x=>x===e.target.value);if(v){set({narration:v});setPermission(false);if(v!=="recording")setVoiceAsset(null)}}}>{spaceNarrations.map(v=><option value={v} key={v}>{t(narrationKeys[v])}</option>)}</select></label>
   </div>
   {choice.presenter==="self"&&assetField("presenter",presenterAsset)}
   {choice.narration==="recording"&&assetField("voice",voiceAsset)}
   {choice.narration==="ai"&&<label>{t("script")}<textarea value={choice.script} maxLength={3000} rows={4} placeholder={t("scriptHint")} onChange={e=>set({script:e.target.value})}/></label>}
   {choice.narration!=="none"&&<label className={css.checkRow}><input type="checkbox" checked={choice.subtitles} onChange={e=>set({subtitles:e.target.checked})}/>{t("subtitles")}</label>}
   {choice.presenter!=="none"&&choice.narration!=="none"&&<label className={css.checkRow}><input type="checkbox" checked={choice.lipSync} onChange={e=>set({lipSync:e.target.checked})}/>{t("lipSync")}</label>}
   {own&&<><label className={css.checkRow}><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/>{t("permission")}</label><p className={css.muted}>{t("localFiles")}</p></>}
  </section>}
  <section className={css.deliverySummary} aria-live="polite"><h3>{t("summary")}</h3><strong>{t(choice.output)} · {spec.count} {spec.format}{spec.resolution?" · "+spec.resolution:""}{video?" · "+choice.duration+" s · "+choice.ratio:""}</strong>
   {video&&<p>{spaceLanguageNames[choice.language]} · {t(presenterKeys[choice.presenter])} · {t(narrationKeys[choice.narration])}{choice.subtitles?" · "+t("subtitles"):""}{choice.lipSync?" · "+t("lipSync"):""}</p>}
   <dl><div><dt>{t("credits")}</dt><dd>{t("pending")}</dd></div><div><dt>{t("time")}</dt><dd>{t("pending")}</dd></div></dl>
   <p className={css.muted}>{t("planningNote")}</p><button type="button" disabled>{t("disabled")}</button>
   <button type="button" className={css.secondary} disabled={video&&own&&!permission} onClick={save}>{t("savePlan")}</button>
   {notice&&<p role="status">{notice}</p>}
  </section>
 </div>
}
