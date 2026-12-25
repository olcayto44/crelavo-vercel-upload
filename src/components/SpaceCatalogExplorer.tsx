"use client";
import {useId,useState} from "react";
import {getSpaceAreas,resolveSpaceSelection,spaceGroups} from "@/lib/space-design-options";
import {spaceCatalogLabel,type CatalogLocale} from "@/lib/space-design-catalog-labels";
import css from "./SpaceCatalogExplorer.module.css";
export function SpaceCatalogExplorer({lang}:{lang:CatalogLocale}){
 const label=(id:string)=>spaceCatalogLabel(lang,id);
 const [selection,setSelection]=useState(()=>resolveSpaceSelection());
 const category=spaceGroups.find(g=>g.id===selection.group)??spaceGroups[0];
 const prefix=useId();
 const href="/dashboard/real-estate?"+new URLSearchParams({lang,property:selection.property,area:selection.area}).toString();
 return <section className={css.explorer} aria-labelledby={prefix+"-heading"}>
  <h2 id={prefix+"-heading"}>{label("Choose your space")}</h2>
  <p className={css.hint}>{label("No account needed to explore options.")}</p>
  <div role="group" aria-label={label("Space category")} className={css.categories}>
   {spaceGroups.map(g=><button key={g.id} type="button" aria-pressed={g.id===selection.group} onClick={()=>setSelection(resolveSpaceSelection(g.types[0]))} className={css.category}>
    <span>{label(g.en)}</span><small>{g.types.slice(0,3).map(label).join(" · ")}</small>
   </button>)}
  </div>
  <div className={css.fields}>
   <label htmlFor={prefix+"-property"}>{label("Space type")}
    <select id={prefix+"-property"} value={selection.property} onChange={e=>setSelection(resolveSpaceSelection(e.target.value))}>
     {category.types.map(type=><option key={type} value={type}>{label(type)}</option>)}
    </select>
   </label>
   <label htmlFor={prefix+"-area"}>{label("Area")}
    <select id={prefix+"-area"} value={selection.area} onChange={e=>setSelection(resolveSpaceSelection(selection.property,e.target.value))}>
     {getSpaceAreas(selection.property).map(area=><option key={area} value={area}>{label(area)}</option>)}
    </select>
   </label>
  </div>
  <div className={css.footer}>
   <div aria-live="polite"><strong>{label(selection.property)} · {label(selection.area)}</strong><small>{label("Concepts are visual suggestions, not measured plans.")}</small></div>
   <a className="btn" href={href}>{label("Open studio with selection")}</a>
  </div>
 </section>
}
