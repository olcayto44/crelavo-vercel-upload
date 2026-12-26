"use client";
import {useEffect,useState} from "react";
import type {SpaceLanguage} from "@/lib/space-design-i18n";
import {encodeSpaceCaptions,matchesSpaceLocalVoice,SPACE_NARRATION_SCENE_CHARS,type SpaceSpeechPlan} from "@/lib/space-design-narration";
import {narrationText} from "@/lib/space-design-narration-copy";
import css from "./SpaceDesignWorkspace.module.css";
export function useSpaceLocalVoices(lang:SpaceLanguage,enabled:boolean){
 const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]);
 useEffect(()=>{
  if(!enabled||typeof window==="undefined"||!("speechSynthesis" in window)){setVoices([]);return}
  const api=window.speechSynthesis;
  const read=()=>{try{setVoices(api.getVoices().filter(v=>matchesSpaceLocalVoice(v,lang)))}catch{setVoices([])}};
  read();api.addEventListener("voiceschanged",read);return()=>api.removeEventListener("voiceschanged",read)
 },[lang,enabled]);
 return voices.filter(v=>matchesSpaceLocalVoice(v,lang))
}
export default function SpaceNarrationInput({lang,plan,automatic,voices,voice,onVoice,onEdit,onReset,captionEnabled,rawTexts}:{lang:SpaceLanguage;plan:SpaceSpeechPlan;automatic:boolean;voices:SpeechSynthesisVoice[];voice:SpeechSynthesisVoice|null;onVoice:(id:string)=>void;onEdit:(id:string,text:string)=>void;onReset:()=>void;captionEnabled:boolean;rawTexts:Record<string,string>}){
 const t=(key:Parameters<typeof narrationText>[1])=>narrationText(lang,key);
 function download(format:"srt"|"vtt"){
  if(!plan.valid)return;const data=encodeSpaceCaptions(plan.cues,plan.duration,format),url=URL.createObjectURL(new Blob([data],{type:format==="vtt"?"text/vtt;charset=utf-8":"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="crelavo-space-"+plan.language+"."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <section className={css.speechEditor} aria-label={t(automatic?"title":"transcript")}>
  <div className={css.videoPreviewHead}><strong>{t(automatic?"title":"transcript")}</strong>{automatic&&<button type="button" className={css.secondary} onClick={onReset}>{t("draft")}</button>}</div>
  <small>{t(automatic?"draftHint":"transcriptHint")}</small>
  {automatic&&<><label>{t("voice")}<select value={voice?.voiceURI??""} disabled={!voices.length} onChange={e=>onVoice(e.target.value)}>{voices.length?voices.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>):<option value="">{t("voiceNone")}</option>}</select></label><small>{t("voiceHint")}</small>{!voices.length&&<small className={css.geometryNote}>{t("noVoice")}</small>}</>}
  {plan.segments.map((s,i)=><div key={s.id} className={css.speechScene}><label>{i+1}. {s.label} · {s.duration.toFixed(1)} s<textarea value={rawTexts[s.id]??s.text} rows={2} maxLength={SPACE_NARRATION_SCENE_CHARS} lang={plan.language} dir={plan.language==="ar"?"rtl":"auto"} onChange={e=>onEdit(s.id,e.target.value)}/></label><small className={s.fits?css.muted:css.geometryNote}>{s.text?s.estimate.toFixed(1)+" s · "+t(s.fits?"fit":"tooLong"):t("textNeeded")}</small></div>)}
  {captionEnabled&&<><small>{t("timing")}</small><div className={css.videoControls}><button type="button" className={css.secondary} disabled={!plan.valid} onClick={()=>download("srt")}>{t("captionExport")} · SRT</button><button type="button" className={css.secondary} disabled={!plan.valid} onClick={()=>download("vtt")}>VTT</button></div></>}
  {automatic&&voice&&<small>{t("speechResume")}</small>}
 </section>
}
