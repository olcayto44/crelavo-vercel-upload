"use client";
import {spaceLanguages,spaceLanguageNames,type SpaceLanguage} from "@/lib/space-design-i18n";
import {spaceCreditText} from "@/lib/space-design-credit-copy";
import {stagingPath} from "@/lib/staging-public";
import css from "./StagingPublic.module.css";
export function SpaceLandingLanguage({lang}:{lang:SpaceLanguage}){
 return <nav className={css.languages} aria-label={spaceCreditText(lang,"language")}>
  <select className={css.languageSelect} aria-label={spaceCreditText(lang,"language")} value={lang} onChange={e=>{const next=spaceLanguages.find(l=>l===e.target.value);if(next)location.assign(stagingPath(next)+(location.hash?"#"+location.hash.slice(1).split("#")[0]:""))}}>{spaceLanguages.map(l=><option value={l} key={l} lang={l}>{spaceLanguageNames[l]}</option>)}</select>
  <noscript>{spaceLanguages.map(l=><a key={l} lang={l} href={stagingPath(l)} aria-current={lang===l?"page":undefined}>{spaceLanguageNames[l]}</a>)}</noscript>
 </nav>
}
