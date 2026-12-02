"use client";
import {useEffect,useState} from "react";
import {useAuth} from "@/components/auth/AuthProvider";
import {authHeaders,requireVerifiedBrowserUser} from "@/lib/auth-guards";
type Job={id:string;kind:"video"|"image";model:string;duration?:number;aspect?:string;createdAt:string;state:string};
const labels:Record<string,string>={cancelled:"Cancelled · allowance released",reserved:"Reserved · awaiting production",review_required:"Provider reconciliation required",failed:"Failed · settlement recorded",delivery_verification_required:"Delivery verification required"};
export function BusinessVideoHistory(){const {user}=useAuth();return <History key={user?.id??"signed-out"} owner={user?.id??""}/>;}
function History({owner}:{owner:string}){
 const [mode,setMode]=useState("loading"),[jobs,setJobs]=useState<Job[]>([]),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let active=true;const controller=new AbortController();setMode("loading");setJobs([]);
 const timer=setTimeout(()=>{controller.abort();if(active)setMode("error")},15000);
 async function load(){if(!owner){setMode("login");return}try{const auth=await requireVerifiedBrowserUser();if(!active||controller.signal.aborted)return;if(!auth.ok||auth.user.id!==owner){setMode("login");return}const r=await fetch("/api/business/video-history",{headers:authHeaders(auth.accessToken),cache:"no-store",signal:controller.signal});const d=await r.json();if(!r.ok||!Array.isArray(d.jobs))throw Error("history_unavailable");if(active&&!controller.signal.aborted){setJobs(d.jobs);setMode(d.status==="not_enabled"?"disabled":"ready")}}catch{if(active)setMode("error")}}
 void load().finally(()=>clearTimeout(timer));return()=>{active=false;controller.abort();clearTimeout(timer)};
 },[owner,attempt]);
 return <section className="card"><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}><h2>Advertising media projects</h2><button className="btn secondary" type="button" disabled={mode==="loading"} onClick={()=>setAttempt(n=>n+1)}>Refresh</button></div>
 {mode==="loading"&&<p role="status">Loading projects…</p>}{mode==="login"&&<p>Sign in to view your projects.</p>}{mode==="disabled"&&<p role="status">Creative project tracking is not enabled yet.</p>}{mode==="error"&&<p role="alert">Creative project history could not be verified.</p>}
 {mode==="ready"&&jobs.length===0&&<p>No Creative media jobs recorded for your account.</p>}
 {mode==="ready"&&jobs.length>0&&<div className="cr-project-list">{jobs.map(j=><div className="cr-project-row" key={j.kind+":"+j.id}><span className="cr-project-symbol" aria-hidden="true">{j.kind==="image"?"I":"V"}</span><div className="cr-project-row-name"><strong>{j.kind==="image"?"Image":"Video"} · {j.model}{j.kind==="video"?" · "+j.duration+"s · "+j.aspect:""}</strong><small>{new Date(j.createdAt).toLocaleString()} · {j.id.slice(0,8)}</small></div><span className="cr-status-tag">{labels[j.state]??"Review required"}</span></div>)}</div>}
 <small>Only recorded account jobs are shown. Private media downloads remain disabled until artifact and payment settlement are verified.</small></section>
}
