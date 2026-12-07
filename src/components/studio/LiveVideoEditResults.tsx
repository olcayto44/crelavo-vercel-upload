"use client";
import {useEffect,useRef,useState} from "react";
import {supabaseBrowser} from "@/lib/supabase";
import UpscaleSourcePanel from "./UpscaleSourcePanel";
import {checkedLiveEditUrl,publicEditResult,type PublicEditResult} from "@/lib/studio-video-edit-live-results";
export default function LiveVideoEditResults({owner,project,disabled,tr,onImport}:{owner:string;project:string;disabled:boolean;tr:boolean;onImport:(file:File,allowed:()=>boolean)=>Promise<boolean>}){
 const [items,setItems]=useState<PublicEditResult[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[progress,setProgress]=useState(0);
 const alive=useRef(true),lock=useRef(false);useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const t=(en:string,tu:string)=>tr?tu:en;
 async function check(){const a=await supabaseBrowser().auth.getUser();if(!alive.current||a.error||a.data.user?.id!==owner)throw Error("Session changed");}
 async function request(id?:string){
  await check();const s=await supabaseBrowser().auth.getSession();if(s.data.session?.user.id!==owner||!s.data.session.access_token)throw Error("Sign in");
  const r=await fetch("/api/studio/video-edit-live-results?project="+encodeURIComponent(project)+(id?"&id="+encodeURIComponent(id):""),{headers:{Authorization:"Bearer "+s.data.session.access_token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
  const d=await r.json();if(!r.ok||d.ok!==true||d.projectId!==project||d.dispatchEnabled!==false)throw Error("Result unavailable");await check();return d;
 }
 async function run(fn:()=>Promise<void>){if(lock.current||disabled)return;lock.current=true;setBusy(true);setProgress(0);setMessage("");try{await fn()}catch{if(alive.current)setMessage(t("Result unavailable or verification failed.","Sonuç alınamadı veya doğrulama başarısız."))}finally{lock.current=false;if(alive.current)setBusy(false)}}
 async function fileFor(item:PublicEditResult){
  const d=await request(item.id),meta=publicEditResult.parse(d.item);if(JSON.stringify(meta)!==JSON.stringify(item))throw Error("Result changed");
  const u=checkedLiveEditUrl(meta,owner,project,d.url),r=await fetch(u,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(60000)});
  if(!r.ok||!r.body||r.headers.get("content-type")?.split(";")[0].trim()!=="video/mp4")throw Error("Download unavailable");
  const reader=r.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let bytes=0;
  try{for(;;){const p=await reader.read();if(p.done)break;bytes+=p.value.length;if(bytes>meta.bytes)throw Error("Size mismatch");parts.push(new Uint8Array(p.value));if(alive.current)setProgress(Math.floor(bytes/meta.bytes*100));}}finally{await reader.cancel().catch(()=>{})}
  if(bytes!==meta.bytes)throw Error("Size mismatch");
  const f=new File(parts,"crelavo-upscale-"+meta.id+".mp4",{type:"video/mp4"});
  const h=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await f.arrayBuffer())),x=>x.toString(16).padStart(2,"0")).join("");
  if(h!==meta.sha256)throw Error("Hash mismatch");await check();return f;
 }
 return <div className="studio-setting-card" style={{display:"grid",gap:8}}><UpscaleSourcePanel owner={owner} project={project} disabled={disabled||busy} tr={tr}/><strong>{t("Verified Upscale results","Doğrulanmış Upscale sonuçları")}</strong>
 <small>{t("Only completed, settled, verified results. No new AI charge.","Yalnızca tamamlanmış, kredisi sonuçlandırılmış ve doğrulanmış çıktılar. Yeni AI ücreti yok.")}</small>
 <button type="button" disabled={disabled||busy} onClick={()=>void run(async()=>{const d=await request();if(!Array.isArray(d.items)||d.items.length>20)throw Error("List scope");setItems(d.items.map((x:unknown)=>publicEditResult.parse(x)));setMessage(d.items.length?t("Library updated.","Sonuçlar güncellendi."):t("No verified results yet.","Henüz doğrulanmış sonuç yok."))})}>{t("Load results","Sonuçları getir")}</button>
 {items.map(item=><div key={item.id} style={{display:"grid",gap:4}}><small>{item.target.toUpperCase()} · {item.width}×{item.height} · {(item.durationMs/1000).toFixed(2)} s</small><button type="button" disabled={disabled||busy} onClick={()=>void run(async()=>{const f=await fileFor(item);await check();const u=URL.createObjectURL(f),a=document.createElement("a");a.href=u;a.download=f.name;document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(u),1000);setMessage(t("Verified download.","Doğrulanmış indirme."))})}>{t("Verify and download","Doğrula ve indir")}</button><button type="button" disabled={disabled||busy} onClick={()=>void run(async()=>{const f=await fileFor(item);if(!await onImport(f,()=>alive.current))throw Error("Import failed");setMessage(t("Added to timeline.","Zaman çizelgesine eklendi."))})}>{t("Add to timeline","Zaman çizelgesine ekle")}</button></div>)}
 {busy&&<progress value={progress} max={100}/>}<small role="status">{message}</small></div>;
}
