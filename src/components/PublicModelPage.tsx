import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import styles from "./PublicModelPage.module.css";
import {Header} from "@/components/Header";
import {getPublicModel,publicModels,modelText,modelDetails,modelLocales,modelPath,modelLanguageTags,modelAlternates,type ModelLocale} from "@/lib/public-model-routes";
const origin="https://www.crelavo.com";
export function publicModelMetadata(locale:ModelLocale,id?:string):Metadata{
 const item=id?getPublicModel(id):undefined;if(id&&!item)return {title:"404 | Crelavo",robots:{index:false,follow:false}};
 const t=modelText[locale],title=(item?item.name+" — "+t[item.category]:t.catalog)+" | Crelavo",description=item?(item.name+" · "+(item.category==="video"?item.format:t.avatar)+". "+(item.credits===null?t.draft:t.limited)):t.intro;
 const canonical=origin+modelPath(locale,id),languages=Object.fromEntries(Object.entries(modelAlternates(id)).map(([key,value])=>[key,origin+value]));
 return {title:{absolute:title},description,alternates:{canonical,languages},openGraph:{title,description,url:canonical,type:"website"},robots:{index:true,follow:true}};
}
export function PublicModelPage({locale,id}:{locale:ModelLocale;id?:string}){
 const item=id?getPublicModel(id):undefined;if(id&&!item)notFound();const t=modelText[locale],d=modelDetails[locale],url=origin+modelPath(locale,id),i=publicModels.findIndex(m=>m.id===id),studio=item?.category==="avatar"?"/dashboard/studio/avatar":"/dashboard/studio/video";
 const tiles=(items:typeof publicModels[number][])=>items.map(m=><Link className={styles.tile} key={m.id} href={modelPath(locale,m.id)}><div className={styles.tileTop}><span className={styles.monogram}>{m.name.slice(0,2).toUpperCase()}</span><small>{m.maker}</small></div><h3>{m.name}</h3><p>{d.lead[publicModels.findIndex(x=>x.id===m.id)]}</p><div className={styles.spec}>{m.category==="video"?m.format:t.avatar}</div>{m.credits!==null&&<strong>{m.credits.toLocaleString(locale)} {d.credits}</strong>}<span className={styles.explore}>{t.studio==="Studio öffnen"?"Details":locale==="tr"?"Modeli incele":locale==="zh"?"查看模型":locale==="fr"?"Voir le modèle":"Explore model"} →</span></Link>);
 return <><Header languageOverride={locale}/><main data-model-page={id||"catalog"} className={styles.main}>
 <div className={styles.crumb}><nav aria-label="Breadcrumb"><Link href="/">{t.home}</Link><span>/</span><Link href={modelPath(locale)}>{t.all}</Link>{item&&<span>/ {item.name}</span>}</nav><nav className={styles.languages} aria-label="Language">{modelLocales.map(l=><Link key={l} href={modelPath(l,id)} hrefLang={modelLanguageTags[l]} lang={modelLanguageTags[l]} aria-current={l===locale?"page":undefined}>{l.toUpperCase()}</Link>)}</nav></div>
 <section className={styles.hero}><div><span className={styles.eyebrow}>CRELAVO / {item?.maker||"STUDIO"}</span><h1>{item?item.name:t.catalog}</h1><p>{item?d.lead[i]:t.intro}</p><div className={styles.actions}><Link className={styles.primary} href={item?studio:"/dashboard/studio"}>{item?d.quote:t.studio} <span aria-hidden="true">→</span></Link>{item&&<Link className={styles.secondary} href={modelPath(locale)}>{d.next}</Link>}</div></div>
 {item?<div className={styles.summary}><span className={styles.eyebrow}>{d.format}</span><h2>{item.category==="video"?item.format:t.avatar}</h2>{item.credits!==null&&<div className={styles.cost}><strong>{item.credits.toLocaleString(locale)}</strong><span>{t.credits}</span></div>}<p>{item.credits===null?t.draft:t.limited}</p></div>:<div className={styles.summary}><span className={styles.eyebrow}>CRELAVO STUDIO</span><div className={styles.stat}>4</div><h2>{t.catalog}</h2><p>{t.limited}</p></div>}</section>
 {item&&<section className={styles.detailGrid}><div className={styles.sectionCard}><h2>{d.useCases}</h2><p>{d.cases[i]}</p><h2>{d.limits}</h2><p>{item.credits===null?t.draft:t.limited}</p></div><div className={styles.sectionCard}><h2>{d.workflow}</h2><ol>{d.steps.map(s=><li key={s}>{s}</li>)}</ol></div></section>}
 <section className={styles.related}><h2>{item?d.next:t.catalog}</h2><div className={styles.grid}>{tiles(publicModels.filter(m=>m.id!==id))}</div></section>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@type":"WebPage","name":item?.name||t.catalog,"url":url,"inLanguage":modelLanguageTags[locale]}).replace(/</g,"\\u003c")}}/>
 </main></>;
}
