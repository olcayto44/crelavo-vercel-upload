"use client";
import {useId,useState} from "react";
import {getSpaceAreas,resolveSpaceSelection,spaceGroups,spaceStyles,spacePurposes} from "@/lib/space-design-options";
import {spaceCatalogLabel,type CatalogLocale} from "@/lib/space-design-catalog-labels";
import {spacePageCopy} from "@/lib/space-design-page-copy";
import {resolveSpaceConfiguration,spaceStudioHref,spaceStudioPreviewHref} from "@/lib/space-design-public-config";
import {studioText} from "@/lib/space-studio-copy";
import {findRoomExample,roomExampleText} from "@/lib/space-design-room-examples";
import {levels} from "@/lib/staging-levels";
import css from "./SpaceCatalogExplorer.module.css";
const purposeLabels={concept:"Personal or business design",sale:"For sale",rent:"For rent"} as const;
export function SpaceCatalogExplorer({lang}:{lang:CatalogLocale}){
 const label=(id:string)=>spaceCatalogLabel(lang,id),copy=spacePageCopy[lang];
 const [choice,setChoice]=useState(()=>resolveSpaceConfiguration());
 const category=spaceGroups.find(g=>g.id===choice.group)??spaceGroups[0],prefix=useId();
 const selectSpace=(property:string,area?:string)=>setChoice(prev=>({...prev,...resolveSpaceSelection(property,area)}));
 const roomSample=findRoomExample(lang,choice.property,choice.area);
 const currentLevel=Math.max(0,levels.findIndex(v=>v.id===choice.level));
 return <section id="space-config" className={css.explorer} aria-labelledby={prefix+"-heading"}>
  <div className={css.sectionHeading}><h2 id={prefix+"-heading"}>{label("Choose your space")}</h2><p>{copy.categories}</p></div>
  <div role="group" aria-label={label("Space category")} className={css.categories}>
   {spaceGroups.map(g=><button key={g.id} type="button" aria-pressed={g.id===choice.group} onClick={()=>selectSpace(g.types[0])} className={css.category}>
    <div className={css.categoryPhoto}><img src={"/space-design/"+g.id+".webp"} alt="" width={438} height={438} loading="lazy"/><span className={css.check} aria-hidden="true">✓</span></div>
    <div className={css.categoryText}><strong>{label(g.en)}</strong><small>{g.types.slice(0,3).map(label).join(" · ")}</small></div>
   </button>)}
  </div>
  <div className={css.fields}>
   <label htmlFor={prefix+"-property"}>{label("Space type")}<select id={prefix+"-property"} value={choice.property} onChange={e=>selectSpace(e.target.value)}>{category.types.map(type=><option key={type} value={type}>{label(type)}</option>)}</select></label>
   <label htmlFor={prefix+"-area"}>{roomExampleText(lang,"area")}<select id={prefix+"-area"} value={choice.area} onChange={e=>selectSpace(choice.property,e.target.value)}>{getSpaceAreas(choice.property).map(area=><option key={area} value={area}>{label(area)}</option>)}</select></label>
   <label htmlFor={prefix+"-style"}>{copy.style}<select id={prefix+"-style"} value={choice.style} onChange={e=>{const style=spaceStyles.find(v=>v===e.target.value);if(style)setChoice(p=>({...p,style}))}}>{spaceStyles.map(style=><option key={style} value={style}>{label(style)}</option>)}</select></label>
   <label htmlFor={prefix+"-purpose"}>{copy.purpose}<select id={prefix+"-purpose"} value={choice.purpose} onChange={e=>{const purpose=spacePurposes.find(v=>v===e.target.value);if(purpose)setChoice(p=>({...p,purpose}))}}>{spacePurposes.map(p=><option key={p} value={p}>{label(purposeLabels[p])}</option>)}</select></label>
  </div>
  <div className={css.budgetSection}>
   <div className={css.sectionHeading}><h2 id={prefix+"-budgets"}>{copy.budgets}</h2><p>{copy.budgetIntro}</p></div>
   <div className={css.budgetGrid} role="group" aria-labelledby={prefix+"-budgets"}>
    {levels.map((level,i)=><button type="button" key={level.id} className={css.budget} aria-pressed={level.id===choice.level} onClick={()=>setChoice(p=>({...p,level:level.id}))}>
     <div className={css.budgetPhoto}><img src={"/space-design/"+level.id+".webp"} alt={copy.budgetNames[i]} decoding="async" width={764} height={508} loading="lazy"/><span className={css.check} aria-hidden="true">✓</span></div>
     <div className={css.categoryText}><strong>{copy.budgetNames[i]}</strong><small>{copy.budgetDetails[i]}</small></div>
    </button>)}
   </div>
   <p className={css.disclaimer}>{copy.disclaimer} {roomExampleText(lang,"budget")}</p>
  </div>
  <div className={css.summary}>
   <div className={css.summaryPhoto}><img src={roomSample?.after??("/space-design/"+category.id+".webp")} alt="" width={438} height={438} loading="lazy"/></div>
   <div className={css.summaryText} aria-live="polite"><small>{copy.selection}</small><strong>{label(choice.property)} · {label(choice.area)}</strong><p>{label(choice.style)} · {copy.budgetNames[currentLevel]} · {label(purposeLabels[choice.purpose])}</p><small>{roomExampleText(lang,roomSample?"sample":"fallback")}</small><small>{copy.budgetDetails[currentLevel]}</small></div>
   <div className={css.action}><a className={css.primary} href={spaceStudioPreviewHref(lang,choice)}>{studioText(lang,"previewLink")} <span aria-hidden="true">→</span></a><a className={css.previewLink} href={spaceStudioHref(lang,choice)}>{copy.continue}</a><small>{copy.loginNote}</small></div>
  </div>
 </section>
}

