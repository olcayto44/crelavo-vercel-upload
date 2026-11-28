"use client";
import Link from "next/link";
import {useAuth} from "@/components/auth/AuthProvider";
import {useWorkspaceLanguage} from "@/components/assistant-work/useWorkspaceLanguage";
import {useEffect,useState} from "react";
import {requireVerifiedBrowserUser,authHeaders} from "@/lib/auth-guards";
type Project={id:string;title?:string;production_type?:string;status?:string;created_at?:string};
export function CustomerProjectList(){const {user}=useAuth();return <ScopedProjectList key={user?.id??"signed-out"} owner={user?.id??""}/>;}
function ScopedProjectList({owner}:{owner:string}){
 const {t}=useWorkspaceLanguage();
 const [rows,setRows]=useState<Project[]>([]),[state,setState]=useState<"loading"|"ready"|"error">("loading"),[message,setMessage]=useState(""),[search,setSearch]=useState(""),[reload,setReload]=useState(0),[filter,setFilter]=useState("all");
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
 const visible=rows.filter(r=>(filter==="all"||groups[filter]?.includes(r.status||""))&&([r.title,r.production_type,r.status].join(" ").toLowerCase()).includes(search.toLowerCase()));
 return <section className="card" style={{display:"grid",gap:12,minWidth:0}}><div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:8}}><h2>{t("Saved projects")}</h2><button className="btn secondary" type="button" onClick={()=>setReload(v=>v+1)}>{t("Refresh")}</button></div>
 {state==="loading"?<p role="status">{t("Loading your projects…")}</p>:state==="error"?<p role="alert">{t(message)}</p>:<><div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{[["all","All"],["draft","Draft / waiting"],["active","In progress"],["ready","Ready"],["issues","Failed / cancelled"]].map(([key,label])=><button key={key} type="button" aria-pressed={filter===key} className={filter===key?"btn":"btn secondary"} onClick={()=>setFilter(key)}>{t(label)}</button>)}</div><label>{t("Search projects")}<input style={{display:"block",width:"100%",marginTop:6}} value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("Title, category or status")}/></label><small>{t("{count} of {total} projects",{count:visible.length,total:rows.length})}</small>{visible.length===0?<p>{rows.length?t("No matching projects."):t("You have no saved projects yet.")}</p>:visible.map(r=><article key={r.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap",borderTop:"1px solid #344358",padding:"12px 0",overflowWrap:"anywhere"}}><div><strong>{r.title||t("Untitled project")}</strong><p style={{margin:0,color:"#b6c5da"}}>{(r.production_type||"Project").replaceAll("_"," ")} · {(r.status||"unknown").replaceAll("_"," ")}</p></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><Link className="btn secondary" href={"/dashboard/productions/"+encodeURIComponent(r.id)}>{t("Open project")}</Link>{groups.ready.includes(r.status||"")&&<Link className="btn secondary" href={"/dashboard/connections?production="+encodeURIComponent(r.id)}>{t("Prepare to publish")}</Link>}</div></article>)}</>}
 </section>
}
