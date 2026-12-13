"use client";
import {useEffect,useState} from "react";
import {DashboardLink,useDashboardLanguage} from "@/components/DashboardLanguage";
import {useAuth} from "@/components/auth/AuthProvider";
import {requireVerifiedBrowserUser} from "@/lib/auth-guards";
type Result={state:"not_active";applicationStatus:string|null}|{state:"active";code:string;links:{type:string;url:string}[];recordedClicks:number;commissions:{packageName:string;amount:number;currency:string;status:string;date:string}[];ledgerLimit:number};
export function PartnerMemberStats(){
 const {user}=useAuth();
 const {language,t}=useDashboardLanguage();
 const [data,setData]=useState<Result|null>(null),[error,setError]=useState(""),[copy,setCopy]=useState("");
 useEffect(()=>{let alive=true;const ctl=new AbortController();setData(null);setError("");setCopy("");
  if(!user)return ()=>ctl.abort();
  void (async()=>{try{const a=await requireVerifiedBrowserUser();if(!a.ok||a.user.id!==user.id)throw Error("Please sign in with a confirmed account.");
   const r=await fetch("/api/partners/me",{headers:{Authorization:"Bearer "+a.accessToken},cache:"no-store",signal:ctl.signal});
   if(!r.ok)throw Error("Partner data is unavailable. Please try again.");
   const value=await r.json();if(alive)setData(value);
  }catch(e){if(alive)setError(e instanceof Error?e.message:"Partner data is unavailable.");}})();
  return ()=>{alive=false;ctl.abort();};
 },[user?.id]);
 return <section className="card" style={{marginTop:14}}><h3>{t("Your partner account")}</h3>
 {error?<p role="alert">{t(error)}</p>:!data?<p>{t("Loading your partner account…")}</p>:data.state==="not_active"?<><p>{data.applicationStatus?t("Application status:")+" "+t(data.applicationStatus):t("No approved partner account yet.")}</p><DashboardLink className="ghost" href="/affiliate#apply">{t("Partner application")}</DashboardLink></>:<>
 <p>{t("Referral code:")} <strong>{data.code}</strong> · {t("Recorded link clicks:")} {data.recordedClicks.toLocaleString(language)} {t("(not verified sales)")}</p>
 {data.links.map(x=><div key={x.type} style={{marginBottom:12,overflowWrap:"anywhere"}}><a href={x.url}>{x.url}</a> <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(x.url);setCopy("Link copied.");}catch{setCopy("Select the link to copy it.");}}}>{t("Copy")}</button></div>)}
 {copy?<p role="status">{t(copy)}</p>:null}
 <h3>{t("Commission history")}</h3><p>{t("Maximum records:")} {data.ledgerLimit}. {t("These are recorded review statuses, not guaranteed payouts. The 30-day hold and finance approval still apply.")}</p>
 {data.commissions.length?<div style={{overflowX:"auto"}}><table style={{width:"100%"}}><thead><tr><th>{t("Product")}</th><th>{t("Commission")}</th><th>{t("Status")}</th><th>{t("Date")}</th></tr></thead><tbody>{data.commissions.map((x,i)=><tr key={i}><td>{x.packageName}</td><td>{Number(x.amount).toFixed(2)} {x.currency}</td><td>{t(x.status)}</td><td>{new Date(x.date).toLocaleDateString(language)}</td></tr>)}</tbody></table></div>:<p>{t("No commission records yet.")}</p>}
 </>}
 </section>;
}
