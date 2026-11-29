"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ProductionWorkspace} from "@/components/ProductionWorkspace";
import {useAuth} from "@/components/auth/AuthProvider";
import {useWorkspaceLanguage} from "@/components/assistant-work/useWorkspaceLanguage";
import {requireVerifiedBrowserUser,authHeaders} from "@/lib/auth-guards";
import type {ComponentProps} from "react";
type Project=ComponentProps<typeof ProductionWorkspace>["production"];
export function OwnedProductionDetail({id}:{id:string}){const {user}=useAuth();return <ProjectDetail key={(user?.id??"signed-out")+":"+id} owner={user?.id??""} id={id}/>;}
function ProjectDetail({id,owner}:{id:string;owner:string}){
 const {t,language}=useWorkspaceLanguage(),[project,setProject]=useState<Project|null>(null),[message,setMessage]=useState(""),[attempt,setAttempt]=useState(0),[advanced,setAdvanced]=useState(false);
 useEffect(()=>{let active=true;const controller=new AbortController();setProject(null);setMessage("");const timer=setTimeout(()=>{if(active){active=false;controller.abort();setMessage("Project loading timed out. Your saved projects are not deleted. Select Refresh to try again.");}},20000);void(async()=>{try{const auth=await requireVerifiedBrowserUser();if(!active)return;if(!auth.ok||auth.user.id!==owner)throw Error("Sign in required.");const res=await fetch("/api/customer/project?id="+encodeURIComponent(id),{headers:authHeaders(auth.accessToken),cache:"no-store",signal:controller.signal});const body=await res.json();if(!res.ok||!body.project||body.project.user_id!==owner||body.project.id!==id)throw Error("Project could not be loaded.");if(active)setProject(body.project);}catch(e){if(active)setMessage(e instanceof Error?e.message:"Project could not be loaded.");}finally{clearTimeout(timer)}})();return()=>{active=false;clearTimeout(timer);controller.abort()};},[id,owner,attempt]);
 const fmt=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)?v.toLocaleString(language):"—";
 const labels={ready:"Ready",completed:"Ready",draft:"Draft",pending:"Pending",queued:"Queued",in_production:"In progress",failed:"Failed",cancelled:"Cancelled",awaiting_payment:"Payment pending",waiting_provider_config:"Provider pending",processing:"In progress"} as Record<string,string>;
 const status=project?.status??"unknown",label=t(labels[status]??status.replaceAll("_"," "));
 const websiteReady=project?.production_type==="website"&&status==="ready"&&project.output_json?.websiteBillingMode==="atomic_v1"&&project.output_json?.websiteAssistant?.phase==="ready";
 return <div className="cr-project-detail">
 <div className="cr-customer-actions"><Link className="btn secondary" href="/dashboard/productions">← {t("Back to my projects")}</Link><button className="btn secondary" onClick={()=>setAttempt(v=>v+1)}>{t("Refresh")}</button></div>
 {!project?<section className="card" role={message?"alert":"status"}><p>{t(message||"Loading your project…")}</p></section>:<>
 <section className="card cr-project-summary"><div><small>{t((project.production_type??"Project").replaceAll("_"," "))}</small><h2>{project.title||t("Untitled project")}</h2><span className="cr-status-tag" data-status={status}>{label}</span></div><div className="cr-customer-metrics"><div><small>{t("Package credits")}</small><strong>{fmt(project.estimated_credits)}</strong></div><div><small>{t("Reserved credits")}</small><strong>{fmt(project.reserved_credits)}</strong></div></div>
 {project.error_message&&<p role="alert">{t("Production needs attention.")}</p>}
 <div className="cr-customer-actions">{websiteReady&&<Link className="btn" href={"/dashboard/website-draft?projectId="+encodeURIComponent(id)}>{t("Open website editor")}</Link>}<button className="btn secondary" onClick={()=>setAdvanced(true)}>{t("Production and delivery details")}</button><Link className="btn secondary" href="/dashboard/contact">{t("Contact support")}</Link></div>
 <details><summary>{t("Project information")}</summary><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{project.prompt||"—"}</p><small>{t("Reference")}: {id}</small></details></section>
 <details className="cr-advanced-project card" open={advanced} onToggle={e=>setAdvanced(e.currentTarget.open)}><summary>{t("Production and delivery details")}</summary>{advanced&&<ProductionWorkspace production={project}/>}</details>
 </>}
 </div>
}
