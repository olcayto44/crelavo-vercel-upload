import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {Header} from "@/components/Header";
import {businessPath} from "@/lib/business-locales";
import {stagingPath} from "@/lib/staging-public";
import {expansionPath,expansionLocales,type ExpansionLocale} from "@/lib/category-expansion-copy";
import {comparisonUi,comparisonPath,comparisonAlternates,getLocalComparison,targetComparisonSlugs,type ComparisonLocale} from "@/lib/localized-category-comparisons";
const origin="https://www.crelavo.com";
export function localComparisonMetadata(locale:ComparisonLocale,slug:string):Metadata {
 const page=getLocalComparison(locale,slug);if(!page)return {robots:{index:false,follow:false}};
 const ui=comparisonUi[locale];const title=page.name+" "+ui.vs;const description=page.name+": "+page.focus+". "+ui.desc;
 const canonical=origin+comparisonPath(locale,slug);const languages=page.approved?comparisonAlternates(slug):undefined;
 return {title,description,alternates:{canonical,...(languages?{languages:Object.fromEntries(Object.entries(languages).map(([key,path])=>[key,origin+path]))}:{})},robots:{index:page.approved,follow:page.approved},openGraph:{title,description,url:canonical,type:"website"}};
}
export function LocalCategoryComparison({locale,slug}:{locale:ComparisonLocale;slug:string}){
 const p=getLocalComparison(locale,slug);if(!p)notFound();const t=comparisonUi[locale];const fit=p.space?t.spaceFit:t.bizFit;const limit=p.space?t.spaceLimit:t.bizLimit;
 const canonical=origin+comparisonPath(locale,slug);const expanded=expansionLocales.includes(locale as string as ExpansionLocale);const cta=expanded?expansionPath(locale as string as ExpansionLocale,p.space?"space":"business"):p.space?stagingPath(locale as Parameters<typeof stagingPath>[0]):businessPath(locale as Parameters<typeof businessPath>[0]);
 const faq=[[t.question,p.body+" "+fit],[t.question2,limit]];
 const schema={"@context":"https://schema.org","@type":"WebPage",name:p.name+" "+t.vs,description:p.focus,url:canonical,inLanguage:locale,isPartOf:{"@type":"WebSite",name:"Crelavo",url:origin}};
 const related=targetComparisonSlugs.filter(s=>s!==slug).map(s=>({slug:s,page:getLocalComparison(locale,s)})).filter(x=>x.page?.space===p.space&&x.page?.approved===true).slice(0,5);
 return <><Header languageOverride={expanded?"en":locale as Parameters<typeof stagingPath>[0]}/><main lang={locale} dir={locale==="ar"?"rtl":"ltr"} className="container section service-page-detail"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
 {!p.approved&&<p role="status">{t.draft}</p>}
 {p.approved&&<nav aria-label={t.related} style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:16}}>{Object.entries(comparisonAlternates(slug)??{}).filter(([language])=>language!=="x-default").map(([language,path])=><a key={language} href={path} hrefLang={language} lang={language} aria-current={locale===language?"page":undefined}>{({en:"English",tr:"Türkçe",de:"Deutsch",fr:"Français",es:"Español",zh:"中文",ar:"العربية",nl:"Nederlands",it:"Italiano",el:"Ελληνικά",ro:"Română",az:"Azərbaycanca"} as Record<string,string>)[language]??language}</a>)}</nav>}
 <section className="production-hero-card service-hero-card"><h1>{p.name} {t.vs}</h1><p>{p.focus}</p><p>{fit}</p><a className="btn" href={cta}>{p.space?t.spaceCta:t.bizCta}</a></section>
 <article className="card service-seo-article" style={{marginTop:18,padding:24}}><h2>{t.scope}: {p.name}</h2><p>{p.body}</p>{p.check&&p.check!==p.body&&<><h2>{t.test}</h2><p>{p.check}</p></>}
 <h2>{t.comparison}</h2><div style={{overflowX:"auto"}}><table className="admin-table"><thead><tr><th>{p.name}</th><th>Crelavo</th></tr></thead><tbody><tr><td>{p.focus}</td><td>{fit}</td></tr></tbody></table></div><p>{limit}</p>
 {p.source&&<p><a href={p.source} rel="noopener noreferrer">{p.name} — {t.official}</a></p>}<p><a href={comparisonPath("en",slug)} hrefLang="en">{t.english}</a></p></article>
 <section className="card" style={{padding:24,marginTop:18}}><h2>{t.faq}</h2>{faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
 {related.length>0&&<section className="card" style={{padding:24,marginTop:18}}><h2>{t.related}</h2><ul>{related.map(x=><li key={x.slug}><a href={comparisonPath(locale,x.slug)}>{x.page!.name} {t.vs}</a></li>)}</ul></section>}
 </main></>;
}
