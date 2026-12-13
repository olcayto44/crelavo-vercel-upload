"use client";
import {useEffect} from "react";
// The Studio and public site store an explicit UI language in the same browser preference.
export function CharacterLibraryLanguage({explicit}:{explicit:boolean}){
 useEffect(()=>{if(explicit)return;try{const saved=localStorage.getItem("clipora_language");if(saved!=="tr")return;const url=new URL(window.location.href);if(!url.searchParams.has("uiLang")){url.searchParams.set("uiLang","tr");window.location.replace(url.href)}}catch{}},[explicit]);
 return null;
}
