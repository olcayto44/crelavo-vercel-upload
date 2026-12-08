"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {localizedEuropePages} from "@/lib/localized-europe-pages";
import {parseModelPath,modelLocales,modelPath,modelLanguageTags} from "@/lib/public-model-routes";
export function LanguagePageLinks(){const model=parseModelPath(usePathname()||"/");if(model)return <>{modelLocales.map(l=><Link href={modelPath(l,model.id)} hrefLang={modelLanguageTags[l]} lang={modelLanguageTags[l]} title={l.toUpperCase()} key={l}>{l==="zh"?"ZH (中文)":l.toUpperCase()}</Link>)}</>;
return <>{localizedEuropePages.map(page=><Link href={page.path} hrefLang={page.hreflang} lang={page.hreflang} title={page.languageName} aria-label={page.languageName} key={page.path}>{page.locale==="zh"?"ZH (中文)":page.locale.toUpperCase()}</Link>)}</>;}
