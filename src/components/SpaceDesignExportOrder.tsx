"use client";
import {useState} from "react";
type Action="hd"|"2k"|"4k"|"presentation"|"transition"|"animation";
type Props={sources?:{id:string;label:string}[];token:string;viewId:string;referenceJobId:string;tier:"economy"|"standard"|"luxury"|"ultra";language:string};
type Quote={credits?:number;availableForPurchase?:boolean;dispatchEnabled?:boolean};
export default function SpaceDesignExportOrder(p:Props){
 const tr=p.language==="tr";
 const [action,setAction]=useState<Action>("hd"),[quote,setQuote]=useState<Quote|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[jobId,setJobId]=useState<string|null>(null);
 const [brandName,setBrandName]=useState(""),[direction,setDirection]=useState<"left"|"right">("left");
 const [duration,setDuration]=useState<5|10|15>(5);
 const [logoId,setLogoId]=useState<string|undefined>();
 const [sourceJobIds,setSourceJobIds]=useState<string[]>([p.referenceJobId]);
 const headers={Authorization:"Bearer "+p.token};
 async function uploadLogo(file:File){
 if(busy||jobId)return;
 setBusy(true);setQuote(null);setLogoId(undefined);setMessage("");
 try{const form=new FormData();form.append("logo",file);const r=await fetch("/api/studio/space-design/logo",{method:"POST",headers,body:form});const d=await r.json();if(!r.ok||!/^[a-f0-9]{64}$/.test(d.logoId))throw Error();setLogoId(d.logoId);setMessage(tr?"Logo kaydedildi.":"Logo saved.");}catch{setMessage(tr?"Logo yüklenemedi.":"Logo upload failed.");}finally{setBusy(false);}
 }
 async function getQuote(){
 setBusy(true);setQuote(null);setMessage("");
 try{const r=await fetch("/api/studio/space-design/quote?action="+action+(action==="presentation"?"&pages="+sourceJobIds.length:action==="animation"?"&seconds="+duration:""),{headers,cache:"no-store"});const q=await r.json();if(!r.ok)throw Error();setQuote(q);if(!q.availableForPurchase||!q.dispatchEnabled)setMessage(tr?"Ücretli üretim henüz açık değil.":"Paid production is not enabled yet.");}
 catch{setMessage(tr?"Kredi teklifi şu anda alınamıyor.":"Credit quote unavailable.");}finally{setBusy(false);}
 }
 async function submit(){
 if(busy||!quote?.availableForPurchase||!quote.dispatchEnabled||!Number.isSafeInteger(quote.credits)||!quote.credits||quote.credits<1)return;
 const id=jobId??crypto.randomUUID();setJobId(id);setBusy(true);
 try{const r=await fetch("/api/studio/space-design/orders",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({jobId:id,viewId:p.viewId,referenceJobId:p.referenceJobId,tier:p.tier,action,approvedCredits:quote.credits,...(action==="presentation"?{options:{brandName,logoId,sourceJobIds,language:["en","tr","de","fr","es","ar","zh"].includes(p.language)?p.language:"en"}}:action==="transition"?{options:{direction}}:action==="animation"?{options:{duration}}:{})})});const result=await r.json();if(!r.ok)throw Error();setMessage((tr?"Talep durumu: ":"Order status: ")+String(result.state));setQuote(null);}
 catch{setMessage(tr?"Talep doğrulanamadı. Aynı talep kimliğiyle tekrar deneyin.":"Order unconfirmed. Retry with the same request ID.");}finally{setBusy(false);}
 }
 return <section className="space-y-3 rounded-xl border border-white/15 p-4"><h3>{tr?"Ücretli dosya teslimatı":"Paid file export"}</h3><select aria-label={tr?"Çözünürlük":"Resolution"} value={action} disabled={busy||!!jobId} onChange={e=>{setAction(e.target.value as Action);setQuote(null);setMessage("");}}><option value="hd">HD</option><option value="2k">2K</option><option value="4k">4K</option><option value="presentation">PDF</option><option value="transition">MP4</option><option value="animation">MAGI-2 AI</option></select>{action==="presentation"&&<input maxLength={100} disabled={busy||!!jobId} aria-label={tr?"Firma adı":"Brand name"} value={brandName} onChange={e=>{setBrandName(e.target.value);setQuote(null);}}/>}{action==="presentation"&&<fieldset><legend>{tr?"PDF sayfaları":"PDF pages"}</legend>{(p.sources||[]).map(source=><label key={source.id}><input type="checkbox" checked={sourceJobIds.includes(source.id)} disabled={busy||!!jobId||source.id===p.referenceJobId||(!sourceJobIds.includes(source.id)&&sourceJobIds.length>=24)} onChange={e=>{setSourceJobIds(ids=>e.target.checked?[...ids,source.id]:ids.filter(id=>id!==source.id));setQuote(null);}}/>{source.label}</label>)}<p>{sourceJobIds.length}/24</p></fieldset>}{action==="presentation"&&<div><label>{tr?"Firma logosu (isteğe bağlı)":"Company logo (optional)"}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||!!jobId} onChange={e=>{const f=e.target.files?.[0];if(f)void uploadLogo(f);}}/></label>{logoId&&<button type="button" disabled={busy||!!jobId} onClick={()=>{setLogoId(undefined);setQuote(null);}}>{tr?"Logoyu kaldır":"Remove logo"}</button>}</div>}{action==="transition"&&<select disabled={busy||!!jobId} aria-label={tr?"Perde yönü":"Wipe direction"} value={direction} onChange={e=>{setDirection(e.target.value as "left"|"right");setQuote(null);}}><option value="left">{tr?"Sola":"Left"}</option><option value="right">{tr?"Sağa":"Right"}</option></select>}{action==="animation"&&<select aria-label={tr?"Video süresi":"Video duration"} value={duration} disabled={busy||!!jobId} onChange={e=>{setDuration(Number(e.target.value) as 5|10|15);setQuote(null);}}>{[5,10,15].map(n=><option key={n} value={n}>{n} {tr?"saniye":"seconds"}</option>)}</select>}<button type="button" disabled={busy||!!jobId} onClick={getQuote}>{tr?"Kredi teklifini gör":"Get credit quote"}</button>{quote?.credits&&<p>{quote.credits} {tr?"kredi":"credits"}</p>}{quote?.availableForPurchase&&quote.dispatchEnabled&&<button type="button" disabled={busy} onClick={submit}>{tr?"Krediyi onayla ve üret":"Approve credits and produce"}</button>}<p role="status">{message}</p></section>;
}
// Mount only with an owned captured design and key by immutable view/source/tier.
// Current quote endpoint keeps commercial dispatch disabled.
