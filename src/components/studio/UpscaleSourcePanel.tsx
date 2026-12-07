"use client";
import {useEffect,useRef,useState} from "react";
import {supabaseBrowser} from "@/lib/supabase";
import {z} from "zod";
const source=z.object({id:z.string().uuid(),label:z.string().max(130),bytes:z.number().int().min(32).max(50000000),state:z.enum(["not_verified","queued","claimed","verified","rejected"])});
type Source=z.infer<typeof source>;
const targetSchema=z.enum(["1080p","2k","4k"]);
const quoteSchema=z.object({ok:z.literal(true),credits:z.number().int().positive(),planHash:z.string().regex(/^[a-f0-9]{64}$/),target:targetSchema,creditCheck:z.object({ok:z.boolean()}),productionStarted:z.literal(false)});
const historySchema=z.object({ok:z.literal(true),entries:z.array(z.object({id:z.string().uuid(),target:targetSchema,state:z.string(),credits:z.number().int().positive(),attemptState:z.string().nullable(),cancelEnabled:z.boolean()})).max(20)});
type PaidQuote=z.infer<typeof quoteSchema>&{asset:string;id:string};

const estimateSchema=z.object({assetId:z.string().uuid(),durationMs:z.number().int().positive().max(5000),width:z.number().int().positive(),height:z.number().int().positive(),billableSeconds:z.number().int().min(1).max(5),binding:z.literal(false),paidDispatch:z.literal(false),available:z.number().int().nonnegative().nullable().optional(),estimates:z.array(z.object({target:z.enum(["1080p","2k","4k"]),eligible:z.boolean(),credits:z.number().int().positive(),shortfall:z.number().int().nonnegative().nullable().optional()})).length(3)});
export default function UpscaleSourcePanel({owner,project,disabled,tr}:{owner:string;project:string;disabled:boolean;tr:boolean}){
 const [sources,setSources]=useState<Source[]>([]),[selected,setSelected]=useState(""),[enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [estimate,setEstimate]=useState<z.infer<typeof estimateSchema>|null>(null);
 const [target,setTarget]=useState<z.infer<typeof targetSchema>>("1080p"),[paidQuote,setPaidQuote]=useState<PaidQuote|null>(null),[history,setHistory]=useState<z.infer<typeof historySchema>["entries"]>([]),[uncertain,setUncertain]=useState(false);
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
 async function paidRequest(body?:Record<string,unknown>){
  const db=supabaseBrowser(),a=await db.auth.getUser();
  if(!alive.current||a.error||a.data.user?.id!==owner)throw Error("Session changed");
  const session=await db.auth.getSession();
  if(session.data.session?.user.id!==owner||!session.data.session.access_token)throw Error("Sign in");
  const r=await fetch("/api/studio/upscale-customer?project="+encodeURIComponent(project),{method:body?"POST":"GET",headers:{Authorization:"Bearer "+session.data.session.access_token,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
  const d=await r.json(),after=await db.auth.getUser();
  if(!alive.current||after.error||after.data.user?.id!==owner)throw Error("Session changed");
  return {ok:r.ok,data:d};
 }
 async function refreshHistory(){
  const result=await paidRequest();if(!result.ok)throw Error("History unavailable");
  const entries=historySchema.parse(result.data).entries;setHistory(entries);
  if(paidQuote&&entries.some(x=>x.id===paidQuote.id)){setPaidQuote(null);setUncertain(false);}
 }
 async function run(fn:()=>Promise<void>){if(lock.current||disabled)return;lock.current=true;setBusy(true);setMessage("");try{await fn()}catch{if(alive.current)setMessage(t("Source unavailable.","Kaynak alınamadı."))}finally{lock.current=false;if(alive.current)setBusy(false)}}
 async function refresh(){setEstimate(null);const d=await request();const list=z.array(source).max(30).parse(d.sources);setSources(list);setEnabled(d.enabled===true);setSelected(x=>list.some(a=>a.id===x)?x:list[0]?.id||"");}
 const labels:Record<string,string>={not_verified:t("Not verified","Doğrulanmadı"),queued:t("Queued","Sırada"),claimed:t("Checking","Kontrol ediliyor"),verified:t("Verified","Doğrulandı"),rejected:t("Rejected","Reddedildi"),closed:t("Verification not open","Doğrulama henüz açık değil"),denied:t("Source not eligible","Kaynak uygun değil"),limit:t("Daily limit reached","Günlük sınır doldu")};
 return <div className="studio-setting-card" style={{display:"grid",gap:8}}><strong>{t("Upscale source verification","Upscale kaynak doğrulaması")}</strong><small>{t("Save your cloud timeline first. MP4, up to 5 seconds and 50 MB. Verification does not spend credits or generate AI video.","Önce bulut projesini kaydedin. En fazla 5 saniye ve 50 MB MP4. Doğrulama kredi harcamaz ve AI video üretmez.")}</small>
 <button type="button" disabled={disabled||busy} onClick={()=>void run(refresh)}>{t("Load cloud sources","Bulut kaynaklarını getir")}</button>
 {sources.length>0&&<><select aria-label={t("Source video","Kaynak video")} value={selected} disabled={busy||disabled} onChange={e=>{setSelected(e.target.value);setEstimate(null);if(!uncertain)setPaidQuote(null)}}>{sources.map(a=><option key={a.id} value={a.id}>{a.label} · {labels[a.state]}</option>)}</select><button type="button" disabled={!enabled||!selected||busy||disabled} onClick={()=>void run(async()=>{const d=await request(selected);await refresh();setMessage(labels[d.state]||t("Review required","İnceleme gerekli"))})}>{t("Verify source","Kaynağı doğrula")}</button></>}
 {sources.find(s=>s.id===selected)?.state==="verified"&&<button type="button" disabled={disabled||busy} onClick={()=>void run(async()=>{const d=estimateSchema.parse(await request(undefined,selected));if(d.assetId!==selected)throw Error("Estimate scope");setEstimate(d)})}>{t("Preview estimated credits","Tahmini krediyi göster")}</button>}
 {estimate&&estimate.assetId===selected&&<div style={{display:"grid",gap:4}}><small>{t("Draft estimate only. Paid generation is not open.","Yalnızca taslak tahmin. Ücretli üretim henüz açık değil.")}</small><small>{estimate.width}×{estimate.height} · {(estimate.durationMs/1000).toFixed(2)} s</small><small>{estimate.available==null?t("Available balance unavailable.","Kullanılabilir bakiye doğrulanamadı."):t("Available credits: ","Kullanılabilir kredi: ")+estimate.available.toLocaleString(tr?"tr-TR":"en-US")}</small>{estimate.estimates.map(x=><small key={x.target}>{x.target.toUpperCase()} · {x.eligible?x.credits+" "+t("estimated credits","tahmini kredi"):t("Higher resolution required","Daha yüksek hedef çözünürlük gerekli")}{x.eligible&&x.shortfall!=null&&(x.shortfall>0?" · "+t("Missing ","Eksik ")+x.shortfall+" "+t("credits","kredi"):" · "+t("Estimated balance sufficient","Tahmini bakiye yeterli"))}</small>)}{estimate.estimates.some(x=>x.eligible&&x.shortfall!=null&&x.shortfall>0)&&<a href="/dashboard/payment">{t("View credit packages","Kredi paketlerini incele")}</a>}</div>}
 <div style={{display:"grid",gap:4}}><strong>{t("Paid Upscale","Ücretli Upscale")}</strong>
 <small>{t("A server-confirmed quote and explicit approval are required. Availability depends on commercial release.","Sunucu onaylı teklif ve açık onay gerekir. Kullanılabilirlik ticari açılışa bağlıdır.")}</small>
 {sources.find(s=>s.id===selected)?.state==="verified"&&<><select aria-label={t("Target resolution","Hedef çözünürlük")} value={target} disabled={busy||disabled||uncertain} onChange={e=>{setTarget(targetSchema.parse(e.target.value));setPaidQuote(null)}}>{targetSchema.options.map(v=><option key={v} value={v}>{v.toUpperCase()}</option>)}</select>
 <button type="button" disabled={busy||disabled||uncertain} onClick={()=>void run(async()=>{setPaidQuote(null);const res=await paidRequest({action:"quote",project,asset:selected,target});if(!res.ok){setMessage(res.data?.code==="upscale_commercial_closed"?t("Paid production is not open yet.","Ücretli üretim henüz açık değil."):t("Verified quote unavailable.","Onaylı teklif alınamadı."));return;}const q=quoteSchema.parse(res.data);if(q.target!==target)throw Error("Quote mismatch");setPaidQuote({...q,asset:selected,id:crypto.randomUUID()});})}>{t("Get verified quote","Onaylı kredi teklifi al")}</button></>}
 {paidQuote&&<><small>{paidQuote.target.toUpperCase()} · {paidQuote.credits} {t("credits","kredi")}</small>{!paidQuote.creditCheck.ok?<a href="/dashboard/payment">{t("Add credits","Kredi satın al")}</a>:<button type="button" disabled={busy||disabled||uncertain||paidQuote.asset!==selected||paidQuote.target!==target} onClick={()=>{if(!window.confirm(t("Reserve "+paidQuote.credits+" credits and request production?",""+paidQuote.credits+" kredi rezerve edilsin ve üretim talebi oluşturulsun mu?")))return;void run(async()=>{setUncertain(true);try{const res=await paidRequest({action:"reserve",project,asset:paidQuote.asset,target:paidQuote.target,id:paidQuote.id,planHash:paidQuote.planHash,credits:paidQuote.credits,confirm:true});if(res.ok&&res.data?.state==="reserved"&&res.data?.id===paidQuote.id){setMessage(t("Reserved. Check production history.","Kredi ayrıldı. Üretim geçmişini kontrol edin."));}else if(res.data?.state==="insufficient"||res.data?.code==="insufficient_credits"||res.data?.code==="quote_changed"||res.data?.code==="upscale_commercial_closed"){setPaidQuote(null);setUncertain(false);setMessage(t("Request not accepted. Get a fresh quote.","Talep kabul edilmedi. Yeni teklif alın."));return;}await refreshHistory();}catch{setMessage(t("Request outcome unknown. Check history; do not submit again.","Talep sonucu belirsiz. Geçmişi kontrol edin; yeniden göndermeyin."));}});}}>{t("Confirm and reserve credits","Onayla ve kredi ayır")}</button>}</>}
 {uncertain&&<small role="status">{t("Check history before starting another request.","Yeni talep açmadan önce geçmişi kontrol edin.")}</small>}
 <button type="button" disabled={disabled||busy} onClick={()=>void run(refreshHistory)}>{t("Refresh production history","Üretim geçmişini yenile")}</button>
 {history.map(x=><div key={x.id}><small>{x.target.toUpperCase()} · {x.credits} · {({reserved:t("Reserved","Rezerve"),settled:t("Completed","Tamamlandı"),cancelled:t("Cancelled","İptal"),refunded:t("Refunded","İade edildi"),reconcile_required:t("Review required","İnceleme gerekli")} as Record<string,string>)[x.state]||t("Review required","İnceleme gerekli")}{x.attemptState==="processing"?" · "+t("Processing","İşleniyor"):""}</small>{x.cancelEnabled&&<button type="button" disabled={busy||disabled} onClick={()=>{if(window.confirm(t("Cancel this reservation?","Bu rezervasyon iptal edilsin mi?")))void run(async()=>{const res=await paidRequest({action:"cancel",id:x.id,confirm:true});if(!res.ok)throw Error("Cancel unconfirmed");await refreshHistory();});}}>{t("Cancel reservation","Rezervasyonu iptal et")}</button>}</div>)}
 </div>
 {!enabled&&<small>{t("Source verification is not yet open.","Kaynak doğrulama henüz açık değil.")}</small>}<small role="status">{message}</small></div>
}
