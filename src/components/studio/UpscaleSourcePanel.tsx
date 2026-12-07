"use client";
import {useEffect,useRef,useState} from "react";
import {supabaseBrowser} from "@/lib/supabase";
import {z} from "zod";
const source=z.object({id:z.string().uuid(),label:z.string().max(130),bytes:z.number().int().min(32).max(50000000),state:z.enum(["not_verified","queued","claimed","verified","rejected"])});
type Source=z.infer<typeof source>;
const estimateSchema=z.object({assetId:z.string().uuid(),durationMs:z.number().int().positive().max(5000),width:z.number().int().positive(),height:z.number().int().positive(),billableSeconds:z.number().int().min(1).max(5),binding:z.literal(false),paidDispatch:z.literal(false),estimates:z.array(z.object({target:z.enum(["1080p","2k","4k"]),eligible:z.boolean(),credits:z.number().int().positive()})).length(3)});
export default function UpscaleSourcePanel({owner,project,disabled,tr}:{owner:string;project:string;disabled:boolean;tr:boolean}){
 const [sources,setSources]=useState<Source[]>([]),[selected,setSelected]=useState(""),[enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [estimate,setEstimate]=useState<z.infer<typeof estimateSchema>|null>(null);
 const alive=useRef(true),lock=useRef(false);useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const t=(en:string,tu:string)=>tr?tu:en;
 async function request(asset?:string,estimateAsset?:string){
  const db=supabaseBrowser(),a=await db.auth.getUser();if(!alive.current||a.error||a.data.user?.id!==owner)throw Error("Session changed");
  const session=await db.auth.getSession();if(session.data.session?.user.id!==owner||!session.data.session.access_token)throw Error("Sign in");
  const r=await fetch("/api/studio/upscale-source?project="+encodeURIComponent(project)+(estimateAsset?"&asset="+encodeURIComponent(estimateAsset):""),{method:asset?"POST":"GET",headers:{Authorization:"Bearer "+session.data.session.access_token,...(asset?{"Content-Type":"application/json"}:{})},body:asset?JSON.stringify({project,asset}):undefined,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
  const d=await r.json(),after=await db.auth.getUser();
  if(!r.ok||!d.ok||d.projectId!==project||d.paidDispatch!==false||!alive.current||after.error||after.data.user?.id!==owner)throw Error("Source unavailable");
  return d;
 }
 async function run(fn:()=>Promise<void>){if(lock.current||disabled)return;lock.current=true;setBusy(true);setMessage("");try{await fn()}catch{if(alive.current)setMessage(t("Source unavailable.","Kaynak alınamadı."))}finally{lock.current=false;if(alive.current)setBusy(false)}}
 async function refresh(){setEstimate(null);const d=await request();const list=z.array(source).max(30).parse(d.sources);setSources(list);setEnabled(d.enabled===true);setSelected(x=>list.some(a=>a.id===x)?x:list[0]?.id||"");}
 const labels:Record<string,string>={not_verified:t("Not verified","Doğrulanmadı"),queued:t("Queued","Sırada"),claimed:t("Checking","Kontrol ediliyor"),verified:t("Verified","Doğrulandı"),rejected:t("Rejected","Reddedildi"),closed:t("Verification not open","Doğrulama henüz açık değil"),denied:t("Source not eligible","Kaynak uygun değil"),limit:t("Daily limit reached","Günlük sınır doldu")};
 return <div className="studio-setting-card" style={{display:"grid",gap:8}}><strong>{t("Upscale source verification","Upscale kaynak doğrulaması")}</strong><small>{t("Save your cloud timeline first. MP4, up to 5 seconds and 50 MB. Verification does not spend credits or generate AI video.","Önce bulut projesini kaydedin. En fazla 5 saniye ve 50 MB MP4. Doğrulama kredi harcamaz ve AI video üretmez.")}</small>
 <button type="button" disabled={disabled||busy} onClick={()=>void run(refresh)}>{t("Load cloud sources","Bulut kaynaklarını getir")}</button>
 {sources.length>0&&<><select aria-label={t("Source video","Kaynak video")} value={selected} disabled={busy||disabled} onChange={e=>{setSelected(e.target.value);setEstimate(null)}}>{sources.map(a=><option key={a.id} value={a.id}>{a.label} · {labels[a.state]}</option>)}</select><button type="button" disabled={!enabled||!selected||busy||disabled} onClick={()=>void run(async()=>{const d=await request(selected);await refresh();setMessage(labels[d.state]||t("Review required","İnceleme gerekli"))})}>{t("Verify source","Kaynağı doğrula")}</button></>}
 {sources.find(s=>s.id===selected)?.state==="verified"&&<button type="button" disabled={disabled||busy} onClick={()=>void run(async()=>{const d=estimateSchema.parse(await request(undefined,selected));if(d.assetId!==selected)throw Error("Estimate scope");setEstimate(d)})}>{t("Preview estimated credits","Tahmini krediyi göster")}</button>}
 {estimate&&estimate.assetId===selected&&<div style={{display:"grid",gap:4}}><small>{t("Draft estimate only. Paid generation is not open.","Yalnızca taslak tahmin. Ücretli üretim henüz açık değil.")}</small><small>{estimate.width}×{estimate.height} · {(estimate.durationMs/1000).toFixed(2)} s</small>{estimate.estimates.map(x=><small key={x.target}>{x.target.toUpperCase()} · {x.eligible?x.credits+" "+t("estimated credits","tahmini kredi"):t("Higher resolution required","Daha yüksek hedef çözünürlük gerekli")}</small>)}</div>}
 {!enabled&&<small>{t("Source verification is not yet open.","Kaynak doğrulama henüz açık değil.")}</small>}<small role="status">{message}</small></div>
}
