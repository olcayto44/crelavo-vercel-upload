"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {HOME_BRIEF_KEY,homeBriefDestination,HOME_BRIEF_MODES} from "@/lib/home-brief";
import type {ModelLocale} from "@/lib/ai-models";
const copy={
 en:{open:"Plan with this model",label:"Describe your project",send:"Transfer brief to Studio",notice:"Model preference only. No model is guaranteed and no credits are charged.",error:"Could not transfer the brief."},
 tr:{open:"Bu modelle planla",label:"Projenizi açıklayın",send:"Taslağı Studio'ya aktar",notice:"Yalnızca model tercihi. Üretim garantisi yoktur, kredi harcanmaz.",error:"Taslak aktarılamadı."},
 de:{open:"Mit diesem Modell planen",label:"Projekt beschreiben",send:"Briefing ins Studio übertragen",notice:"Nur Modellpräferenz. Keine Modellgarantie und kein Credit-Verbrauch.",error:"Briefing konnte nicht übertragen werden."},
 fr:{open:"Planifier avec ce modèle",label:"Décrivez votre projet",send:"Transférer le brief au Studio",notice:"Préférence de modèle uniquement. Aucun modèle garanti ni crédit débité.",error:"Transfert impossible."},
 zh:{open:"使用此模型规划",label:"描述您的项目",send:"将方案转到工作室",notice:"仅为模型偏好。不保证模型可用，不扣除点数。",error:"无法转移方案。"}
} as const;
export function ModelOptionBrief({name,category,locale,expanded=false}:{name:string;category:string;locale:ModelLocale;expanded?:boolean}){
 const c=copy[locale],router=useRouter(),[prompt,setPrompt]=useState(""),[error,setError]=useState(false);
 function transfer(){
  if(!prompt.trim()||!HOME_BRIEF_MODES.some(m=>m.id===category))return;
  const brief="Planning only. Requested model preference: "+name+". Verify model availability, capabilities and price before offering a separately approved production. Do not submit a paid job or silently substitute another model. Project brief: "+prompt.trim();
  if(brief.length>2000)return;
  try{sessionStorage.setItem(HOME_BRIEF_KEY,JSON.stringify({category,prompt:brief,created:Date.now()}));router.push(homeBriefDestination(category));}catch{setError(true)}
 }
 return <details open={expanded||undefined} style={{marginTop:12}}><summary>{c.open}</summary><label style={{display:"grid",gap:6,marginTop:8}}>{c.label}<textarea rows={3} maxLength={1500} value={prompt} onChange={e=>{setPrompt(e.target.value);setError(false)}} style={{width:"100%",minWidth:0,background:"var(--cr-bg)",color:"var(--cr-text)",border:"1px solid var(--cr-line)",borderRadius:8,padding:10}}/></label><p style={{fontSize:12}}>{c.notice}</p><button type="button" className="cr-action" disabled={!prompt.trim()} onClick={transfer}>{c.send}</button>{error&&<p role="alert">{c.error}</p>}</details>
}
