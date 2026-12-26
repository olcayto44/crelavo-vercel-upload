"use client";
import {useEffect,useState,useCallback} from "react";
import SpaceDesignExportOrder from "./SpaceDesignExportOrder";
type Project={id:string;title:string};
type View={id:string;label:string};
type Output={action:string;job_id:string;view_id:string;tier:"economy"|"standard"|"luxury"|"ultra"};
export default function SpaceDesignProjects({token,language="en",onSelect}:{token:string;language?:string;onSelect?:(projectId:string,viewId:string)=>void}){
 const tr=language==="tr",t=(en:string,turkish:string)=>tr?turkish:en;
 const [projects,setProjects]=useState<Project[]>([]),[project,setProject]=useState(""),[title,setTitle]=useState(""),[label,setLabel]=useState(""),[photo,setPhoto]=useState<File|null>(null),[views,setViews]=useState<View[]>([]),[outputs,setOutputs]=useState<Output[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const api=useCallback(async(path="",init?:RequestInit)=>{
 const response=await fetch("/api/studio/space-design/projects"+path,{...init,cache:"no-store",headers:{Authorization:"Bearer "+token,...init?.headers}});
 const data=await response.json();if(!response.ok)throw Error(data.error||"request_failed");return data;
 },[token]);
 useEffect(()=>{let active=true;setProjects([]);setProject("");setViews([]);setOutputs([]);if(token)api().then(d=>{if(active)setProjects(d.projects||[])}).catch(()=>{if(active)setError("projects_unavailable")});return()=>{active=false}},[api,token]);
 useEffect(()=>{let active=true;setViews([]);setOutputs([]);if(project)api("?id="+encodeURIComponent(project)).then(d=>{if(active){setViews(d.views||[]);setOutputs(d.outputs||[])}}).catch(()=>{if(active)setError("history_unavailable")});return()=>{active=false}},[api,project]);
 async function download(jobId:string){if(busy)return;setBusy(true);setError("");try{const response=await fetch("/api/studio/space-design/download?job="+encodeURIComponent(jobId),{headers:{Authorization:"Bearer "+token},cache:"no-store"});const d=await response.json();if(!response.ok||typeof d.url!=="string")throw Error();const url=new URL(d.url);if(url.protocol!=="https:")throw Error();const link=document.createElement("a");link.href=url.href;link.rel="noopener noreferrer";link.referrerPolicy="no-referrer";link.click()}catch{setError("download_unavailable")}finally{setBusy(false)}}
 async function refresh(){if(busy||!project)return;setBusy(true);setError("");const selected=project;try{const d=await api("?id="+encodeURIComponent(selected));setViews(d.views||[]);setOutputs(d.outputs||[])}catch{setError("history_unavailable")}finally{setBusy(false)}}
 async function create(){if(busy||!title.trim())return;setBusy(true);setError("");try{const d=await api("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title})});setProjects(p=>[d.project,...p]);setProject(d.project.id);setTitle("")}catch{setError("project_creation_unavailable")}finally{setBusy(false)}}
 async function upload(){if(busy||!project||!photo||!label.trim())return;setBusy(true);setError("");try{const form=new FormData();form.append("projectId",project);form.append("label",label);form.append("photo",photo);const d=await api("/views",{method:"POST",body:form});setViews(v=>[...v.filter(x=>x.id!==d.view.id),d.view]);setPhoto(null);setLabel("");onSelect?.(project,d.view.id)}catch{setError("upload_unavailable")}finally{setBusy(false)}}
 if(!token)return null;
 return <section className="space-y-3 rounded-xl border p-4" aria-busy={busy}>
 <h2 className="font-semibold">{t("My space projects","Mekân projelerim")}</h2>
 <div className="flex flex-wrap gap-2"><input aria-label={t("Project name","Proje adı")} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder={t("Project name","Proje adı")}/><button type="button" disabled={busy||!title.trim()} onClick={create}>{t("New project","Yeni proje")}</button></div>
 <select aria-label={t("Open project","Proje aç")} disabled={busy} value={project} onChange={e=>setProject(e.target.value)}><option value="">{t("Select project","Proje seç")}</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select>
 {project&&<><button type="button" disabled={busy} onClick={refresh}>{t("Refresh project history","Proje geçmişini yenile")}</button><div className="flex flex-wrap gap-2"><input aria-label={t("View name","Mekân veya açı adı")} maxLength={120} value={label} onChange={e=>setLabel(e.target.value)}/><input aria-label={t("Original photo","Orijinal fotoğraf")} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/><button type="button" disabled={busy||!photo||!label.trim()} onClick={upload}>{t("Save photo","Fotoğrafı kaydet")}</button></div>
 {views.map(v=><div key={v.id}><button type="button" onClick={()=>onSelect?.(project,v.id)}>{v.label} · {t("Open for editing","Düzenlemek için aç")}</button><ul>{outputs.filter(o=>o.view_id===v.id).map(o=><li key={o.job_id}>{o.tier} · {o.job_id.slice(0,8)} · {o.action} <button type="button" disabled={busy} onClick={()=>void download(o.job_id)}>{t("Download file","Dosyayı indir")}</button>{o.action==="generate"&&<SpaceDesignExportOrder key={o.job_id+":"+v.id+":"+o.tier} sources={outputs.filter(x=>x.action==="generate"&&x.tier===o.tier).map(x=>({id:x.job_id,label:(views.find(w=>w.id===x.view_id)?.label||x.view_id)+" · "+x.job_id.slice(0,8)}))} token={token} viewId={v.id} referenceJobId={o.job_id} tier={o.tier} language={language}/>}</li>)}</ul></div>)}</>}
 {error&&<p role="alert">{t("Request failed. Please try again.","İşlem başarısız. Lütfen tekrar deneyin.")}</p>}
 </section>;
}
