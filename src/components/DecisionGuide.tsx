import {marketGuide} from "@/lib/market-comparison-guides";
import {getLocalComparison} from "@/lib/localized-category-comparisons";
import {hubPath,hubCopy,hubCategoryLinks} from "@/lib/comparison-hub";
import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {Header} from "@/components/Header";
import {guideAlternates,guideLabels,guidePath,guideLocales,getDecisionGuide,type GuideLocale} from "@/lib/decision-guides";
import {workflowCopy} from "@/lib/comparison-workflows";
import {workflowDestination} from "@/lib/comparison-workflow-routes";
import {getAlternativePage} from "@/lib/all-alternative-pages";
const origin="https://www.crelavo.com";
const names:Record<GuideLocale,string>={en:"English",tr:"Türkçe",de:"Deutsch",fr:"Français",es:"Español",zh:"中文",ar:"العربية",nl:"Nederlands",it:"Italiano",el:"Ελληνικά",ro:"Română",az:"Azərbaycanca"};
export function decisionGuideMetadata(locale:GuideLocale,slug:string):Metadata{
 const g=getDecisionGuide(locale,slug);if(!g)return {robots:{index:false,follow:false}};
 const canonical=origin+guidePath(locale,slug);
 const description=g.body.length>155?g.body.slice(0,152).replace(/\s+\S*$/u,"")+"…":g.body;
 const languages=Object.fromEntries(Object.entries(guideAlternates(slug)!).map(([tag,path])=>[tag,origin+path]));
 return {title:g.title,description,alternates:{canonical,languages},robots:{index:true,follow:true},openGraph:{title:g.title,description,url:canonical,type:"article"}};
}
export function DecisionGuide({locale,slug}:{locale:GuideLocale;slug:string}){
 const g=getDecisionGuide(locale,slug);if(!g)notFound();
 const [,check,related,other,language]=guideLabels[locale],w=workflowCopy(locale,g.workflow),d=workflowDestination(locale,g.workflow);
 const market=marketGuide(locale,slug),categoryLinks=hubCategoryLinks(locale);
 const canonical=origin+guidePath(locale,slug);
 const article={"@type":"Article",headline:g.title,description:g.body,inLanguage:locale,url:canonical,mainEntityOfPage:canonical,publisher:{"@type":"Organization",name:"Crelavo",url:origin}};
 const schema={"@context":"https://schema.org","@graph":[article,...(market?[{"@type":"FAQPage","@id":canonical+"#faq",mainEntity:[{"@type":"Question",name:market.question,acceptedAnswer:{"@type":"Answer",text:market.answer}}]}]:[])]};
 return <><Header hideLanguageLinks languageOverride={locale}/><main lang={locale} dir={locale==="ar"?"rtl":"ltr"} className="container section service-page-detail">
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/>
 <p><a href={hubPath(locale)}>{hubCopy[locale][6]} ←</a></p>
 <nav aria-label={language} style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:16}}>{guideLocales.map(l=><a key={l} href={guidePath(l,slug)} hrefLang={l} lang={l} aria-current={locale===l?"page":undefined}>{names[l]}</a>)}</nav>
 <section className="production-hero-card service-hero-card"><h1>{g.title}</h1><p>{g.body}</p>{market?<a className="btn" href={market.kind==="space"?categoryLinks.space:categoryLinks.business}>{hubCopy[locale][market.kind==="space"?9:8]}</a>:d&&w&&<a className="btn" href={d.path} hrefLang={d.locale}>{w.label}</a>}</section>
 <article className="card service-seo-article" style={{marginTop:18,padding:24}}><h2>{check}</h2><p>{g.check}</p>{!market&&w&&<p>{w.cost}</p>}{market&&<><h2>{market.question}</h2><p>{market.answer}</p></>}</article>
 <section className="card" style={{marginTop:18,padding:24}}><h2>{related}</h2><ul>{g.comparisons.map(s=>{const en=getAlternativePage(s),local=locale==="en"?undefined:getLocalComparison(locale,s);if(!en||locale!=="en"&&!local?.approved)return null;return <li key={s}><a href={guidePath(locale,s)}>{local?.name??en.competitor}</a>{market&&<p>{local?.focus??en.competitorFit}</p>}</li>})}</ul></section>
 <section className="card" style={{marginTop:18,padding:24}}><h2>{other}</h2><ul>{g.related.map(s=><li key={s}><a href={guidePath(locale,s)}>{getDecisionGuide(locale,s)?.title}</a></li>)}</ul></section>
 </main></>;
}

