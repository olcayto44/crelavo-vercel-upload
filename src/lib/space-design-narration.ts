import {spaceLanguages,type SpaceLanguage} from "./space-design-i18n.ts";
import {spaceVideoScenes,type SpaceVideoDuration} from "./space-design-video-plan.ts";
export const SPACE_NARRATION_SCENE_CHARS=240;
export const spaceSpeechLocales:Record<SpaceLanguage,string>={en:"en-US",tr:"tr-TR",de:"de-DE",fr:"fr-FR",es:"es-ES",ar:"ar-SA",zh:"zh-CN"};
export const spaceCaptionLanguage:Record<SpaceLanguage,string>={en:"eng",tr:"tur",de:"deu",fr:"fra",es:"spa",ar:"ara",zh:"zho"};
export type SpaceSpeechScene={id:string;label:string;text:string};
export type SpaceCaptionCue={start:number;end:number;text:string;sceneId:string};
export type SpaceSpeechSegment=SpaceSpeechScene&{start:number;end:number;duration:number;estimate:number;fits:boolean};
const templates:Record<SpaceLanguage,{short:(room:string)=>string;long:(room:string)=>string;generic:string;genericLong:string}>={
 en:{short:r=>r+".",long:r=>"Explore the before and after design of this "+r.toLocaleLowerCase("en")+".",generic:"The space.",genericLong:"Explore the space before and after its design transformation."},
 tr:{short:r=>r+".",long:r=>r+" için önce ve sonra tasarımını keşfedin.",generic:"Mekân.",genericLong:"Mekânın önceki ve tasarlanmış halini keşfedin."},
 de:{short:r=>r+".",long:r=>"Entdecken Sie das Vorher und Nachher: "+r+".",generic:"Der Raum.",genericLong:"Entdecken Sie den Raum vor und nach der Gestaltung."},
 fr:{short:r=>r+".",long:r=>"Découvrez le design avant et après : "+r.toLocaleLowerCase("fr")+".",generic:"L’espace.",genericLong:"Découvrez cet espace avant et après son aménagement."},
 es:{short:r=>r+".",long:r=>"Descubre el antes y el después: "+r.toLocaleLowerCase("es")+".",generic:"El espacio.",genericLong:"Descubre este espacio antes y después de su diseño."},
 ar:{short:r=>r+".",long:r=>"اكتشف التصميم قبل وبعد: "+r+".",generic:"المساحة.",genericLong:"اكتشف المساحة قبل التصميم وبعده."},
 zh:{short:r=>r+"。",long:r=>"探索"+r+"设计前后的变化。",generic:"空间。",genericLong:"探索空间设计前后的变化。"}
};
export function cleanSpaceSpeech(text:string){
 return String(text??"").normalize("NFC").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/gu," ").trim().slice(0,SPACE_NARRATION_SCENE_CHARS);
}
export function spaceSpeechSeconds(text:string,lang:SpaceLanguage){
 const value=cleanSpaceSpeech(text);if(!value)return 0;
 const punctuation=(value.match(/[.!?。！？،；;:：]/gu)||[]).length;
 const words=lang==="zh"?Array.from(value.replace(/[\p{P}\p{S}\s]/gu,"")).length:value.split(/\s+/u).filter(Boolean).length;
 return words/(lang==="zh"?3.8:2.5)+Math.min(.9,punctuation*.12)+.20;
}
export function suggestSpaceSpeech(lang:SpaceLanguage,room:string,duration:number){
 const t=templates[lang],name=cleanSpaceSpeech(room);
 const long=name?t.long(name):t.genericLong,short=name?t.short(name):t.generic;
 return spaceSpeechSeconds(long,lang)<=duration-.15?long:short;
}
function captionChunks(text:string,lang:SpaceLanguage){
 const value=cleanSpaceSpeech(text);if(!value)return [];
 const length=lang==="zh"?26:72,parts:string[]=[];
 // Split by words in spaced scripts, by Unicode characters in Chinese. Avoid chopping graphemes.
 const words=lang==="zh"?Array.from(value):value.split(/\s+/u),join=lang==="zh"?"":" ";
 let chunk="";
 for(const word of words){
  const next=chunk?chunk+join+word:word;
  if(Array.from(next).length>length&&chunk){parts.push(chunk);chunk=word}else chunk=next;
 }
 if(chunk)parts.push(chunk);return parts;
}
export function buildSpaceCaptionCues(segments:readonly SpaceSpeechSegment[],lang:SpaceLanguage,actualDurations?:readonly number[]):SpaceCaptionCue[]{
 const cues:SpaceCaptionCue[]=[];
 segments.forEach((s,i)=>{
  const chunks=captionChunks(s.text,lang);if(!chunks.length)return;
  const length=actualDurations?actualDurations[i]:Math.min(s.duration,Math.max(1,s.estimate));
  if(!Number.isFinite(length)||length<=0||length>s.duration+.001)throw Error("invalid_caption_duration");
  const weights=chunks.map(c=>Math.max(1,spaceSpeechSeconds(c,lang))),total=weights.reduce((a,b)=>a+b,0);
  let offset=0;
  chunks.forEach((text,j)=>{const start=s.start+length*offset/total;offset+=weights[j];const end=j===chunks.length-1?s.start+length:s.start+length*offset/total;cues.push({sceneId:s.id,start,end,text})});
 });
 return cues;
}
export function buildSpaceSpeechPlan(language:SpaceLanguage,duration:SpaceVideoDuration,scenes:readonly SpaceSpeechScene[]){
 if(!spaceLanguages.includes(language)||!scenes.length||new Set(scenes.map(s=>s.id)).size!==scenes.length)throw Error("invalid_speech_plan");
 const timings=spaceVideoScenes(duration,scenes.length);
 const segments=timings.map((timing,i):SpaceSpeechSegment=>{
  const source=scenes[i],text=cleanSpaceSpeech(source.text),estimate=spaceSpeechSeconds(text,language);
  return {id:source.id,label:source.label,text,start:timing.start,end:timing.end,duration:timing.duration,estimate,fits:estimate<=timing.duration-.08};
 });
 const cues=buildSpaceCaptionCues(segments,language);
 return {language,duration,segments,cues,valid:segments.some(s=>s.text)&&segments.every(s=>s.fits),characters:segments.reduce((n,s)=>n+s.text.length,0),script:segments.map(s=>s.text).filter(Boolean).join("\n")};
}
export type SpaceSpeechPlan=ReturnType<typeof buildSpaceSpeechPlan>;
export function validateSpaceCaptionCues(cues:readonly SpaceCaptionCue[],duration:number){
 if(!Array.isArray(cues)||!cues.length||cues.length>72||!Number.isFinite(duration)||duration<=0||duration>60)throw Error("invalid_caption_cues");
 let prev=0;
 for(const c of cues){if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.start<prev-.001||c.end<=c.start||c.end>duration+.001||!c.text||c.text!==cleanSpaceSpeech(c.text))throw Error("invalid_caption_cues");prev=c.end}
 return cues;
}
function stamp(seconds:number,separator:string){
 const ms=Math.max(0,Math.round(seconds*1000)),h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60;
 return [h,m,s].map(n=>String(n).padStart(2,"0")).join(":")+separator+String(ms%1000).padStart(3,"0");
}
export function encodeSpaceCaptions(cues:readonly SpaceCaptionCue[],duration:number,format:"srt"|"vtt"){
 validateSpaceCaptionCues(cues,duration);const vtt=format==="vtt";
 // Treat user content as plain text, not WebVTT or SubRip styling/markup.
 const escape=(s:string)=>vtt?s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"):s.replace(/</g,"‹").replace(/>/g,"›");
 return (vtt?"WEBVTT\n\n":"")+cues.map((c,i)=>(vtt?"":String(i+1)+"\n")+stamp(c.start,vtt?".":",")+" --> "+stamp(c.end,vtt?".":",")+"\n"+escape(c.text)).join("\n\n")+"\n";
}
export function spaceCaptionAt(cues:readonly SpaceCaptionCue[],seconds:number){return cues.find(c=>seconds>=c.start&&seconds<c.end)?.text||""}
export function matchesSpaceLocalVoice(voice:{lang:string;localService:boolean},lang:SpaceLanguage){
 return voice.localService===true&&voice.lang.toLowerCase().split(/[-_]/)[0]===lang;
}
