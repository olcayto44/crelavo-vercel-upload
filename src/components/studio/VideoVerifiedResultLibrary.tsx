"use client";
import {useEffect,useRef,useState} from "react";
import {supabaseBrowser} from "@/lib/supabase";
import {checkedResultUrl,validateResultMeta,type ResultMeta} from "@/lib/studio-video-result-library";
export type VerifiedImport={meta:ResultMeta;file:File;captions?:{meta:ResultMeta;file:File}};
export default function VideoVerifiedResultLibrary({owner,projectId,disabled,tr,onImport}:{owner:string;projectId:string;disabled:boolean;tr:boolean;onImport:(items:VerifiedImport[])=>Promise<void>}){
 const t=(en:string,tu:string)=>tr?tu:en,[items,setItems]=useState<ResultMeta[]>([]),[working,setWorking]=useState(false),[message,setMessage]=useState(""),[progress,setProgress]=useState(0);
 const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function checkOwner(){const a=await supabaseBrowser().auth.getUser();if(!alive.current||a.error||a.data.user?.id!==owner)throw Error("Session changed");}
 async function request(id?:string){
  await checkOwner();const s=await supabaseBrowser().auth.getSession();if(s.data.session?.user.id!==owner||!s.data.session.access_token)throw Error("Sign in");
  const r=await fetch("/api/studio/video-edit-results?project="+encodeURIComponent(projectId)+(id?"&id="+encodeURIComponent(id):""),{headers:{Authorization:"Bearer "+s.data.session.access_token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
  const data=await r.json();if(!r.ok||data.ok!==true||data.projectId!==projectId||data.dispatchEnabled!==false)throw Error("Verified results unavailable");await checkOwner();return data;
 }
 async function run(fn:()=>Promise<void>){if(lock.current||disabled)return;lock.current=true;setWorking(true);setProgress(0);setMessage("");try{await fn()}catch(e){if(alive.current)setMessage(e instanceof Error?e.message:"Request failed")}finally{lock.current=false;if(alive.current)setWorking(false)}}
 async function getFile(item:ResultMeta){
  const fresh=await request(item.id),meta=validateResultMeta(fresh.item,owner,projectId);
  if(JSON.stringify(meta)!==JSON.stringify(item))throw Error("Result changed. Refresh library.");
  const url=checkedResultUrl(meta,owner,projectId,fresh.url),r=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(60000)});
  if(!r.ok||!r.body)throw Error("Download unavailable");
  const parts:Uint8Array<ArrayBuffer>[]=[];let received=0;const reader=r.body.getReader();
  try{for(;;){const p=await reader.read();if(p.done)break;received+=p.value.length;if(received>meta.bytes)throw Error("Size mismatch");parts.push(new Uint8Array(p.value));if(alive.current)setProgress(Math.floor(received/meta.bytes*100));}}finally{await reader.cancel().catch(()=>{})}
  if(received!==meta.bytes)throw Error("Size mismatch");
  const blob=new Blob(parts,{type:meta.mime}),digest=await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()),hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
  if(hash!==meta.sha256)throw Error("Hash mismatch");await checkOwner();
  return {meta,file:new File([blob],"crelavo-"+meta.id+(meta.mime==="video/mp4"?".mp4":meta.mime==="video/webm"?".webm":".srt"),{type:meta.mime})};
 }
 async function importItems(videos:ResultMeta[]){
  if(!videos.length||videos.length>2||videos.some(x=>x.mime==="text/plain"))throw Error("Invalid import");
  const result:VerifiedImport[]=[];
  for(const v of videos){const pair=v.pairId?items.find(x=>x.pairId===v.pairId&&x.mime==="text/plain"):undefined;if(v.pairId&&!pair)throw Error("Subtitle pair missing");const f=await getFile(v);result.push({...f,...(pair?{captions:await getFile(pair)}:{})});}
  await checkOwner();await onImport(result);setMessage(t("Verified result added and saved to the local recovery copy.","Doğrulanmış sonuç eklendi ve yerel kurtarma kopyasına kaydedildi."));
 }
 const paired=items.filter(x=>x.pairId&&x.mime==="video/mp4");
 return <div className="studio-setting-card" style={{display:"grid",gap:8}}><strong>{t("Verified AI results — isolated acceptance","Doğrulanmış AI sonuçları — izole kabul testi")}</strong><small>{t("Existing test outputs only. No production or credit charge. Quality review may still be required.","Yalnızca mevcut test çıktıları. Yeni üretim veya kredi tahsilatı yoktur. Görsel kalite kontrolü gerekebilir.")}</small>
 <button type="button" disabled={disabled||working} onClick={()=>void run(async()=>{const data=await request();if(!Array.isArray(data.items)||data.items.length>20)throw Error("Invalid result list");setItems(data.items.map((d:unknown)=>validateResultMeta(d,owner,projectId)));setMessage(t("Library updated.","Sonuç kitaplığı yenilendi."))})}>{t("Load verified results","Doğrulanmış sonuçları getir")}</button>
 {items.map(item=><div key={item.id} style={{display:"grid",gap:4,borderTop:"1px solid var(--line)",paddingTop:6}}><small>{item.label} · {(item.durationMs/1000).toFixed(2)}s · {(item.bytes/1000000).toFixed(2)} MB</small>
 <button type="button" disabled={disabled||working} onClick={()=>void run(async()=>{const result=await getFile(item);const u=URL.createObjectURL(result.file),a=document.createElement("a");a.href=u;a.download=result.file.name;document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(u),1000);setMessage(t("Verified download.","Doğrulanmış indirme."))})}>{t("Verify and download","Doğrula ve indir")}</button>
 {item.mime!=="text/plain"&&<button type="button" disabled={disabled||working} onClick={()=>void run(()=>importItems([item]))}>{item.pairId?t("Import clip with subtitles","Klip ve altyazıyı ekle"):t("Import video","Videoyu ekle")}</button>}</div>)}
 {paired.length===2&&<button type="button" disabled={disabled||working} onClick={()=>void run(()=>importItems(paired))}>{t("Import both AI clips and captions","İki AI klibi ve altyazılarını birlikte ekle")}</button>}
 {working&&<progress value={progress} max={100} aria-label={t("Verified download progress","Doğrulama ve indirme ilerlemesi")}/>}
 {message&&<small role="status">{message}</small>}</div>;
}
