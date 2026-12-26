"use client";
import {spaceLanguages,spaceLanguageNames,type SpaceLanguage} from "@/lib/space-design-i18n";
import {spaceCreditText} from "@/lib/space-design-credit-copy";
import {expansionCopy, expansionLocales, expansionPath, type ExpansionLocale, type ExpansionCategory} from "@/lib/category-expansion-copy";
import {businessPath} from "@/lib/business-locales";
import {stagingPath} from "@/lib/staging-public";
import styles from "./SpaceLandingLanguage.module.css";

export function SpaceLandingLanguage({lang,compact=false,category="space"}:{lang:SpaceLanguage|ExpansionLocale;compact?:boolean;category?:ExpansionCategory}){
 const path=(l:SpaceLanguage)=>category==="business"?businessPath(l):stagingPath(l);
 const switchLanguage=(value:string)=>{
  const extra=expansionLocales.find(l=>l===value);
  if(extra){location.assign(expansionPath(extra,category));return;}
  const next=spaceLanguages.find(l=>l===value);
  if(!next||next===lang)return;
  try{localStorage.setItem("clipora_language",next);window.dispatchEvent(new CustomEvent("clipora-language-change",{detail:next}));}catch{}
  const hash=location.hash?("#"+location.hash.slice(1).split("#")[0]):"";
  location.assign(path(next)+hash);
 };
 return <div className={styles.control} data-space-language={compact?"mobile":"desktop"}>
  <span aria-hidden="true" className={styles.globe}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 3 3.5 6 3.5 9s-1 6-3.5 9c-2.5-3-3.5-6-3.5-9s1-6 3.5-9Z"/></svg></span>
  <select className={styles.select} aria-label={spaceLanguages.some(l=>l===lang)?spaceCreditText(lang as SpaceLanguage,"language"):expansionCopy[lang as ExpansionLocale].language} value={lang} onChange={e=>switchLanguage(e.target.value)}>{spaceLanguages.map(l=><option value={l} key={l} lang={l}>{spaceLanguageNames[l]}</option>)}{expansionLocales.map(l=><option value={l} key={l} lang={l}>{expansionCopy[l].name}</option>)}</select>
  <noscript><div className={styles.fallback}>{spaceLanguages.map(l=><a key={l} lang={l} hrefLang={l} href={path(l)} aria-current={lang===l?"page":undefined}>{spaceLanguageNames[l]}</a>)}{expansionLocales.map(l=><a key={l} lang={l} hrefLang={l} href={expansionPath(l,category)}>{expansionCopy[l].name}</a>)}</div></noscript>
 </div>
}
