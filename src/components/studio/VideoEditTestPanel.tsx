"use client";
import {useEffect,useRef,useState} from "react";
import {supabaseBrowser} from "@/lib/supabase";
import {upscaleGeometryEligible} from "@/lib/studio-video-edit-provider-plan";
import {videoEditStatusPhase,shouldRefreshVideoEditStatus,nextVideoEditStatusDelay} from "@/lib/studio-video-edit-status-policy";
type Source={id:string;label:string;verified:boolean;subtitleVerified?:boolean;durationMs:number|null;width:number|null;height:number|null};
type SubtitleJob={id:string;asset_id:string;state:string;duration_ms:number};
type Job={id:string;operation:string;target:string|null;state:string;credits:number};
type Quote={planHash:string;quoteAvailable:boolean;packageCredits:number|null;creditCheck?:{ok:boolean;shortfall?:number;topUpUrl?:string};reason?:string};
type Delivery={url:string;sha256:string;bytes:number;width:number;height:number;durationMs:number;mime:string};
type Result={reservation:Job&{project_id:string};providerState:string|null;delivery:Delivery|null};
type Input={projectId:string;assetId:string;operation:"enhance"|"upscale";target:"1080p"|"2k"|"4k"};
export default function VideoEditTestPanel({owner,projectId,disabled,onImport,tr=false}:{owner:string;projectId:string;disabled:boolean;onImport:(file:File)=>Promise<void>;tr?:boolean}){
 const t=(en:string,turkish:string)=>tr?turkish:en;
 const [sources,setSources]=useState<Source[]>([]),[jobs,setJobs]=useState<Job[]>([]),[subtitleJobs,setSubtitleJobs]=useState<SubtitleJob[]>([]);
 const [asset,setAsset]=useState(""),[operation,setOperation]=useState<Input["operation"]>("upscale"),[target,setTarget]=useState<Input["target"]>("1080p");
 const [quote,setQuote]=useState<{input:Input;data:Quote;requestId:string}|null>(null);
 const [selected,setSelected]=useState(""),[result,setResult]=useState<Result|null>(null),[message,setMessage]=useState(""),[working,setWorking]=useState(false);
 const lock=useRef(false),alive=useRef(true),epoch=useRef(0);
 const [statusStale,setStatusStale]=useState(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;epoch.current++;}},[]);
 async function request(path:string,body?:unknown){
  const db=supabaseBrowser(),auth=await db.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error("Session changed.");
  const session=await db.auth.getSession();if(session.data.session?.user.id!==owner||!session.data.session.access_token)throw Error("Sign in required.");
  const res=await fetch(path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+session.data.session.access_token,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(20000)});
  const data=await res.json();if(!res.ok||!data.ok)throw Error(String(data.code||"Request unavailable"));
  const verified=await db.auth.getUser();if(verified.error||verified.data.user?.id!==owner||!alive.current)throw Error("Session changed.");
  return data;
 }
 async function run(fn:()=>Promise<void>){if(lock.current||disabled)return;lock.current=true;setWorking(true);setMessage("");try{await fn()}catch(e){if(alive.current)setMessage(e instanceof Error?e.message:"Request failed.")}finally{lock.current=false;if(alive.current)setWorking(false)}}
 async function load(){
  const data=await request("/api/studio/video-edit-sources?project="+encodeURIComponent(projectId));if(data.projectId!==projectId)throw Error("Project changed");
  setSources(data.sources||[]);setJobs(data.jobs||[]);setQuote(null);
 }
 async function status(id:string){
  const e=++epoch.current;
  const data:Result=await request("/api/studio/video-edit-status?id="+encodeURIComponent(id));
  if(data.reservation.project_id!==projectId||data.reservation.id!==id)throw Error("Project changed");
  if(e===epoch.current&&alive.current){setResult(data);setStatusStale(false);}
  return videoEditStatusPhase(data.reservation.state,data.providerState,!!data.delivery);
 }
 useEffect(()=>{
  if(!selected||disabled)return;
  let stop=false,failures=0,timer:ReturnType<typeof setTimeout>|undefined;
  const schedule=(ms:number)=>{if(!stop)timer=setTimeout(refresh,ms);};
  async function refresh(){
   if(stop)return;
   if(lock.current){schedule(10000);return;}
   try{const phase=await status(selected);if(stop)return;failures=0;if(shouldRefreshVideoEditStatus(phase))schedule(nextVideoEditStatusDelay(0));}
   catch{if(stop)return;setStatusStale(true);failures++;if(failures<5)schedule(nextVideoEditStatusDelay(failures));}
  }
  void refresh();
  return()=>{stop=true;epoch.current++;if(timer)clearTimeout(timer)};
 },[selected,disabled]);
 async function loadSubtitleJobs(){const data=await request("/api/studio/subtitle-preparation?project="+encodeURIComponent(projectId));if(data.projectId!==projectId)throw Error("Project changed");setSubtitleJobs(data.jobs||[]);}
 function change(){setQuote(null);}
 const chosenSource=sources.find(s=>s.id===asset&&s.verified);
 const targetEligible=(value:Input["target"])=>!!chosenSource&&upscaleGeometryEligible(chosenSource.width,chosenSource.height,value);
 const quoteAllowed=operation==="upscale"&&targetEligible(target);
 async function importResult(){
  if(!selected)return;
  const fresh:Result=await request("/api/studio/video-edit-status?id="+encodeURIComponent(selected));
  const d=fresh.delivery;
  if(fresh.reservation.project_id!==projectId||fresh.reservation.state!=="settled"||!d||d.mime!=="video/mp4"||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>104857600)throw Error("Verified result unavailable");
  const url=new URL(d.url);
  if(url.origin!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||url.pathname!=="/storage/v1/object/sign/studio-video-edit-results/"+owner+"/"+projectId+"/"+selected+".mp4"||url.username||url.password||url.hash||!url.searchParams.get("token"))throw Error("Delivery scope mismatch");
  const response=await fetch(url,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(60000)});
  if(!response.ok||!response.body)throw Error("Download unavailable");
  const reader=response.body.getReader();let total=0;const chunks:Uint8Array<ArrayBuffer>[]=[];
  try{for(;;){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>d.bytes)throw Error("Delivery size mismatch");chunks.push(new Uint8Array(part.value));}}finally{await reader.cancel().catch(()=>{});}
  if(total!==d.bytes)throw Error("Delivery size mismatch");
  const blob=new Blob(chunks,{type:"video/mp4"}),digest=await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()),hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
  if(hash!==d.sha256)throw Error("Delivery hash mismatch");
  const auth=await supabaseBrowser().auth.getUser();if(!alive.current||auth.error||auth.data.user?.id!==owner)throw Error("Session changed");
  await onImport(new File([blob],"crelavo-"+selected+".mp4",{type:"video/mp4"}));
  setMessage(t("Result passed integrity check and was sent to the timeline.","Sonuç bütünlük kontrolünü geçti ve zaman çizelgesine gönderildi."));
 }
 return <div className="studio-setting-card" style={{display:"grid",gap:7}}>
  <strong>{t("AI Enhance / Upscale — isolated test","AI İyileştirme / Upscale — izole test")}</strong>
  <small>{t("Save the cloud project first. Only verified MP4 sources can be quoted. This preview does not start a paid provider automatically.","Önce bulut projesini kaydedin. Yalnızca doğrulanmış MP4 için teklif alınabilir. Bu önizleme ücretli sağlayıcıyı otomatik başlatmaz.")}</small>
  <button type="button" disabled={disabled||working} onClick={()=>void run(load)}>{t("Refresh cloud sources and jobs","Bulut kaynaklarını ve işleri yenile")}</button>
  <label>{t("Source video","Kaynak video")}<select value={asset} disabled={disabled||working} onChange={e=>{setAsset(e.target.value);change()}}><option value="">{t("Select source","Kaynak seç")}</option>{sources.map(s=><option key={s.id} value={s.id} disabled={!s.verified&&!s.subtitleVerified}>{s.label||s.id} · {s.verified?s.width+"×"+s.height:s.subtitleVerified?t("Subtitle only","Yalnızca altyazı")+" · "+Math.round((s.durationMs||0)/1000)+" s":t("Verification pending","Doğrulama bekliyor")}</option>)}</select></label>
  <label>{t("Operation","İşlem")}<select value={operation} disabled={disabled||working} onChange={e=>{setOperation(e.target.value as Input["operation"]);change()}}><option value="enhance" disabled>{t("Enhance — pending validation","Enhance — doğrulama bekliyor")}</option><option value="upscale">Upscale</option></select></label>
  <label>{t("Resolution · 30 FPS","Çözünürlük · 30 FPS")}<select value={target} disabled={disabled||working} onChange={e=>{setTarget(e.target.value as Input["target"]);change()}}><option value="1080p" disabled={!!chosenSource&&!targetEligible("1080p")}>1080p</option><option value="2k" disabled={!!chosenSource&&!targetEligible("2k")}>2K</option><option value="4k" disabled={!!chosenSource&&!targetEligible("4k")}>4K</option></select></label>
  {chosenSource&&!quoteAllowed&&<small role="status">{t("Select a resolution higher than the source. Same-resolution enhancement is not yet validated.","Kaynak videodan daha yüksek çözünürlük seçin. Aynı çözünürlükte iyileştirme henüz doğrulanmadı.")}</small>}
  <button type="button" disabled={disabled||working||!quoteAllowed} onClick={()=>void run(async()=>{const input={projectId,assetId:asset,operation,target};const data=await request("/api/studio/video-edit-quote",input);setQuote({input,data,requestId:crypto.randomUUID()});})}>{t("Get credit quote","Kredi teklifi al")}</button>
  {quote&&<><small>{quote.data.quoteAvailable?String(quote.data.packageCredits)+" "+t("credits","kredi"):quote.data.reason==="upscale_requires_higher_resolution"?t("Choose a higher resolution","Daha yüksek çözünürlük seçin"):quote.data.reason==="enhance_provider_validation_required"?t("Enhancement validation pending","İyileştirme doğrulaması bekleniyor"):t("Verified tariff unavailable","Doğrulanmış tarife yok")}</small>{quote.data.creditCheck?.ok===false&&<small>{t("Insufficient credits","Yetersiz kredi")}{quote.data.creditCheck.shortfall?" · "+quote.data.creditCheck.shortfall:""}</small>}
   <button type="button" disabled={disabled||working||!quote.data.quoteAvailable||quote.data.creditCheck?.ok!==true} onClick={()=>void run(async()=>{if(!window.confirm(t("Reserve "+quote.data.packageCredits+" test credits?"," "+quote.data.packageCredits+" test kredisi rezerve edilsin mi?")))return;const data=await request("/api/studio/video-edit-quote",{input:quote.input,approval:{requestId:quote.requestId,planHash:quote.data.planHash,approved:true}});setSelected(data.reservation.id);setQuote(null);await status(data.reservation.id);})}>{t("Approve test reservation","Test rezervasyonunu onayla")}</button></>}
  <label>{t("Previous jobs","Önceki işler")}<select value={selected} disabled={disabled||working} onChange={e=>{setResult(null);setStatusStale(false);setSelected(e.target.value);}}><option value="">{t("Select job","İş seç")}</option>{selected&&!jobs.some(j=>j.id===selected)&&<option value={selected}>{selected.slice(0,8)}</option>}{jobs.map(j=><option key={j.id} value={j.id}>{j.operation} · {j.target} · {j.state}</option>)}</select></label>
  {selected&&<button type="button" disabled={disabled||working} onClick={()=>void run(async()=>{await status(selected);})}>{t("Refresh status","Durumu yenile")}</button>}
  {statusStale&&selected&&<small role="status">{t("Status temporarily unavailable. Last verified state may be outdated; refresh status to check again.","Durum geçici olarak alınamıyor. Son doğrulanan bilgi eski olabilir; tekrar kontrol etmek için durumu yenileyin.")}</small>}
  {result&&result.reservation.id===selected&&<><small role="status">{({queued:t("Queued — awaiting release","Sırada — üretim onayı bekleniyor"),processing:t("Processing","İşleniyor"),verification:t("Verifying result and cost","Sonuç ve maliyet doğrulanıyor"),review:t("Review required — no automatic resubmission","İnceleme gerekli — otomatik yeniden üretim yok"),ready:t("Verified result ready","Doğrulanmış sonuç hazır"),refunded:t("Credits released","Krediler iade edildi"),cancelled:t("Cancelled","İptal edildi")})[videoEditStatusPhase(result.reservation.state,result.providerState,!!result.delivery)]}</small>{result.delivery&&<button type="button" disabled={disabled||working} onClick={()=>void run(importResult)}>{t("Verify and add result to timeline","Sonucu doğrula ve zaman çizelgesine ekle")}</button>}</>}
  <div style={{display:"grid",gap:6,borderTop:"1px solid var(--line)",paddingTop:8}}><strong>{t("Subtitle preparation","Altyazı hazırlığı")}</strong><small>{t("Queues audio preparation only. No credits are charged or AI transcription started.","Yalnızca ses hazırlama işi oluşturur. Kredi tahsil edilmez ve AI transkripsiyonu başlatılmaz.")}</small><button type="button" disabled={disabled||working||!sources.some(s=>s.id===asset&&(s.verified||s.subtitleVerified))} onClick={()=>void run(async()=>{const data=await request("/api/studio/subtitle-preparation",{projectId,assetId:asset});setMessage(t("Preparation job: ","Hazırlama işi: ")+data.job.state);await loadSubtitleJobs();})}>{t("Queue subtitle preparation","Altyazı hazırlığını sıraya al")}</button><button type="button" disabled={disabled||working} onClick={()=>void run(loadSubtitleJobs)}>{t("Refresh subtitle jobs","Altyazı işlerini yenile")}</button>{subtitleJobs.map(j=><small key={j.id}>{sources.find(s=>s.id===j.asset_id)?.label||j.asset_id.slice(0,8)} · {({queued:t("Queued","Sırada"),preparing:t("Preparing","Hazırlanıyor"),prepared:t("Audio prepared","Ses hazır"),review_required:t("Review required","İnceleme gerekli")} as Record<string,string>)[j.state]||j.state} · {Math.round(j.duration_ms/1000)} s</small>)}</div>
  {message&&<small role="status">{message}</small>}
 </div>;
}
