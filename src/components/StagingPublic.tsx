import {studioText} from "@/lib/space-studio-copy";
import {Header} from "./Header";
import {StagingDemo} from "./StagingDemo";
import {SpaceDesignExamples} from "./SpaceDesignExamples";
import {roomExampleIds,roomExample,roomExampleText} from "@/lib/space-design-room-examples";
import {spaceExampleIds,spaceExample,spaceExampleText} from "@/lib/space-design-examples";
import SpaceDesignPackages from "./SpaceDesignPackages";
import {SpaceCatalogExplorer} from "./SpaceCatalogExplorer";
import {spacePageCopy} from "@/lib/space-design-page-copy";
import css from "./StagingPublic.module.css";
import {stagingCopy,stagingTags,stagingLanguages,stagingPath,type StagingLocale} from "@/lib/staging-public";
import {resolveSpaceConfiguration,spaceStudioPreviewHref} from "@/lib/space-design-public-config";
export function stagingMeta(lang:StagingLocale){
 const [title,baseDescription]=stagingCopy[lang],canonical=stagingLanguages[stagingTags[lang]];
 const description=lang==="en"?"Explore furnishing concepts across four budget levels for homes, offices, retail stores, restaurants, salons and classrooms in the Crelavo preview.":baseDescription;
 const seoTitles:Record<StagingLocale,string>={en:"AI Space Design & Virtual Staging for Homes & Commercial Spaces",tr:"Yapay Zekâ Mekân, Ev ve İş Yeri Tasarımı",de:"KI-Raumgestaltung für Zuhause und Gewerbe",fr:"Aménagement intérieur IA pour maisons et commerces",es:"Diseño de interiores con IA para casas y negocios",ar:"تصميم المنازل والأعمال بالذكاء الاصطناعي",zh:"AI 室内与商业空间设计"};
 const seoTitle=seoTitles[lang]+" | Crelavo";
 return {title:seoTitle,description,robots:{index:true,follow:true,googleBot:{"max-image-preview":"large" as const,"max-snippet":-1}},alternates:{canonical,languages:stagingLanguages},openGraph:{title,description,url:canonical,type:"website" as const,siteName:"Crelavo",locale:stagingTags[lang].replace("-","_"),images:[{url:"https://www.crelavo.com/space-design/residential.webp",alt:spaceExample(lang,"residential").title}]},twitter:{card:"summary_large_image" as const,title,description,images:["https://www.crelavo.com/space-design/residential.webp"]}}
}
export function StagingPublic({lang}:{lang:StagingLocale}){
 const [title,desc,before,after,,label,help]=stagingCopy[lang];
 const copy=spacePageCopy[lang],canonical=stagingLanguages[stagingTags[lang]];
 const structured={"@context":"https://schema.org","@type":"WebPage","@id":canonical+"#webpage",url:canonical,name:title,description:desc,inLanguage:stagingTags[lang],isPartOf:{"@type":"WebSite",name:"Crelavo",url:"https://www.crelavo.com"},about:{"@type":"Thing",name:title,description:help},primaryImageOfPage:{"@type":"ImageObject",url:"https://www.crelavo.com/space-design/residential.webp",caption:spaceExample(lang,"residential").title},hasPart:[...spaceExampleIds.map(id=>({anchor:"space-"+id,example:spaceExample(lang,id)})),...roomExampleIds.map(id=>({anchor:"room-example-"+id,example:roomExample(lang,id)}))].map(({anchor,example})=>{return {"@type":"WebPageElement","@id":canonical+"#"+anchor,name:example.title,description:example.description,image:(["before","after"] as const).map(phase=>({"@type":"ImageObject",contentUrl:"https://www.crelavo.com"+example[phase],caption:example.title+" — "+(anchor.startsWith("room-example-")&&phase==="before"?roomExampleText(lang,"unfurnished"):spaceExampleText(lang,phase))}))}})};
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify([structured,{"@context":"https://schema.org","@type":"FAQPage","mainEntity":copy.qa.map(([question,answer])=>({"@type":"Question",name:question,acceptedAnswer:{"@type":"Answer",text:answer}}))},{"@context":"https://schema.org","@type":"SoftwareApplication",name:title,description:desc,url:canonical,applicationCategory:"DesignApplication",operatingSystem:"Web browser",inLanguage:stagingTags[lang]}]).replace(/</g,"\\u003c")}}/><Header languageOverride={lang} hideLanguageLinks spaceDesignMode/><main className={css.page} lang={lang} dir={lang==="ar"?"rtl":"ltr"}>
  <section className={css.hero}>
   <div className={css.heroText}><h1>{title}</h1><p>{desc}</p><div className={css.heroActions}><a className={css.heroAction} href={spaceStudioPreviewHref(lang,resolveSpaceConfiguration())}>{studioText(lang,"previewLink")} <span aria-hidden="true">→</span></a><a className={css.secondaryAction} href="#space-config">{copy.explore} <span aria-hidden="true">↓</span></a></div><p className={css.status}>{label}</p><div className={css.heroLinks}><a className={css.guide} href="#room-examples">{roomExampleText(lang,"title")} →</a><a className={css.guide} href="#space-packages">{studioText(lang,"packages")} →</a></div></div>
   <div className={css.heroImage}><StagingDemo before={before} after={after} label={copy.compare} caption={copy.demo} beforeSrc={spaceExample(lang,"residential").before} afterSrc={spaceExample(lang,"residential").after} beforeAlt={spaceExample(lang,"residential").title+" — "+spaceExampleText(lang,"before")} afterAlt={spaceExample(lang,"residential").title+" — "+spaceExampleText(lang,"after")}/></div>
  </section>
  {lang==="en"&&<section className={css.faq}><h2>Explore space design by industry</h2><div className={css.questions}>{[["restaurant-cafe","AI Restaurant & Cafe Interior Design"],["retail-store","AI Retail Store Layout & Interior Design"],["office","AI Office Space Design Tool"],["virtual-staging","AI Virtual Staging for Residential & Commercial Spaces"],["apartment","AI Apartment Interior Design"],["villa","AI Villa Interior Design"],["living-room","AI Living Room Design"],["bedroom","AI Bedroom Interior Design"],["kitchen","AI Kitchen Design Concepts"],["clothing-store","AI Clothing Store Interior Design"],["supermarket","AI Supermarket Interior Layout Concepts"],["showroom","AI Showroom Interior Design"],["beauty-salon","AI Beauty Salon Interior Design"],["hotel","AI Hotel Interior Design"],["factory","AI Factory Space Visualization"],["warehouse","AI Warehouse Space Visualization"],["school","AI Classroom Interior Design"],["clinic","AI Clinic Interior Design"],["garden","AI Garden Design Concepts"],["terrace","AI Terrace Design Concepts"]].map(([slug,label])=><p key={slug}><a className={css.guide} href={"/ai-space-design/"+slug}>{label} →</a></p>)}</div></section>}
  <SpaceCatalogExplorer lang={lang}/>
  <SpaceDesignExamples lang={lang}/>
  <SpaceDesignPackages lang={lang}/>
  <section className={css.faq}><h2>{copy.faq}</h2><div className={css.questions}>{copy.qa.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  {(lang==="en"||lang==="tr")&&<a className={css.guide} href="/blog/ai-space-design-virtual-staging-guide">{lang==="tr"?"Mekân tasarımı rehberini okuyun (İngilizce)":"Read the space design and virtual staging guide"} →</a>}</section>
 </main></>
}

