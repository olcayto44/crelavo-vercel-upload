"use client";
import {useEffect,useRef,useState} from "react";
import {supabaseBrowser} from "@/lib/supabase";
import {checkedSpecialDeliveryUrl,specialDeliveryMeta,type SpecialDeliveryMeta} from "@/lib/studio-special-live-delivery";
import {parseVerifiedResultSrt} from "@/lib/studio-video-result-library";
import type {CaptionCue} from "@/lib/studio-editor-caption-import";
type Props={owner:string;project:string;disabled:boolean;tr:boolean;onImport:(file:File,allowed:()=>boolean)=>Promise<boolean>;onCaptions:(cues:CaptionCue[],name:string,sourceSha:string,allowed:()=>boolean)=>Promise<boolean>};
export default function SpecialVideoEditResults({owner,project,disabled,tr,onImport,onCaptions}:Props){
 const [items,setItems]=useState<SpecialDeliveryMeta[]>([]),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[progress,setProgress]=useState(0);
 const alive=useRef(true),lock=useRef(false);useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const t=(en:string,tu:string)=>tr?tu:en;
 const labels={enhance:t("Enhance","Video iyileştirme"),background:t("Background removal","Arka plan kaldırma"),object:t("Object removal","Obje kaldırma"),subtitles:t("AI captions","AI altyazı")};
 async function check(){const db=supabaseBrowser(),a=await db.auth.getUser();if(!alive.current||a.error||a.data.user?.id!==owner)throw Error("Session changed");}
 async function request(id?:string){
  await check();const s=await supabaseBrowser().auth.getSession();if(s.data.session?.user.id!==owner||!s.data.session.access_token)throw Error("Sign in");
  const r=await fetch("/api/studio/video-edit-special-results?project="+encodeURIComponent(project)+(id?"&id="+encodeURIComponent(id):""),{headers:{Authorization:"Bearer "+s.data.session.access_token},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
  const d=await r.json();if(!r.ok||d.ok!==true||d.projectId!==project)throw Error("Result unavailable");await check();return d;
 }
 async function run(fn:()=>Promise<void>){if(lock.current||disabled)return;lock.current=true;setBusy(true);setProgress(0);setStatus("");try{await fn()}catch{if(alive.current)setStatus(t("Result verification or import failed.","Sonuç doğrulanamadı veya aktarılamadı."))}finally{lock.current=false;if(alive.current)setBusy(false)}}
 async function fileFor(item:SpecialDeliveryMeta){
  const d=await request(item.id),meta=specialDeliveryMeta.parse(d.item);if(JSON.stringify(meta)!==JSON.stringify(item))throw Error("Result changed");
  const u=checkedSpecialDeliveryUrl(meta,owner,project,d.url),r=await fetch(u,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(60000)});
  if(!r.ok||!r.body||r.headers.get("content-type")?.split(";")[0].trim()!==meta.mime)throw Error("Download unavailable");
  const reader=r.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let bytes=0;
  try{for(;;){const x=await reader.read();if(x.done)break;bytes+=x.value.length;if(bytes>meta.bytes)throw Error("Size mismatch");parts.push(new Uint8Array(x.value));if(alive.current)setProgress(Math.floor(bytes/meta.bytes*100));}}finally{await reader.cancel().catch(()=>{})}
  if(bytes!==meta.bytes)throw Error("Size mismatch");
  const file=new File(parts,"crelavo-"+meta.operation+"-"+meta.id.slice(0,8)+"."+meta.path.split(".").at(-1),{type:meta.mime});
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer())),x=>x.toString(16).padStart(2,"0")).join("");
  if(hash!==meta.sha256)throw Error("Hash mismatch");await check();return file;
 }
 return <div className="studio-setting-card" style={{display:"grid",gap:8}}><strong>{t("Verified AI editing results","Doğrulanmış AI düzenleme sonuçları")}</strong>
 <small>{t("Only completed, reviewed and settled results. Loading or importing does not generate new AI output.","Yalnızca tamamlanan, incelenen ve tahsilatı sonuçlanan çıktılar. Yükleme ve aktarım yeni AI üretimi başlatmaz.")}</small>
 <button type="button" disabled={disabled||busy} onClick={()=>void run(async()=>{const d=await request();if(!Array.isArray(d.items)||d.items.length>20)throw Error("List scope");setItems(d.items.map((x:unknown)=>specialDeliveryMeta.parse(x)));setStatus(d.items.length?t("Results updated.","Sonuçlar güncellendi."):t("No verified AI editing results yet.","Henüz doğrulanmış AI düzenleme sonucu yok."))})}>{t("Load AI editing results","AI düzenleme sonuçlarını getir")}</button>
 {items.map(item=><div key={item.id} style={{display:"grid",gap:4}}><small>{labels[item.operation]} · {(item.durationMs/1000).toFixed(2)} s · {item.mime==="application/x-subrip"?"SRT":item.mime==="video/webm"?"WebM":"MP4"}</small>
 <button type="button" disabled={disabled||busy} onClick={()=>void run(async()=>{const f=await fileFor(item);await check();const u=URL.createObjectURL(f),a=document.createElement("a");a.href=u;a.download=f.name;document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(u),1000);setStatus(t("Verified download.","Doğrulanmış indirme."))})}>{t("Verify and download","Doğrula ve indir")}</button>
 <button type="button" disabled={disabled||busy} onClick={()=>void run(async()=>{const f=await fileFor(item);if(item.operation==="subtitles"){const cues=parseVerifiedResultSrt(await f.text(),item.durationMs);if(cues.length!==item.captionCount||!await onCaptions(cues,f.name,item.sourceSha,()=>alive.current))throw Error("Caption import failed");}else if(!await onImport(f,()=>alive.current))throw Error("Video import failed");setStatus(t("Added to timeline.","Zaman çizelgesine eklendi."))})}>{item.operation==="subtitles"?t("Apply to matching source clip","Eşleşen kaynak klibe uygula"):t("Add to timeline","Zaman çizelgesine ekle")}</button></div>)}
 {busy&&<progress value={progress} max={100}/>}<small role="status">{status}</small></div>;
}
