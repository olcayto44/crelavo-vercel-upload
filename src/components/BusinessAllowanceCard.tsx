"use client";
import {useEffect,useState} from "react";
import {useAuth} from "@/components/auth/AuthProvider";
import {authHeaders,requireVerifiedBrowserUser} from "@/lib/auth-guards";
type Quota={name:string;limit:number;used:number;reserved:number;available:number};
type State={status:string;package?:string;billing?:string;period?:{start:string;end:string};quotas?:Quota[]};
export function BusinessAllowanceCard(){const {user}=useAuth();return <AccountAllowances key={user?.id??"signed-out"} owner={user?.id??""}/>;}
function AccountAllowances({owner}:{owner:string}){
 const [data,setData]=useState<State|null>(null),[state,setState]=useState("loading"),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let alive=true;const controller=new AbortController();setState("loading");setData(null);
 async function load(){if(!owner){setState("login");return}try{const auth=await requireVerifiedBrowserUser();if(!alive)return;if(!auth.ok||auth.user.id!==owner){setState("login");return}const response=await fetch("/api/business/allowances",{headers:authHeaders(auth.accessToken),cache:"no-store",signal:controller.signal});const result=await response.json();if(!response.ok||typeof result.status!=="string")throw Error("Business account unavailable");if(alive){setData(result);setState("ready")}}catch{if(alive)setState("error")}}
 const timer=setTimeout(()=>{controller.abort();if(alive)setState("error")},15000);void load().finally(()=>clearTimeout(timer));return()=>{alive=false;clearTimeout(timer);controller.abort()};
 },[owner,attempt]);
 const labels:Record<string,string>={images:"Product images",videos:"Advertising videos",seconds:"Video seconds"};
 return <section className="card"><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><h2>Creative subscription</h2><button type="button" className="btn secondary" disabled={state==="loading"} onClick={()=>setAttempt(n=>n+1)}>Refresh</button></div>
 {state==="loading"&&<p role="status">Loading subscription status…</p>}{state==="login"&&<p>Sign in to view your subscription.</p>}{state==="error"&&<p role="alert">Creative account data could not be verified.</p>}
 {state==="ready"&&data?.status==="not_enabled"&&<p role="status">Creative subscription activation is not enabled yet. Existing Studio credits remain separate.</p>}
 {state==="ready"&&data?.status==="no_active_subscription"&&<p role="status">No active Creative subscription is recorded for this account.</p>}
 {state==="ready"&&data?.status==="payment_review"&&<p role="alert">Your subscription payment requires review. Contact our team before placing new orders.</p>}{state==="ready"&&data?.status==="active"&&<><h3>Creative {data.package} · {data.billing}</h3>{data.period&&<p>Usage period: {new Date(data.period.start).toLocaleDateString()} – {new Date(data.period.end).toLocaleDateString()}</p>}<div style={{display:"grid",gap:14}}>{data.quotas?.map(q=><div key={q.name}><div style={{display:"flex",justifyContent:"space-between"}}><strong>{labels[q.name]??q.name}</strong><span>{q.available} / {q.limit} available</span></div><progress aria-label={labels[q.name]??q.name} max={Math.max(1,q.limit)} value={q.used+q.reserved} style={{width:"100%"}}/><small>{q.used} used · {q.reserved} reserved</small></div>)}</div><p>Our team produces the creative content. Submit your brief separately; these allowances are not Studio credits.</p></>}
 </section>
}
