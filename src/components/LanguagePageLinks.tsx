"use client";
import { supportedLanguages } from "@/lib/i18n";
import {expansionCopy, expansionLocales, expansionPath} from "@/lib/category-expansion-copy";
import {businessPath} from "@/lib/business-locales";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {localizedEuropePages} from "@/lib/localized-europe-pages";
import {parseModelPath,modelLocales,modelPath,modelLanguageTags} from "@/lib/public-model-routes";
function rememberLanguage(lang:string){try{localStorage.setItem("clipora_language",lang);window.dispatchEvent(new CustomEvent("clipora-language-change",{detail:lang}));}catch{}}
export function LanguagePageLinks(){const pathname=usePathname()||"/";
if(pathname==="/pricing"||pathname==="/tr/pricing"){
 return <><Link href="/pricing" hrefLang="en-US" lang="en" title="English" aria-current={pathname==="/pricing"?"page":undefined} onClick={()=>rememberLanguage("en")}>EN</Link><Link href="/tr/pricing" hrefLang="tr-TR" lang="tr" title="Türkçe" aria-label="Türkçe" aria-current={pathname==="/tr/pricing"?"page":undefined} onClick={()=>rememberLanguage("tr")}>TR</Link></>;
}
if(pathname==="/business" || pathname.endsWith("/ecommerce-creative-packages")){
  return <>{supportedLanguages.map(({code,label,shortLabel}) =>
    <a key={code} lang={code} hrefLang={code} title={label} aria-label={label}
       href={businessPath(code)} onClick={()=>rememberLanguage(code)}>
      {code==="zh"?"ZH (中文)":shortLabel}
    </a>)}{expansionLocales.map(code=><a key={code} lang={code} hrefLang={code} title={expansionCopy[code].name} aria-label={expansionCopy[code].name} href={expansionPath(code,"business")}>{code.toUpperCase()}</a>)}</>;
}
const model=parseModelPath(pathname);if(model)return <>{modelLocales.map(l=><Link href={modelPath(l,model.id)} hrefLang={modelLanguageTags[l]} lang={modelLanguageTags[l]} title={l.toUpperCase()} key={l} onClick={()=>rememberLanguage(l)}>{l==="zh"?"ZH (中文)":l.toUpperCase()}</Link>)}</>;
return <><Link href="/" hrefLang="en" lang="en" title="English" onClick={()=>rememberLanguage("en")}>EN</Link>{[...localizedEuropePages,
  {locale:"es",path:"/es/generador-de-videos-ia",hreflang:"es",languageName:"Español"},
  {locale:"ar",path:"/ar/ai-video-generator",hreflang:"ar",languageName:"العربية"}
].map(page=><Link href={page.path} hrefLang={page.hreflang} lang={page.hreflang} title={page.languageName} aria-label={page.languageName} key={page.path} onClick={()=>rememberLanguage(page.locale)}>{page.locale==="zh"?"ZH (中文)":page.locale.toUpperCase()}</Link>)}</>;}
