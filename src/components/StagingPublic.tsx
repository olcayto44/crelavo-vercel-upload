import {Header} from "./Header";
import {StagingDemo} from "./StagingDemo";
import {stagingCopy,stagingTags,stagingLanguages,stagingPath,type StagingLocale} from "@/lib/staging-public";
import {supportedLanguages} from "@/lib/i18n";
export function stagingMeta(lang:StagingLocale){
 const [title,description]=stagingCopy[lang],canonical=stagingLanguages[stagingTags[lang]];
 return {title,description,alternates:{canonical,languages:stagingLanguages},openGraph:{title,description,url:canonical,type:"website" as const,siteName:"Crelavo",locale:stagingTags[lang].replace("-","_"),images:[{url:"https://www.crelavo.com/staging-sample.webp",alt:title}]},twitter:{card:"summary_large_image" as const,title,description,images:["https://www.crelavo.com/staging-sample.webp"]}}
}
export function StagingPublic({lang}:{lang:StagingLocale}){
 const [title,desc,before,after,open,label,help,tiers]=stagingCopy[lang];
 const canonical=stagingLanguages[stagingTags[lang]];
 const structured={"@context":"https://schema.org","@type":"WebPage","@id":canonical+"#webpage",url:canonical,name:title,description:desc,inLanguage:stagingTags[lang],isPartOf:{"@type":"WebSite",name:"Crelavo",url:"https://www.crelavo.com"},about:{"@type":"Thing",name:title,description:help},primaryImageOfPage:{"@type":"ImageObject",url:"https://www.crelavo.com/staging-sample.webp"}};
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,"\\u003c")}}/><Header languageOverride={lang}/><main lang={lang} dir={lang==="ar"?"rtl":"ltr"} style={{width:"min(94%,1000px)",margin:"40px auto 80px",lineHeight:1.55}}>
 <nav style={{display:"flex",flexWrap:"wrap",gap:14}}>{supportedLanguages.map(l=><a key={l.code} lang={l.code} href={stagingPath(l.code)} aria-current={lang===l.code?"page":undefined} style={{textDecoration:lang===l.code?"underline":"none"}}>{l.label}</a>)}</nav>
 <h1 style={{fontSize:"clamp(30px,5vw,58px)",lineHeight:1.1,marginBlock:24}}>{title}</h1><p>{desc}</p>
 <StagingDemo before={before} after={after} label={label}/>
 <h2 style={{fontSize:"clamp(18px,3vw,26px)"}}>{tiers}</h2><p style={{maxWidth:"70ch",marginBlock:18}}>{help}</p>
 <a className="btn" href={"/dashboard/real-estate?lang="+(lang==="tr"?"tr":"en")}>{open}{lang==="tr"||lang==="en"?"":" (EN)"}</a>
 </main></>
}