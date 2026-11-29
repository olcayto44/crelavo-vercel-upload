"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useWorkspaceLanguage } from "@/components/assistant-work/useWorkspaceLanguage";
import { authHeaders, requireVerifiedBrowserUser } from "@/lib/auth-guards";

type CreditState = {
  balance: number;
  reserved: number;
  available: number;
  current_subscription_credits: number;
  rolled_over_credits: number;
  topup_credits: number;
  bonus_credits: number;
  rollover_cap: number;
  subscription_status: string;
  billing_cycle_ends_at: string | null;
  active_subscription_package?: string|null;
  active_subscription_billing?: string|null;
  billing_status?: string;
  billing_update_url?: string;
  preview?: { remaining?: number; trial_remaining?: number; business_trial_used?: boolean };
};

export function CreditBalanceCard({compact=false,hidePurchase=false}:{compact?:boolean;hidePurchase?:boolean} = {}) {
 const {user}=useAuth(),{language,t}=useWorkspaceLanguage();
 return <AccountCredits key={user?.id??"signed-out"} owner={user?.id??""} compact={compact} hidePurchase={hidePurchase} language={language} t={t}/>;
}
function AccountCredits({owner,compact,hidePurchase,language,t}:{owner:string;compact:boolean;hidePurchase:boolean;language:string;t:(s:string)=>string}){
 const [credits,setCredits]=useState<CreditState|null>(null),[mode,setMode]=useState("loading"),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;let controller:AbortController|null=null;let epoch=0;
  async function load(){
   const current=++epoch;controller?.abort();const c=new AbortController();controller=c;
   setMode(v=>v==="live"?v:"loading");
   if(!owner){setMode("login");return}
   const timer=setTimeout(()=>{if(active&&epoch===current){c.abort();setMode("error");}},15000);
   try{
    const auth=await requireVerifiedBrowserUser();if(!active||epoch!==current||c.signal.aborted)return;
    if(!auth.ok||auth.user.id!==owner){setMode("login");return}
    const r=await fetch("/api/credits?user_id="+encodeURIComponent(owner),{cache:"no-store",headers:authHeaders(auth.accessToken),signal:c.signal});
    const data=await r.json();if(!r.ok||!Number.isFinite(data.available)||!Number.isFinite(data.balance)||!Number.isFinite(data.reserved))throw Error("credit_read");
    if(active&&epoch===current&&!c.signal.aborted){setCredits(data);setMode("live")}
   }catch{if(active&&epoch===current)setMode("error")}finally{clearTimeout(timer)}
  }
  const refresh=()=>void load(),visible=()=>{if(document.visibilityState==="visible")refresh()};
  refresh();window.addEventListener("clipora:credits-updated",refresh);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",visible);
  return()=>{active=false;epoch++;controller?.abort();window.removeEventListener("clipora:credits-updated",refresh);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",visible)};
 },[owner,attempt]);
 const fmt=(n:unknown)=>typeof n==="number"&&Number.isFinite(n)?n.toLocaleString(language):"—";
 const metric=(label:string,value:unknown)=><div key={label} className="cr-credit-metric"><small>{t(label)}</small><strong style={{display:"block",fontSize:20,marginTop:4}}>{fmt(value)}</strong></div>;
 return <section className="card" aria-label={t("Credits")} style={{display:"grid",gap:18}}>
 <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><div><span>{t("Available balance")}</span><strong role="status" style={{display:"block",fontSize:"clamp(28px,4vw,44px)",lineHeight:1.25}}>{mode==="live"&&credits?fmt(credits.available):mode==="loading"?t("Loading…"):t("Unavailable")}</strong></div><button type="button" className="btn secondary" disabled={mode==="loading"} onClick={()=>setAttempt(a=>a+1)}>{t("Refresh")}</button></div>
 {mode==="live"&&credits&&<><div className="cr-customer-metrics">{metric("Total credits",credits.balance)}{metric("Reserved credits",credits.reserved)}{!compact&&<>{metric("Subscription credits",credits.current_subscription_credits)}{metric("Rollover credits",credits.rolled_over_credits)}{metric("Purchased top-up",credits.topup_credits)}{metric("Bonus credits",credits.bonus_credits)}</>}</div>
 {!compact&&<div style={{borderTop:"1px solid var(--cr-line,#343c51)",paddingTop:12}}><h3>{t("Subscription")}</h3><p>{credits.active_subscription_package?.replaceAll("_"," ")||t("No recurring package recorded")} · {t(credits.subscription_status||"unknown")}{credits.active_subscription_billing?" · "+t(credits.active_subscription_billing):""}</p>{credits.billing_cycle_ends_at&&Number.isFinite(Date.parse(credits.billing_cycle_ends_at))&&<p>{t("Recorded cycle end")}: {new Date(credits.billing_cycle_ends_at).toLocaleDateString(language)}</p>}{credits.rollover_cap>0&&<p>{t("Rollover cap")}: {fmt(credits.rollover_cap)}</p>}<p>{t("Billing status")}: {t(credits.billing_status||credits.subscription_status||"unknown")}</p><a className="btn secondary" href="/dashboard/billing">{t("Manage billing")}</a></div>}
 {credits.available<=0&&<p role="status">{t("Choose a credit option to continue production.")}</p>}
 {!hidePurchase&&<div className="cr-customer-actions"><a className="btn" href="/pricing">{t("View credit options")}</a></div>}</>}
 {mode==="login"&&<a className="btn secondary" href="/auth/login">{t("Sign in to load credits")}</a>}
 {mode==="error"&&<p role="alert">{t("Credit data could not be loaded.")}</p>}
 </section>
}
