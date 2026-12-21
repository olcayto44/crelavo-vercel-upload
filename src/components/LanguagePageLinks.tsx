"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {localizedEuropePages} from "@/lib/localized-europe-pages";
import {parseModelPath,modelLocales,modelPath,modelLanguageTags} from "@/lib/public-model-routes";
function rememberLanguage(lang:string){try{localStorage.setItem("clipora_language",lang);window.dispatchEvent(new CustomEvent("clipora-language-change",{detail:lang}));}catch{}}
export function LanguagePageLinks(){const pathname=usePathname()||"/";
if((pathname==="/pricing"||pathname==="/tr/pricing")){
  const languages=[{locale:"en",hreflang:"en",languageName:"English"},...localizedEuropePages];
  return <>{languages.map(({locale,hreflang,languageName})=>
    <a key={locale} lang={hreflang} hrefLang={hreflang} title={languageName}
      href={(locale==="tr"?"/tr/pricing":"/pricing?lang="+locale)+"#production-packages"}
      onClick={()=>rememberLanguage(locale)}>{locale==="zh"?"ZH (中文)":locale.toUpperCase()}</a>)}</>;
}
const model=parseModelPath(pathname);if(model)return <>{modelLocales.map(l=><Link href={modelPath(l,model.id)} hrefLang={modelLanguageTags[l]} lang={modelLanguageTags[l]} title={l.toUpperCase()} key={l} onClick={()=>rememberLanguage(l)}>{l==="zh"?"ZH (中文)":l.toUpperCase()}</Link>)}</>;
return <><Link href="/" hrefLang="en" lang="en" title="English" onClick={()=>rememberLanguage("en")}>EN</Link>{localizedEuropePages.map(page=><Link href={page.path} hrefLang={page.hreflang} lang={page.hreflang} title={page.languageName} aria-label={page.languageName} key={page.path} onClick={()=>rememberLanguage(page.locale)}>{page.locale==="zh"?"ZH (中文)":page.locale.toUpperCase()}</Link>)}</>;}
