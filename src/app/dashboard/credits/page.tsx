"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";
export default function DashboardCreditsPage(){
 const router=useRouter();
 useEffect(()=>{let lang="en";try{lang=new URLSearchParams(window.location.search).get("uiLang")||localStorage.getItem("clipora_language")||"en"}catch{}router.replace(lang==="tr"?"/tr/pricing":"/pricing")},[router]);
 return null;
}
