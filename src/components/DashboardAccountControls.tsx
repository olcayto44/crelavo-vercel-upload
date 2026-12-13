"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useAuth} from "@/components/auth/AuthProvider";
import {authHeaders,requireVerifiedBrowserUser} from "@/lib/auth-guards";

type Wallet={owner:string;available:number;reserved:number};
export function DashboardAccountControls({language,t}:{language:string;t:(value:string)=>string}){
 const {user,loading,signOut}=useAuth();
 const owner=user?.id||"";
 const [wallet,setWallet]=useState<Wallet|null>(null);
 const [failed,setFailed]=useState(false);
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  if(!owner){setWallet(null);setFailed(false);return;}
  let active=true;const controller=new AbortController();
  async function load(){
   try{
    const auth=await requireVerifiedBrowserUser();
    if(!active)return;
    if(!auth.ok||auth.user.id!==owner)throw Error("session");
    const response=await fetch("/api/credits?user_id="+encodeURIComponent(owner),{headers:authHeaders(auth.accessToken),cache:"no-store",signal:controller.signal});
    const data=await response.json();
    if(!response.ok||!Number.isSafeInteger(data.available)||!Number.isSafeInteger(data.reserved)||data.available<0||data.reserved<0)throw Error("balance");
    if(active){setWallet({owner,available:data.available,reserved:data.reserved});setFailed(false);}
   }catch{if(active){setWallet(null);setFailed(true);}}
  }
  void load();
  const reload=()=>setRefresh(n=>n+1);
  window.addEventListener("clipora:credits-updated",reload);window.addEventListener("focus",reload);
  return()=>{active=false;controller.abort();window.removeEventListener("clipora:credits-updated",reload);window.removeEventListener("focus",reload)};
 },[owner,refresh]);
 if(loading||!user)return null;
 const verified=wallet?.owner===owner?wallet:null;
 const format=(n:number)=>n.toLocaleString(language);
 const withLocale=(path:string)=>path+"?uiLang="+encodeURIComponent(language);
 return <div className="crelavo-account-tools">
  <Link className="crelavo-wallet" href={withLocale(language==="tr"?"/tr/pricing":"/pricing")} aria-label={t("Credit balance")}>
   <span>{verified?format(verified.available)+" "+t("Credits"):t(failed?"Balance unavailable":"Loading balance…")}</span>
   {verified&&verified.reserved>0?<small>{format(verified.reserved)} {t("Reserved")}</small>:null}
  </Link>
  <details className="crelavo-member-menu"><summary aria-label={t("Account")} title={t("Account")}>{(user.name||user.email||"A").slice(0,1).toUpperCase()}</summary>
   <div className="crelavo-member-dropdown"><span>{user.email}</span><Link href={withLocale("/dashboard/settings")}>{t("Settings")}</Link><Link href={withLocale("/dashboard/billing")}>{t("Billing")}</Link><button type="button" onClick={()=>void signOut()}>{t("Sign out")}</button></div>
  </details>
 </div>
}
