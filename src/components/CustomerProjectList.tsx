"use client";
import Link from "next/link";
import {useAuth} from "@/components/auth/AuthProvider";
import {useWorkspaceLanguage} from "@/components/assistant-work/useWorkspaceLanguage";
import {useEffect,useState} from "react";
import {requireVerifiedBrowserUser,authHeaders} from "@/lib/auth-guards";
type Project={id:string;title?:string;production_type?:string;status?:string;created_at?:string};
export function CustomerProjectList(){const {user}=useAuth();return <ScopedProjectList key={user?.id??"signed-out"} owner={user?.id??""}/>;}
function ScopedProjectList({owner}:{owner:string}){
 const {t,language}=useWorkspaceLanguage();
 const [rows,setRows]=useState<Project[]>([]),[state,setState]=useState<"loading"|"ready"|"error">("loading"),[message,setMessage]=useState(""),[search,setSearch]=useState(""),[reload,setReload]=useState(0),[filter,setFilter]=useState("all"),[category,setCategory]=useState("all"),[page,setPage]=useState(0);
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  setState("loading");setMessage("");setRows([]);
  const timer=setTimeout(()=>{if(active){active=false;controller.abort();setMessage("Project loading timed out. Your saved projects are not deleted. Select Refresh to try again.");setState("error");}},20000);
  void(async()=>{try{
   const auth=await requireVerifiedBrowserUser();if(!active)return;if(!auth.ok)throw Error(auth.message);if(auth.user.id!==owner)throw Error("You must sign in to continue.");
   const response=await fetch("/api/customer/account?section=projects",{headers:authHeaders(auth.accessToken),cache:"no-store",signal:controller.signal});
   const data=await response.json();if(!response.ok||!Array.isArray(data.productions))throw Error("Projects could not be loaded.");
   if(active){setRows(Array.from(new Map<string,Project>(data.productions.filter((r:Project)=>typeof r.id==="string"&&/^[a-f0-9-]{36}$/i.test(r.id)).map((r:Project)=>[r.id,r])).values()));setState("ready");}
  }catch(e){if(active){setMessage(e instanceof Error?e.message:"Projects could not be loaded.");setState("error");}}finally{clearTimeout(timer)}})();
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[reload]);
 const groups:Record<string,string[]>={draft:["draft","pending","awaiting_payment"],active:["queued","in_production","running","processing","waiting_provider_config"],ready:["ready","completed"],issues:["failed","cancelled"]};
 const categories=Array.from(new Set(rows.map(r=>r.production_type||"unknown"))).sort();
 const visible=rows.filter(r=>(category==="all"||r.production_type===category)&&(filter==="all"||groups[filter]?.includes(r.status||""))&&([r.title,r.production_type,r.status].join(" ").toLowerCase()).includes(search.toLowerCase()));
 const pageCount=Math.max(1,Math.ceil(visible.length/12)),currentPage=Math.min(page,pageCount-1);
 const statusLabels:Record<string,string>={ready:"Ready",completed:"Ready",draft:"Draft",pending:"Pending",queued:"Queued",in_production:"In progress",failed:"Failed",cancelled:"Cancelled",awaiting_payment:"Payment pending",waiting_provider_config:"Provider pending",processing:"In progress"};
 return <section className="card" style={{display:"grid",gap:12,minWidth:0}}><div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:8}}><h2>{t("Saved projects")}</h2><button className="btn secondary" type="button" onClick={()=>setReload(v=>v+1)}>{t("Refresh")}</button></div>
 {state==="loading"?<p role="status">{t("Loading your projects…")}</p>:state==="error"?<p role="alert">{t(message)}</p>:<><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{[["all","All"],["draft","Draft / waiting"],["active","In progress"],["ready","Ready"],["issues","Failed / cancelled"]].map(([key,label])=><button key={key} type="button" aria-pressed={filter===key} className={filter===key?"btn":"btn secondary"} onClick={()=>{setFilter(key);setPage(0)}}>{t(label)} ({key==="all"?rows.length:rows.filter(r=>groups[key]?.includes(r.status||"")).length})</button>)}</div><div className="cr-project-filters"><label>{t("Category")}<select value={category} onChange={e=>{setCategory(e.target.value);setPage(0)}}><option value="all">{t("All")}</option>{categories.map(c=><option value={c} key={c}>{t(c.replaceAll("_"," "))}</option>)}</select></label><label>{t("Search projects")}<input style={{display:"block",width:"100%",marginTop:6}} value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}} placeholder={t("Title, category or status")}/></label></div><small>{t("{count} of {total} projects",{count:visible.length,total:rows.length})}</small>{visible.length===0?<p>{rows.length?t("No matching projects."):t("You have no saved projects yet.")}</p>: <div className="cr-project-list">{visible.slice(currentPage*12,(currentPage+1)*12).map(r=><article key={r.id} className="cr-project-row"><div className="cr-project-symbol" aria-hidden="true">{(r.production_type||"P").slice(0,1).toUpperCase()}</div><div className="cr-project-row-name"><Link href={"/dashboard/productions/"+encodeURIComponent(r.id)}>{r.title||t("Untitled project")}</Link><small>{t((r.production_type||"Project").replaceAll("_"," "))}{r.created_at&&Number.isFinite(Date.parse(r.created_at))?" · "+new Date(r.created_at).toLocaleDateString(language):""}</small></div><span className="cr-status-tag" data-status={r.status}>{t(statusLabels[r.status||""]||(r.status||"unknown").replaceAll("_"," "))}</span><Link className="btn secondary" href={"/dashboard/productions/"+encodeURIComponent(r.id)}>{t("Open project")} →</Link></article>)}</div>}{pageCount>1&&<div className="cr-customer-actions"><button className="btn secondary" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>{t("Previous")}</button><small>{currentPage+1} / {pageCount}</small><button className="btn secondary" disabled={currentPage+1>=pageCount} onClick={()=>setPage(currentPage+1)}>{t("Next")}</button></div>}</>}
 </section>
}
