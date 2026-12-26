import {Header} from "./Header";
import {StagingDemo} from "./StagingDemo";
import {SpaceCatalogExplorer} from "./SpaceCatalogExplorer";
import {spacePageCopy} from "@/lib/space-design-page-copy";
import css from "./StagingPublic.module.css";
import {stagingCopy,stagingTags,stagingLanguages,stagingPath,type StagingLocale} from "@/lib/staging-public";
import {supportedLanguages} from "@/lib/i18n";
export function stagingMeta(lang:StagingLocale){
 const [title,description]=stagingCopy[lang],canonical=stagingLanguages[stagingTags[lang]];
 const seoTitle=lang==="en"?"AI Space & Interior Design for Homes and Businesses | Crelavo":lang==="tr"?"Yapay Zekâ Mekân, Ev ve İş Yeri Tasarımı | Crelavo":title;
 return {title:seoTitle,description,alternates:{canonical,languages:stagingLanguages},openGraph:{title,description,url:canonical,type:"website" as const,siteName:"Crelavo",locale:stagingTags[lang].replace("-","_"),images:[{url:"https://www.crelavo.com/staging-sample.webp",alt:title}]},twitter:{card:"summary_large_image" as const,title,description,images:["https://www.crelavo.com/staging-sample.webp"]}}
}
export function StagingPublic({lang}:{lang:StagingLocale}){
 const [title,desc,before,after,,label,help]=stagingCopy[lang];
 const copy=spacePageCopy[lang],canonical=stagingLanguages[stagingTags[lang]];
 const structured={"@context":"https://schema.org","@type":"WebPage","@id":canonical+"#webpage",url:canonical,name:title,description:desc,inLanguage:stagingTags[lang],isPartOf:{"@type":"WebSite",name:"Crelavo",url:"https://www.crelavo.com"},about:{"@type":"Thing",name:title,description:help},primaryImageOfPage:{"@type":"ImageObject",url:"https://www.crelavo.com/staging-sample.webp"}};
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,"\\u003c")}}/><Header languageOverride={lang} hideLanguageLinks/><main className={css.page} lang={lang} dir={lang==="ar"?"rtl":"ltr"}>
  <nav aria-label={lang==="tr"?"Dil seçenekleri":"Language"} className={css.languages}>{supportedLanguages.map(l=><a key={l.code} lang={l.code} href={stagingPath(l.code)} aria-current={lang===l.code?"page":undefined}>{l.label}</a>)}</nav>
  <section className={css.hero}>
   <div className={css.heroText}><h1>{title}</h1><p>{desc}</p><a className={css.heroAction} href="#space-config">{copy.explore}<span aria-hidden="true">↓</span></a><p className={css.status}>{label}</p></div>
   <div className={css.heroImage}><StagingDemo before={before} after={after} label={copy.compare} caption={copy.demo}/></div>
  </section>
  <SpaceCatalogExplorer lang={lang}/>
  <section className={css.faq}><h2>{copy.faq}</h2><div className={css.questions}>{copy.qa.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  {(lang==="en"||lang==="tr")&&<a className={css.guide} href="/blog/ai-space-design-virtual-staging-guide">{lang==="tr"?"Mekân tasarımı rehberini okuyun (İngilizce)":"Read the space design and virtual staging guide"} →</a>}</section>
 </main></>
}
