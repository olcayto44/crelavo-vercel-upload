"use client";
import {useEffect,useState} from "react";
// English is the default. Explicit choices persist on this browser; unsupported
// library locales use English without overwriting the Studio language preference.
export function CharacterLibraryLanguage({explicit,lang}:{explicit:boolean;lang:"en"|"tr"}){
 const [preferred,setPreferred]=useState<string>(lang);
 useEffect(()=>{try{
  const saved=localStorage.getItem("clipora_language");
  const url=new URL(window.location.href);
  if(!explicit&&saved==="tr"){url.searchParams.set("uiLang","tr");window.location.replace(url.href);return}
  setPreferred(saved||lang);
 }catch{}},[explicit,lang]);
 function change(next:string){if(next!=="en"&&next!=="tr")return;try{localStorage.setItem("clipora_language",next);window.dispatchEvent(new Event("clipora-language-change"))}catch{}const url=new URL(window.location.href);url.searchParams.set("uiLang",next);window.location.assign(url.href);}
 return <label className="exclusive-library-language">{lang==="tr"?"Dil":"Language"} <select aria-label={lang==="tr"?"Kütüphane dili":"Library language"} value={lang} onChange={e=>change(e.target.value)}><option value="en">English</option><option value="tr">Türkçe</option></select>{preferred!==lang&&preferred!=="en"&&preferred!=="tr"?<small lang="en">English fallback · <a href="/dashboard/settings">Language settings</a></small>:null}</label>;
}
