"use client";
import {useEffect,useState} from "react";
import {libraryLanguage,libraryLanguages,type LibraryLanguage} from "@/lib/studio-agent/character-library-i18n";
export function CharacterLibraryLanguage({explicit,lang}:{explicit:boolean;lang:LibraryLanguage}){
 const [preferred,setPreferred]=useState<string>(lang);
 useEffect(()=>{try{const saved=localStorage.getItem("clipora_language"),next=libraryLanguage(saved);const url=new URL(window.location.href);if(!explicit&&next!=="en"){url.searchParams.set("uiLang",next);window.location.replace(url.href);return}setPreferred(saved||lang);}catch{}},[explicit,lang]);
 function change(next:LibraryLanguage){try{localStorage.setItem("clipora_language",next);window.dispatchEvent(new CustomEvent("clipora-language-change",{detail:next}))}catch{}const url=new URL(window.location.href);url.searchParams.set("uiLang",next);window.location.assign(url.href);}
 const title={en:"Language",tr:"Dil",de:"Sprache",fr:"Langue",zh:"语言"}[lang];
 return <div className="exclusive-library-language header-language-links" aria-label={title}><span>{title}</span>{libraryLanguages.map(l=><button type="button" lang={l.code} title={l.label} key={l.code} aria-pressed={lang===l.code} onClick={()=>change(l.code)}>{l.short==="ZH"?"ZH (中文)":l.short}</button>)}{preferred!==lang&&(preferred==="es"||preferred==="ar")?<small lang="en">English fallback</small>:null}</div>;
}
