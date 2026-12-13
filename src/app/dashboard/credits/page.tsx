"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";
import {DashboardLink,dashboardHref,useDashboardLanguage} from "@/components/DashboardLanguage";
export default function DashboardCreditsPage(){
 const router=useRouter();const {language,ready,t}=useDashboardLanguage();
 useEffect(()=>{if(ready)router.replace(dashboardHref("/pricing",language))},[router,language,ready]);
 return <main className="container section"><p role="status">{t("Opening credit plans…")}</p><DashboardLink href="/pricing">{t("View credit plans")}</DashboardLink></main>;
}
