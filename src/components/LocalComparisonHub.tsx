import type {Metadata} from "next";
import {Header} from "@/components/Header";
import {hubLocales,hubCopy,hubEntries,hubPath,hubLanguages,hubLanguageNames,hubOrigin,hubCategoryLinks,type HubLocale} from "@/lib/comparison-hub";
export function hubMetadata(locale:HubLocale):Metadata{
 const [heading,description]=hubCopy[locale],title=heading+" | Crelavo",canonical=hubOrigin+hubPath(locale);
 return {title,description,alternates:{canonical,languages:hubLanguages},robots:{index:true,follow:true},openGraph:{title,description,url:canonical,type:"website"}};
}
export function HubLanguageNav({locale}:{locale:HubLocale}){
 return <nav aria-label={hubCopy[locale][7]} style={{display:"flex",gap:12,flexWrap:"wrap",marginBlock:16}}>{hubLocales.map(l=><a key={l} href={hubPath(l)} hrefLang={l} lang={l} aria-current={locale===l?"page":undefined}>{hubLanguageNames[l]}</a>)}</nav>;
}
export function LocalComparisonHub({locale}:{locale:HubLocale}){
 const [heading,description,...labels]=hubCopy[locale],entries=hubEntries(locale),links=hubCategoryLinks(locale),canonical=hubOrigin+hubPath(locale);
 // Only visible links are included in the structured list, in rendered order.
 const groups=([0,1,2,3] as const).map(g=>({label:labels[g],entries:entries.filter(e=>e.group===g)}));
 const schema={"@context":"https://schema.org","@type":"CollectionPage",name:heading,description,url:canonical,inLanguage:locale,mainEntity:{"@type":"ItemList",itemListElement:groups.flatMap(g=>g.entries).map((e,i)=>({"@type":"ListItem",position:i+1,name:e.title,url:hubOrigin+e.path}))}};
 return <><Header hideLanguageLinks languageOverride={locale}/><main lang={locale} dir={locale==="ar"?"rtl":"ltr"} className="container section">
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
 <HubLanguageNav locale={locale}/>
 <section className="production-hero-card"><h1>{heading}</h1><p>{description}</p><div style={{display:"flex",flexWrap:"wrap",gap:12,marginTop:16}}><a href={links.business} className="btn secondary">{labels[6]}</a><a href={links.space} className="btn secondary">{labels[7]}</a></div></section>
 {groups.map(g=><section key={g.label} className="card admin-wide-card" style={{marginTop:18}}><h2>{g.label}</h2><div className="admin-category-grid">{g.entries.map(e=><a className="card admin-category-card" key={e.slug} href={e.path}><h3>{e.group===3?e.title:e.title+" / Crelavo"}</h3><p>{e.description}</p></a>)}</div></section>)}
 </main></>;
}
