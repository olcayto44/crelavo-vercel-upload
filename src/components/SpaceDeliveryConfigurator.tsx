"use client";
import {useEffect,useMemo,useState} from "react";
import {spaceLanguages,spaceLanguageNames,type SpaceLanguage} from "@/lib/space-design-i18n";
import {spaceOutputs,spaceImageFormats,spaceResolutions,spaceVideoDurations,spaceVideoRatios,spacePresenters,spaceNarrations,resolveSpaceDelivery,type SpaceDelivery} from "@/lib/space-design-product";
import {spaceBatchDelivery,type SpacePhotoPlan} from "@/lib/space-design-photo-plan";
import {spaceFlowText} from "@/lib/space-design-flow-copy";
import {spaceCatalogLabel} from "@/lib/space-design-catalog-labels";
import {studioText,type SpaceStudioKey} from "@/lib/space-studio-copy";
import css from "./SpaceDesignWorkspace.module.css";
import SpaceVoiceInput,{type SpaceVoiceAsset} from "./SpaceVoiceInput";
import SpaceVideoPreview,{spaceSceneReady,type SpaceVideoScene,type SpacePreviewFrames} from "./SpaceVideoPreview";
import {videoText} from "@/lib/space-design-video-copy";
import {spaceVideoMinimumDuration,spaceVideoScenes,spaceVoiceFits} from "@/lib/space-design-video-plan";
type Asset={url:string;name:string;type:string};
const presenterKeys={none:"noPresenter",self:"ownPresenter",catalog:"catalogPresenter"} as const;
const narrationKeys={none:"silent",recording:"recording",ai:"aiVoice"} as const;
export default function SpaceDeliveryConfigurator({lang,configuration,sources=[],active,frames}:{lang:SpaceLanguage;configuration:{property:string;area:string;style:string;level:string;purpose:string};sources?:SpacePhotoPlan[];active:boolean;frames:SpacePreviewFrames}){
 const t=(key:SpaceStudioKey)=>studioText(lang,key);
 const [draft,setDraft]=useState(()=>resolveSpaceDelivery());
 const [voiceLanguage,setVoiceLanguage]=useState<SpaceLanguage|null>(null);
 const [presenterAsset,setPresenterAsset]=useState<Asset|null>(null),[voiceAsset,setVoiceAsset]=useState<SpaceVoiceAsset|null>(null);
 const [sameRoom,setSameRoom]=useState(false);
 const [sampleTour,setSampleTour]=useState(true),[sceneOrder,setSceneOrder]=useState<string[]>([]);
 const [permission,setPermission]=useState(false),[notice,setNotice]=useState("");
 const flow=(key:Parameters<typeof spaceFlowText>[1])=>spaceFlowText(lang,key);
 const v=(key:Parameters<typeof videoText>[1])=>videoText(lang,key);
 const demoScenes=useMemo<SpaceVideoScene[]>(()=>sampleTour?[
  {id:"demo-living",label:spaceCatalogLabel(lang,"Living room"),beforeUrl:"/space-design/residential-empty.webp",afterUrl:"/space-design/residential.webp",layers:[]},
  {id:"demo-kitchen",label:spaceCatalogLabel(lang,"Kitchen"),beforeUrl:"/space-design/room-kitchen-empty.webp",afterUrl:"/space-design/room-kitchen.webp",layers:[]},
  {id:"demo-bathroom",label:spaceCatalogLabel(lang,"Bathroom"),beforeUrl:"/space-design/room-bathroom-empty.webp",afterUrl:"/space-design/room-bathroom.webp",layers:[]}
 ]:[{id:"demo-selected",label:frames.sampleLabel,beforeUrl:frames.sampleBefore,afterUrl:frames.sampleAfter,layers:[]}],[sampleTour,lang,frames.sampleLabel,frames.sampleBefore,frames.sampleAfter]);
 const sample=frames.scenes.length===0,rawScenes=sample?demoScenes:frames.scenes;
 const ordered=useMemo(()=>[...sceneOrder.filter(id=>rawScenes.some(s=>s.id===id)),...rawScenes.map(s=>s.id).filter(id=>!sceneOrder.includes(id))].map(id=>rawScenes.find(s=>s.id===id)!),[sceneOrder,rawScenes]);
 function moveScene(i:number,delta:number){const ids=ordered.map(s=>s.id),j=i+delta;if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];setSceneOrder(ids);setNotice("")}
 const choice=resolveSpaceDelivery({...draft,views:sources.length>=2?sources.length:draft.views,language:voiceLanguage??lang});
 const minDuration=spaceVideoMinimumDuration(ordered.length),validTiming=!!minDuration&&choice.duration>=minDuration,sceneTimes=validTiming?spaceVideoScenes(choice.duration,ordered.length):[];
 const spec=spaceBatchDelivery(choice,sources),needsSameRoom=choice.output==="views"&&sources.length>0,video=choice.output==="video",own=video&&(choice.presenter==="self"||choice.narration==="recording");
 const set=(patch:Partial<SpaceDelivery>)=>{setDraft(p=>resolveSpaceDelivery({...p,...patch}));setNotice("")};
 useEffect(()=>{setSameRoom(false)},[sources.map(p=>p.id+":"+JSON.stringify(p.configuration)).join("|")]);
 useEffect(()=>()=>{if(presenterAsset)URL.revokeObjectURL(presenterAsset.url)},[presenterAsset]);
 useEffect(()=>()=>{if(voiceAsset)URL.revokeObjectURL(voiceAsset.url)},[voiceAsset]);
 function selectPresenter(file:File){
  const ok=/^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime))$/.test(file.type);
  const limit=file.type.startsWith("image/")?12:100;
  if(!ok||file.size===0||file.size>limit*1024*1024){setNotice(t("invalidFile"));return;}
  setPermission(false);setNotice("");setPresenterAsset({name:file.name,type:file.type,url:URL.createObjectURL(file)});
 }
 const voiceValid=choice.narration!=="recording"||(!!voiceAsset&&spaceVoiceFits(voiceAsset.duration,choice.duration));
 function save(){
  if(!spec.valid||(video&&!validTiming)||(needsSameRoom&&!sameRoom)||(video&&own&&(!permission||(choice.presenter==="self"&&!presenterAsset)||!voiceValid)))return;
  const plan={version:2,kind:"space-design-plan",configuration,sources,sameRoomConfirmed:needsSameRoom&&sameRoom,delivery:video?choice:{output:choice.output,imageFormat:choice.imageFormat,resolution:choice.resolution,views:choice.views},specification:spec,videoScenes:video&&!sample?ordered.map((s,i)=>({sourceId:s.id,label:s.label,start:sceneTimes[i]?.start,end:sceneTimes[i]?.end,designReady:spaceSceneReady(s)})):undefined,localMedia:{presenter:video&&choice.presenter==="self"&&!!presenterAsset,voice:video&&choice.narration==="recording"&&!!voiceAsset,voiceDurationSeconds:video&&choice.narration==="recording"&&voiceAsset?voiceAsset.duration:null,permission:own?permission:false},notice:"Planning only. Source file names and metadata are local references; raw image/audio/video files are not embedded. No AI production order, payment or credit charge."};
  const url=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="crelavo-space-design-plan.json";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice(t("planSaved"));
 }
 const presenterField=(asset:Asset|null)=><div className={css.mediaField}><label>{t("selectFile")}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)selectPresenter(f)}}/></label>{asset&&<div className={css.asset}><span>{asset.name}</span>{asset.type.startsWith("image/")?<img src={asset.url} alt="" width={160}/>:<video controls preload="metadata" src={asset.url}/>}<button type="button" className={css.secondary} onClick={()=>{setPresenterAsset(null);setPermission(false)}}>{t("removeFile")}</button></div>}</div>;
 return <div className={css.delivery}>
  <h2>{t("outputTitle")}</h2>
  <div role="group" aria-label={t("outputTitle")} className={css.outputGrid}>{spaceOutputs.map((id,i)=><button type="button" className={css.outputCard} key={id} aria-pressed={choice.output===id} onClick={()=>set({output:id})}><span className={css.outputIcon} aria-hidden="true">{["▧","▦","▤","◫","⇆","▣","▶"][i]}</span><strong>{t(id)}</strong><small>{id==="video"?"1 MP4":id==="presentation"?"1 PDF":id==="alternatives"||id==="budgets"?"4 PNG / JPG":id==="views"?"2–6 PNG / JPG":"1 PNG / JPG"}</small></button>)}</div>
  <div className={css.fields}>
   {choice.output!=="video"&&choice.output!=="presentation"&&<label>{t("format")}<select value={choice.imageFormat} onChange={e=>{const v=spaceImageFormats.find(x=>x===e.target.value);if(v)set({imageFormat:v})}}>{spaceImageFormats.map(v=><option key={v}>{v}</option>)}</select></label>}
   {choice.output!=="presentation"&&<label>{t("resolution")}<select value={choice.resolution} onChange={e=>{const v=spaceResolutions.find(x=>x===e.target.value);if(v)set({resolution:v})}}>{(video?["HD"]:spaceResolutions).map(v=><option key={v}>{v}</option>)}</select></label>}
   {choice.output==="views"&&<label>{t("viewCount")}<select value={choice.views} disabled={sources.length>=2} onChange={e=>set({views:Number(e.target.value)})}>{[2,3,4,5,6].map(v=><option key={v}>{v}</option>)}</select></label>}
  </div>
  {choice.output==="views"&&<p className={css.muted}>{t("viewNote")}</p>}{!spec.valid&&<p role="alert">{flow("viewsError")}</p>}{needsSameRoom&&spec.valid&&<label className={css.checkRow}><input type="checkbox" checked={sameRoom} onChange={e=>setSameRoom(e.target.checked)}/>{flow("sameRoomConfirm")}</label>}
  {video&&<section className={css.videoSettings} aria-label={t("video")}>
   <h3>{t("video")}</h3>
   <div className={css.fields}>
    <label>{t("duration")}<select value={choice.duration} onChange={e=>{const v=spaceVideoDurations.find(x=>x===Number(e.target.value));if(v)set({duration:v})}}>{spaceVideoDurations.map(v=><option key={v} value={v}>{v} s</option>)}</select></label>
    <label>{t("ratio")}<select value={choice.ratio} onChange={e=>{const v=spaceVideoRatios.find(x=>x===e.target.value);if(v)set({ratio:v})}}>{spaceVideoRatios.map(v=><option key={v}>{v}</option>)}</select></label>
    <label>{t("narrationLanguage")}<select value={choice.language} onChange={e=>{const v=spaceLanguages.find(x=>x===e.target.value);if(v)setVoiceLanguage(v)}}>{spaceLanguages.map(v=><option value={v} key={v}>{spaceLanguageNames[v]}</option>)}</select></label>
    <label>{t("presenter")}<select value={choice.presenter} onChange={e=>{const v=spacePresenters.find(x=>x===e.target.value);if(v){set({presenter:v});setPermission(false);if(v!=="self")setPresenterAsset(null)}}}>{spacePresenters.map(v=><option value={v} key={v}>{t(presenterKeys[v])}</option>)}</select></label>
    <label>{t("narration")}<select value={choice.narration} onChange={e=>{const v=spaceNarrations.find(x=>x===e.target.value);if(v){set({narration:v});setPermission(false);if(v!=="recording")setVoiceAsset(null)}}}>{spaceNarrations.map(v=><option value={v} key={v}>{t(narrationKeys[v])}</option>)}</select></label>
   </div>
   {choice.presenter==="self"&&presenterField(presenterAsset)}
   {choice.narration==="recording"&&<SpaceVoiceInput lang={lang} duration={choice.duration} active={active} asset={voiceAsset} onChange={asset=>{setVoiceAsset(asset);setPermission(false);setNotice("")}}/>}
   {choice.narration==="ai"&&<label>{t("script")}<textarea value={choice.script} maxLength={3000} rows={4} placeholder={t("scriptHint")} onChange={e=>set({script:e.target.value})}/></label>}
   {choice.narration!=="none"&&<label className={css.checkRow}><input type="checkbox" checked={choice.subtitles} onChange={e=>set({subtitles:e.target.checked})}/>{t("subtitles")}</label>}
   {choice.presenter!=="none"&&choice.narration!=="none"&&<label className={css.checkRow}><input type="checkbox" checked={choice.lipSync} onChange={e=>set({lipSync:e.target.checked})}/>{t("lipSync")}</label>}
   {own&&<><label className={css.checkRow}><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/>{t("permission")}</label><p className={css.muted}>{t("localFiles")}</p></>}
   <section className={css.sceneList} aria-label={v("scenes")}><div className={css.videoPreviewHead}><strong>{v("scenes")}</strong><span>{ordered.length}</span></div>
    {sample?<label><select aria-label={v("scenes")} value={sampleTour?"tour":"single"} onChange={e=>{setSampleTour(e.target.value==="tour");setSceneOrder([])}}><option value="tour">{v("sampleTour")}</option><option value="single">{v("sampleSingle")}</option></select></label>:<small>{v("sceneOrder")}</small>}
    {!validTiming&&<p role="alert" className={css.geometryNote}>{v("sceneMinimum")} ({minDuration} s)</p>}
    <ol>{ordered.map((s,i)=><li key={s.id}><span>{i+1}</span><div><strong>{s.label}</strong><small>{v(spaceSceneReady(s)?"sceneReady":"sceneMissing")}{sceneTimes[i]?" · "+sceneTimes[i].duration.toFixed(1)+" s":""}</small></div><button type="button" className={css.secondary} disabled={i===0} aria-label={v("moveUp")+": "+s.label} onClick={()=>moveScene(i,-1)}>↑</button><button type="button" className={css.secondary} disabled={i===ordered.length-1} aria-label={v("moveDown")+": "+s.label} onClick={()=>moveScene(i,1)}>↓</button></li>)}</ol>
   </section>
   <SpaceVideoPreview lang={lang} active={active} ratio={choice.ratio} duration={choice.duration} voice={choice.narration==="recording"?voiceAsset:null} scenes={ordered} sample={sample}/>
  </section>}
  <section className={css.deliverySummary} aria-live="polite"><h3>{t("summary")}</h3><strong>{t(choice.output)} · {spec.count} {spec.format}{spec.resolution?" · "+spec.resolution:""}{video?" · "+choice.duration+" s · "+choice.ratio:""}</strong>
   {video&&<p>{spaceLanguageNames[choice.language]} · {t(presenterKeys[choice.presenter])} · {t(narrationKeys[choice.narration])}{choice.subtitles?" · "+t("subtitles"):""}{choice.lipSync?" · "+t("lipSync"):""}</p>}
   <>{sources.length===0&&<p className={css.geometryNote}>{flow("noSources")}</p>}{sources.length>0&&<><strong>{flow("sourceCount")}: {sources.length}</strong><ol className={css.batchList}>{sources.map(photo=><li key={photo.id}>{spaceCatalogLabel(lang,photo.configuration.area)} · {photo.name}</li>)}</ol><small>{flow("batchOutputs")}</small></>}</><dl><div><dt>{t("credits")}</dt><dd>{t("pending")}</dd></div><div><dt>{t("time")}</dt><dd>{t("pending")}</dd></div></dl>
   <p className={css.muted}>{t("planningNote")}</p><a href={"/ai-space-design/credits?lang="+lang} className={css.creditLink} target="_blank" rel="noopener noreferrer">{flow("newTab")}</a><button type="button" disabled>{t("disabled")}</button>
   <button type="button" className={css.secondary} disabled={!spec.valid||(video&&!validTiming)||(needsSameRoom&&!sameRoom)||(video&&own&&(!permission||(choice.presenter==="self"&&!presenterAsset)||!voiceValid))} onClick={save}>{t("savePlan")}</button>
   {notice&&<p role="status">{notice}</p>}
  </section>
 </div>
}

