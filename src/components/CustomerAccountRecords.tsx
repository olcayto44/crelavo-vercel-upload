"use client";
import {useEffect,useState} from "react";
import {useAuth} from "@/components/auth/AuthProvider";
import {useWorkspaceLanguage} from "@/components/assistant-work/useWorkspaceLanguage";
import {authHeaders,requireVerifiedBrowserUser} from "@/lib/auth-guards";
type Row={id:string;product_title?:string;package_name?:string;amount_usd?:number|null;commission_amount?:number|null;currency?:string;status?:string;payout_status?:string;credits?:number;created_at?:string;whop_payment_id?:string};
type Data={payments?:Row[];commissions?:Row[];partner?:{partner_code:string;status:string;commission_percent:number;tier?:string}|null};
export function CustomerAccountRecords({section}:{section:"payments"|"partner"}){const {user}=useAuth();return <ScopedAccountRecords key={(user?.id??"signed-out")+":"+section} owner={user?.id??""} section={section}/>;}
function ScopedAccountRecords({section,owner}:{section:"payments"|"partner";owner:string}){
 const {t,language}=useWorkspaceLanguage();
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(""),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;const controller=new AbortController();setData(null);setError("");
  const timer=setTimeout(()=>{if(active){active=false;controller.abort();setError("Account records timed out. Please retry.");}},20000);
  void(async()=>{try{const auth=await requireVerifiedBrowserUser();if(!active)return;if(!auth.ok)throw Error(auth.message);if(auth.user.id!==owner)throw Error("You must sign in to continue.");const res=await fetch("/api/customer/account?section="+section,{headers:authHeaders(auth.accessToken),cache:"no-store",signal:controller.signal});const body=await res.json();if(!res.ok)throw Error("Records unavailable.");if(active)setData(body);}catch(e){if(active)setError(e instanceof Error?e.message:"Records unavailable.");}finally{clearTimeout(timer)}})();
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[section,attempt]);
 const payments=section==="payments",rows=payments?data?.payments:data?.commissions;
 return <section className="card" style={{display:"grid",gap:10,marginTop:16,minWidth:0,overflowWrap:"anywhere"}}><h2>{t(payments?"Recorded payments":"Partner account")}</h2>
 {!data&&!error&&<p role="status">{t("Loading records…")}</p>}{error&&<><p role="alert">{t(error)}</p><button className="btn secondary" onClick={()=>setAttempt(a=>a+1)}>{t("Retry")}</button></>}
 {data&&<>{!payments&&(data.partner?<p>{t("Code")}: <strong>{data.partner.partner_code}</strong> · {data.partner.status} · {data.partner.commission_percent}% {t("Commission")}</p>:<p>{t("No partner profile recorded. Apply through the partner program.")}</p>)}
 {!rows?.length?<p>{t(payments?"No linked payments recorded here. Check Whop for your complete receipt history.":"No recorded commissions.")}</p>:rows.map(r=><div key={r.id} style={{borderTop:"1px solid #344358",padding:"10px 0",display:"grid",gap:4}}><strong>{r.product_title||r.package_name||t("Transaction")}</strong><span>{payments?(r.amount_usd==null?t("Amount unavailable"):Number(r.amount_usd).toLocaleString(language,{style:"currency",currency:"USD"})):(r.commission_amount==null?t("Amount unavailable"):Number(r.commission_amount).toFixed(2)+" "+(r.currency||""))} · {t((r.status||r.payout_status||"unknown").replaceAll("_"," "))}</span><small>{r.created_at?new Date(r.created_at).toLocaleDateString(language):""}{payments&&typeof r.credits==="number"?" · "+r.credits+" "+t("Credits"):""}</small>{payments&&r.whop_payment_id&&<small>{t("Reference")}: {r.whop_payment_id}</small>}</div>)}
 <small>{t("Latest 50 linked records.")} {t(payments?"For official invoices and cancellations, use Whop.":"Commission status is recorded by Crelavo, not a guarantee of payout.")}</small></>}
 </section>;
}
