import type {Metadata} from "next";
import Link from "next/link";
import {notFound} from "next/navigation";
import {Header} from "@/components/Header";
import {getPublicModel,publicModels,modelText,modelLocales,modelPath,modelLanguageTags,modelAlternates,type ModelLocale} from "@/lib/public-model-routes";
const origin="https://www.crelavo.com";
export function publicModelMetadata(locale:ModelLocale,id?:string):Metadata{
 const item=id?getPublicModel(id):undefined;if(id&&!item)return {title:"404 | Crelavo",robots:{index:false,follow:false}};
 const t=modelText[locale],title=(item?item.name+" — "+t[item.category]:t.catalog)+" | Crelavo",description=item?(item.name+" · "+(item.category==="video"?item.format:t.avatar)+". "+(item.credits===null?t.draft:t.limited)):t.intro;
 const canonical=origin+modelPath(locale,id),languages=Object.fromEntries(Object.entries(modelAlternates(id)).map(([key,value])=>[key,origin+value]));
 return {title:{absolute:title},description,alternates:{canonical,languages},openGraph:{title,description,url:canonical,type:"website"},robots:{index:true,follow:true}};
}
export function PublicModelPage({locale,id}:{locale:ModelLocale;id?:string}){
 const item=id?getPublicModel(id):undefined;if(id&&!item)notFound();const t=modelText[locale],url=origin+modelPath(locale,id);
 return <><Header languageOverride={locale}/><main data-model-page={id||"catalog"} style={{maxWidth:1140,margin:"0 auto",padding:"64px 24px",minHeight:"65vh"}}>
 <nav aria-label="Breadcrumb" style={{display:"flex",gap:12,flexWrap:"wrap"}}><Link href="/">{t.home}</Link><span aria-hidden="true">/</span><Link href={modelPath(locale)}>{t.all}</Link>{item&&<span>{item.name}</span>}</nav>
 <nav aria-label="Language" style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:20}}>{modelLocales.map(l=><Link key={l} href={modelPath(l,id)} hrefLang={modelLanguageTags[l]} lang={modelLanguageTags[l]} aria-current={l===locale?"page":undefined}>{l.toUpperCase()}</Link>)}</nav>
 <section style={{padding:"36px 0"}}><h1 style={{fontSize:"clamp(2rem,5vw,4rem)",margin:"0 0 20px"}}>{item?item.name:t.catalog}</h1><p style={{maxWidth:800,color:"var(--muted)",fontSize:"1.1rem"}}>{item?t[item.category]:t.intro}</p>
 {item&&<div className="card" style={{padding:24,marginTop:24}}><h2>{t.format}</h2><p>{item.category==="video"?item.format:t.avatar}</p>{item.credits!==null&&<p><strong>{item.credits.toLocaleString()} {t.credits}</strong></p>}<p>{item.credits===null?t.draft:t.limited}</p><Link className="button primary" href={item.category==="avatar"?"/dashboard/studio/avatar":"/dashboard/studio/video"}>{t.studio}</Link></div>}</section>
 <h2>{item?t.other:t.catalog}</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:16}}>{publicModels.filter(m=>m.id!==id).map(m=><Link className="card" key={m.id} href={modelPath(locale,m.id)} style={{padding:24,display:"grid",gap:8,textDecoration:"none"}}><small>{m.maker}</small><h3>{m.name}</h3><p>{t[m.category]}</p><small>{m.category==="video"?m.format:t.draft}</small></Link>)}</div>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@type":"WebPage","name":item?.name||t.catalog,"url":url,"inLanguage":modelLanguageTags[locale]}).replace(/</g,"\\u003c")}}/>
 </main></>;
}
