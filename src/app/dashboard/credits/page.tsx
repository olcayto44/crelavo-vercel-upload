"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";
import {dashboardHref,useDashboardLanguage} from "@/components/DashboardLanguage";
export default function DashboardCreditsPage(){
 const router=useRouter();const {language,ready}=useDashboardLanguage();
 useEffect(()=>{if(ready)router.replace(dashboardHref("/pricing",language))},[router,language,ready]);
 return null;
}
