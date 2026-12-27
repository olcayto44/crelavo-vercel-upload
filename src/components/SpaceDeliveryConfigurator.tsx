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
import SpacePresenterInput,{releaseSpacePresenter,type SpacePresenterAsset} from "./SpacePresenterInput";
import {defaultSpacePresenterLayout,type SpacePresenterLayout} from "@/lib/space-design-presenter";
import {presenterText} from "@/lib/space-design-presenter-copy";
import SpaceNarrationInput,{useSpaceLocalVoices} from "./SpaceNarrationInput";
import {buildSpaceSpeechPlan,suggestSpaceSpeech} from "@/lib/space-design-narration";
import {narrationText} from "@/lib/space-design-narration-copy";
const resultLabels:Record<SpaceLanguage,string[]>={en:["Project results","Prepared scenes","Upload your own photos to see results.","Original","Design image","Raw image preview; overlays not included.","Paid files are not available in this preview."],tr:["Proje sonuçları","Hazırlanan sahneler","Sonuçları görmek için kendi fotoğraflarınızı yükleyin.","Orijinal","Tasarım görseli","Ham görsel önizlemesi; katmanlar dahil değildir.","Ücretli dosyalar bu önizlemede kullanılamaz."],de:["Projektergebnisse","Vorbereitete Szenen","Eigene Fotos hochladen.","Original","Entwurf","Bildvorschau ohne Ebenen.","Kostenpflichtige Dateien sind hier nicht verfügbar."],fr:["Résultats du projet","Scènes préparées","Ajoutez vos photos.","Original","Image du projet","Aperçu sans calques.","Fichiers payants indisponibles ici."],es:["Resultados del proyecto","Escenas preparadas","Sube tus fotos.","Original","Diseño","Vista sin capas.","Archivos de pago no disponibles aquí."],ar:["نتائج المشروع","المشاهد الجاهزة","حمّل صورك الخاصة.","الأصل","التصميم","معاينة دون طبقات.","الملفات المدفوعة غير متاحة هنا."],zh:["项目结果","已准备场景","上传自己的照片。","原图","设计图","预览不含图层。","此预览不提供付费文件。"]};
const presenterKeys={none:"noPresenter",self:"ownPresenter",catalog:"catalogPresenter"} as const;
const narrationKeys={none:"silent",recording:"recording",ai:"aiVoice"} as const;
export default function SpaceDeliveryConfigurator({lang,configuration,sources=[],active,frames}:{lang:SpaceLanguage;configuration:{property:string;area:string;style:string;level:string;purpose:string};sources?:SpacePhotoPlan[];active:boolean;frames:SpacePreviewFrames}){
 const t=(key:SpaceStudioKey)=>studioText(lang,key);
 const [draft,setDraft]=useState(()=>resolveSpaceDelivery());
 const [voiceLanguage,setVoiceLanguage]=useState<SpaceLanguage|null>(null);
 const [presenterAsset,setPresenterAsset]=useState<SpacePresenterAsset|null>(null),[voiceAsset,setVoiceAsset]=useState<SpaceVoiceAsset|null>(null);
 const [sameRoom,setSameRoom]=useState(false);
 const [speechEdits,setSpeechEdits]=useState<Record<string,string>>({}),[deviceVoiceId,setDeviceVoiceId]=useState("");
 const [presenterLayout,setPresenterLayout]=useState<SpacePresenterLayout>(defaultSpacePresenterLayout);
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
 useEffect(()=>()=>{if(presenterAsset)releaseSpacePresenter(presenterAsset)},[presenterAsset]);
 useEffect(()=>()=>{if(voiceAsset)URL.revokeObjectURL(voiceAsset.url)},[voiceAsset]);
 const audioAllowed=choice.narration==="none";
 const presenterAudio=choice.presenter==="self"&&presenterAsset?.kind==="video"&&audioAllowed&&presenterLayout.useVideoAudio;
 const previewPresenter=useMemo(()=>choice.presenter==="self"&&presenterAsset&&permission?{asset:presenterAsset,layout:{...presenterLayout,useVideoAudio:presenterAudio}}:null,[choice.presenter,presenterAsset,permission,presenterLayout,presenterAudio]);
 function changePresenter(asset:SpacePresenterAsset|null){setPresenterAsset(asset);setPresenterLayout(old=>({...old,useVideoAudio:false}));setPermission(false);setNotice("")}
 const automatic=choice.narration==="ai",captionEnabled=choice.subtitles&&(choice.narration!=="none"||presenterAudio),speechEnabled=automatic||captionEnabled;
 const speechKey=(id:string)=>(automatic?"ai:":"manual:")+choice.language+":"+id;
 const speechPlan=useMemo(()=>{
  if(!video||!validTiming||!speechEnabled)return null;
  return buildSpaceSpeechPlan(choice.language,choice.duration,ordered.map((scene,i)=>{
   const source=sources.find(p=>p.id===scene.id);
   const area=source?.configuration.area??(scene.id==="demo-living"?"Living room":scene.id==="demo-kitchen"?"Kitchen":scene.id==="demo-bathroom"?"Bathroom":scene.id==="current"?configuration.area:"");
   const label=area?spaceCatalogLabel(choice.language,area):scene.label;
   return {id:scene.id,label,text:speechEdits[speechKey(scene.id)]??(automatic?suggestSpaceSpeech(choice.language,area?label:"",sceneTimes[i].duration):"")};
  }));
 },[video,validTiming,speechEnabled,automatic,choice.language,choice.duration,ordered,sources,configuration.area,speechEdits]);
 const localVoices=useSpaceLocalVoices(choice.language,video&&automatic&&active),localVoice=localVoices.find(v=>v.voiceURI===deviceVoiceId)??localVoices[0]??null;
 const speechValid=!speechEnabled||!!speechPlan?.valid;
 const narrationLabel=automatic?narrationText(lang,"aiVoice"):t(narrationKeys[choice.narration]);
 function resetSpeech(){setSpeechEdits(old=>{const next={...old};for(const scene of ordered)delete next[speechKey(scene.id)];return next});setNotice("")}
 const voiceValid=choice.narration!=="recording"||(!!voiceAsset&&spaceVoiceFits(voiceAsset.duration,choice.duration));
 function save(){
  if(!spec.valid||(video&&(!validTiming||!speechValid))||(needsSameRoom&&!sameRoom)||(video&&own&&(!permission||(choice.presenter==="self"&&!presenterAsset)||!voiceValid)))return;
  const plan={version:2,kind:"space-design-plan",configuration,sources,sameRoomConfirmed:needsSameRoom&&sameRoom,delivery:video?{...choice,script:automatic?speechPlan?.script??"":"",subtitles:captionEnabled,lipSync:choice.presenter==="catalog"&&choice.lipSync}:{output:choice.output,imageFormat:choice.imageFormat,resolution:choice.resolution,views:choice.views},specification:spec,narrationPlan:video&&speechPlan?{language:speechPlan.language,segments:speechPlan.segments,captions:captionEnabled?speechPlan.cues:[],timing:"estimated",provider:automatic?"elevenlabs":"manual",deviceVoice:automatic?localVoice?.name??null:null}:undefined,aiPresenterPlan:video&&choice.presenter==="catalog"?{provider:"heygen",dispatchEnabled:false,avatarId:null,voiceId:null,language:choice.language}:undefined,videoScenes:video&&!sample?ordered.map((s,i)=>({sourceId:s.id,label:s.label,start:sceneTimes[i]?.start,end:sceneTimes[i]?.end,designReady:spaceSceneReady(s)})):undefined,localMedia:{presenter:video&&choice.presenter==="self"&&!!presenterAsset,presenterPlacement:video&&choice.presenter==="self"&&presenterAsset?{kind:presenterAsset.kind,width:presenterAsset.width,height:presenterAsset.height,duration:presenterAsset.duration,position:presenterLayout.position,size:presenterLayout.size,useVideoAudio:presenterAudio}:null,voice:video&&choice.narration==="recording"&&!!voiceAsset,voiceDurationSeconds:video&&choice.narration==="recording"&&voiceAsset?voiceAsset.duration:null,permission:own?permission:false},notice:"Planning only. Source file names and metadata are local references; raw image/audio/video files are not embedded. No AI production order, payment or credit charge."};
  const url=URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="crelavo-space-design-plan.json";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice(t("planSaved"));
 }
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
    <label>{t("presenter")}<select value={choice.presenter} onChange={e=>{const v=spacePresenters.find(x=>x===e.target.value);if(v){set({presenter:v});setPermission(false);if(v!=="self")changePresenter(null)}}}>{spacePresenters.map(v=><option value={v} key={v}>{t(presenterKeys[v])}</option>)}</select></label>
    <label>{t("narration")}<select value={choice.narration} onChange={e=>{const v=spaceNarrations.find(x=>x===e.target.value);if(v){set({narration:v});setPermission(false);if(v!=="recording")setVoiceAsset(null);if(v!=="none")setPresenterLayout(old=>({...old,useVideoAudio:false}))}}}>{spaceNarrations.map(v=><option value={v} key={v}>{v==="ai"?narrationText(lang,"aiVoice"):t(narrationKeys[v])}</option>)}</select></label>
   </div>
   {choice.presenter==="self"&&<SpacePresenterInput lang={lang} asset={presenterAsset} layout={presenterLayout} onAsset={changePresenter} onLayout={setPresenterLayout} active={active} audioAllowed={audioAllowed}/>}
   {choice.narration==="recording"&&<SpaceVoiceInput lang={lang} duration={choice.duration} active={active} asset={voiceAsset} onChange={asset=>{setVoiceAsset(asset);setPermission(false);setNotice("")}}/>}
   {(choice.narration!=="none"||presenterAudio)&&<label className={css.checkRow}><input type="checkbox" checked={captionEnabled} onChange={e=>set({subtitles:e.target.checked})}/>{t("subtitles")}</label>}
   {choice.presenter==="catalog"&&<p className={css.geometryNote}>{narrationText(lang,"presenterPending")}</p>}
   {speechEnabled&&speechPlan&&<SpaceNarrationInput lang={lang} plan={speechPlan} automatic={automatic} voices={localVoices} voice={localVoice} onVoice={setDeviceVoiceId} onEdit={(id,text)=>{setSpeechEdits(old=>({...old,[speechKey(id)]:text}));setNotice("")}} onReset={resetSpeech} captionEnabled={captionEnabled} rawTexts={Object.fromEntries(speechPlan.segments.map(s=>[s.id,speechEdits[speechKey(s.id)]??s.text]))}/>}
   {own&&<><label className={css.checkRow}><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/>{t("permission")}</label><p className={css.muted}>{t("localFiles")}</p></>}
   <section className={css.sceneList} aria-label={v("scenes")}><div className={css.videoPreviewHead}><strong>{v("scenes")}</strong><span>{ordered.length}</span></div>
    {sample?<label><select aria-label={v("scenes")} value={sampleTour?"tour":"single"} onChange={e=>{setSampleTour(e.target.value==="tour");setSceneOrder([])}}><option value="tour">{v("sampleTour")}</option><option value="single">{v("sampleSingle")}</option></select></label>:<small>{v("sceneOrder")}</small>}
    {!validTiming&&<p role="alert" className={css.geometryNote}>{v("sceneMinimum")} ({minDuration} s)</p>}
    <ol>{ordered.map((s,i)=><li key={s.id}><span>{i+1}</span><div><strong>{s.label}</strong><small>{v(spaceSceneReady(s)?"sceneReady":"sceneMissing")}{sceneTimes[i]?" · "+sceneTimes[i].duration.toFixed(1)+" s":""}</small></div><button type="button" className={css.secondary} disabled={i===0} aria-label={v("moveUp")+": "+s.label} onClick={()=>moveScene(i,-1)}>↑</button><button type="button" className={css.secondary} disabled={i===ordered.length-1} aria-label={v("moveDown")+": "+s.label} onClick={()=>moveScene(i,1)}>↓</button></li>)}</ol>
   </section>
   <SpaceVideoPreview lang={lang} active={active} ratio={choice.ratio} duration={choice.duration} voice={choice.narration==="recording"?voiceAsset:null} scenes={ordered} sample={sample} presenter={previewPresenter} presenterRequested={choice.presenter==="self"} captionCues={captionEnabled&&speechPlan?.valid?speechPlan.cues:undefined} speechPlan={automatic&&speechPlan?.valid?speechPlan:null} speechVoice={automatic?localVoice:null} speechInvalid={speechEnabled&&!speechValid}/>
  </section>}
  <section className={css.deliverySummary} aria-label={resultLabels[lang][0]}>
   <h3>{resultLabels[lang][0]}</h3>
   <p>{resultLabels[lang][1]} · {frames.scenes.filter(spaceSceneReady).length}/{frames.scenes.length}</p>
   {sample?<p className={css.muted}>{resultLabels[lang][2]}</p>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,240px),1fr))",gap:12}}>
    {ordered.map(scene=><article key={scene.id} style={{minWidth:0,border:"1px solid rgba(148,163,184,.35)",borderRadius:12,padding:12,overflowWrap:"anywhere"}}>
     <strong>{scene.label}</strong>
     <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,120px),1fr))",gap:10}}>
      {[scene.base,scene.after??(scene.layers.length?scene.base:undefined)].map((img,i)=><div key={i}><small>{resultLabels[lang][3+i]}</small>{img?<canvas aria-label={resultLabels[lang][3+i]} style={{display:"block",width:"100%",height:"auto",borderRadius:6,marginTop:4}} ref={el=>{if(!el)return;const k=Math.min(1,480/img.naturalWidth);el.width=Math.max(1,Math.round(img.naturalWidth*k));el.height=Math.max(1,Math.round(img.naturalHeight*k));const ctx=el.getContext("2d");if(!ctx)return;ctx.drawImage(img,0,0,el.width,el.height);if(i===1){for(const layer of scene.layers){const w=Math.min(layer.size*el.width,el.height*layer.img.naturalWidth/layer.img.naturalHeight),h=w*layer.img.naturalHeight/layer.img.naturalWidth;ctx.drawImage(layer.img,layer.x*el.width-w/2,layer.y*el.height-h/2,w,h)}}}}/>:<p>{v("sceneMissing")}</p>}</div>)}
     </div>
     
    </article>)}
   </div>}
   {!!frames.alternatives?.length&&<section aria-label={t("budgets")}><h3>{t("budgets")} · {frames.alternatives.length}</h3><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,180px),1fr))",gap:12}}>{frames.alternatives.map(item=><article key={item.id}><strong>{item.label}</strong><canvas aria-label={item.label} style={{display:"block",width:"100%",height:"auto",borderRadius:6,marginTop:4}} ref={el=>{if(!el)return;const img=item.image,k=Math.min(1,640/img.naturalWidth);el.width=Math.max(1,Math.round(img.naturalWidth*k));el.height=Math.max(1,Math.round(img.naturalHeight*k));el.getContext("2d")?.drawImage(img,0,0,el.width,el.height)}}/></article>)}</div></section>}
   <p className={css.muted}>{resultLabels[lang][6]}</p>
  </section>
  <section className={css.deliverySummary} aria-live="polite"><h3>{t("summary")}</h3><strong>{t(choice.output)} · {spec.count} {spec.format}{spec.resolution?" · "+spec.resolution:""}{video?" · "+choice.duration+" s · "+choice.ratio:""}</strong>
   {video&&<p>{spaceLanguageNames[choice.language]} · {t(presenterKeys[choice.presenter])} · {presenterAudio?presenterText(lang,"videoAudio"):narrationLabel}{captionEnabled?" · "+t("subtitles"):""}</p>}
   <>{sources.length===0&&<p className={css.geometryNote}>{flow("noSources")}</p>}{sources.length>0&&<><strong>{flow("sourceCount")}: {sources.length}</strong><ol className={css.batchList}>{sources.map(photo=><li key={photo.id}>{spaceCatalogLabel(lang,photo.configuration.area)} · {photo.name}</li>)}</ol><small>{flow("batchOutputs")}</small></>}</><dl><div><dt>{t("credits")}</dt><dd>{t("pending")}</dd></div><div><dt>{t("time")}</dt><dd>{t("pending")}</dd></div></dl>
   <p className={css.muted}>{t("planningNote")}</p><a href={"/ai-space-design/credits?lang="+lang} className={css.creditLink} target="_blank" rel="noopener noreferrer">{flow("newTab")}</a><button type="button" disabled>{t("disabled")}</button>
   <button type="button" className={css.secondary} disabled={!spec.valid||(video&&(!validTiming||!speechValid))||(needsSameRoom&&!sameRoom)||(video&&own&&(!permission||(choice.presenter==="self"&&!presenterAsset)||!voiceValid))} onClick={save}>{t("savePlan")}</button>
   {notice&&<p role="status">{notice}</p>}
  </section>
 </div>
}

