"use client";
import {useEffect,useState} from "react";
import {useAuth} from "@/components/auth/AuthProvider";
import {requireVerifiedBrowserUser} from "@/lib/auth-guards";
type Result={state:"not_active";applicationStatus:string|null}|{state:"active";code:string;links:{type:string;url:string}[];recordedClicks:number;commissions:{packageName:string;amount:number;currency:string;status:string;date:string}[];ledgerLimit:number};
export function PartnerMemberStats(){
 const {user}=useAuth();
 const [data,setData]=useState<Result|null>(null),[error,setError]=useState(""),[copy,setCopy]=useState("");
 useEffect(()=>{let alive=true;const ctl=new AbortController();setData(null);setError("");setCopy("");
  if(!user)return ()=>ctl.abort();
  void (async()=>{try{const a=await requireVerifiedBrowserUser();if(!a.ok)throw Error("Please sign in with a confirmed account.");
   const r=await fetch("/api/partners/me",{headers:{Authorization:"Bearer "+a.accessToken},cache:"no-store",signal:ctl.signal});
   if(!r.ok)throw Error("Partner data is unavailable. Please try again.");
   const value=await r.json();if(alive)setData(value);
  }catch(e){if(alive)setError(e instanceof Error?e.message:"Partner data is unavailable.");}})();
  return ()=>{alive=false;ctl.abort();};
 },[user?.id]);
 return <section className="card" style={{marginTop:14}}><h3>Your partner account</h3>
 {error?<p role="alert">{error}</p>:!data?<p>Loading your partner account…</p>:data.state==="not_active"?<><p>{data.applicationStatus?"Application status: "+data.applicationStatus:"No approved partner account yet."}</p><a className="ghost" href="/affiliate#apply">Partner application</a></>:<>
 <p>Referral code: <strong>{data.code}</strong> · Recorded link clicks: {data.recordedClicks} (not verified sales)</p>
 {data.links.map(x=><div key={x.type} style={{marginBottom:12,overflowWrap:"anywhere"}}><a href={x.url}>{x.url}</a> <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(x.url);setCopy("Link copied.");}catch{setCopy("Select the link to copy it.");}}}>Copy</button></div>)}
 {copy?<p role="status">{copy}</p>:null}
 <h3>Commission history</h3><p>Latest {data.ledgerLimit} records at most. These are recorded review statuses, not guaranteed payouts. The 30-day hold and finance approval still apply.</p>
 {data.commissions.length?<div style={{overflowX:"auto"}}><table style={{width:"100%"}}><thead><tr><th>Product</th><th>Commission</th><th>Status</th><th>Date</th></tr></thead><tbody>{data.commissions.map((x,i)=><tr key={i}><td>{x.packageName}</td><td>{Number(x.amount).toFixed(2)} {x.currency}</td><td>{x.status}</td><td>{new Date(x.date).toLocaleDateString()}</td></tr>)}</tbody></table></div>:<p>No commission records yet.</p>}
 </>}
 </section>;
}
