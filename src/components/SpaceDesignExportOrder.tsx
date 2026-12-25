"use client";
import {useState} from "react";
type Action="hd"|"2k"|"4k";
type Props={token:string;viewId:string;referenceJobId:string;tier:"economy"|"standard"|"luxury"|"ultra";language:string};
type Quote={credits?:number;availableForPurchase?:boolean;dispatchEnabled?:boolean};
export default function SpaceDesignExportOrder(p:Props){
 const tr=p.language==="tr";
 const [action,setAction]=useState<Action>("hd"),[quote,setQuote]=useState<Quote|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[jobId,setJobId]=useState<string|null>(null);
 const headers={Authorization:"Bearer "+p.token};
 async function getQuote(){
 setBusy(true);setQuote(null);setMessage("");
 try{const r=await fetch("/api/studio/space-design/quote?action="+action,{headers,cache:"no-store"});const q=await r.json();if(!r.ok)throw Error();setQuote(q);if(!q.availableForPurchase||!q.dispatchEnabled)setMessage(tr?"Ücretli üretim henüz açık değil.":"Paid production is not enabled yet.");}
 catch{setMessage(tr?"Kredi teklifi şu anda alınamıyor.":"Credit quote unavailable.");}finally{setBusy(false);}
 }
 async function submit(){
 if(busy||!quote?.availableForPurchase||!quote.dispatchEnabled||!Number.isSafeInteger(quote.credits)||!quote.credits||quote.credits<1)return;
 const id=jobId??crypto.randomUUID();setJobId(id);setBusy(true);
 try{const r=await fetch("/api/studio/space-design/orders",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({jobId:id,viewId:p.viewId,referenceJobId:p.referenceJobId,tier:p.tier,action,approvedCredits:quote.credits})});const result=await r.json();if(!r.ok)throw Error();setMessage((tr?"Talep durumu: ":"Order status: ")+String(result.state));setQuote(null);}
 catch{setMessage(tr?"Talep doğrulanamadı. Aynı talep kimliğiyle tekrar deneyin.":"Order unconfirmed. Retry with the same request ID.");}finally{setBusy(false);}
 }
 return <section className="space-y-3 rounded-xl border border-white/15 p-4"><h3>{tr?"Ücretli görsel teslimatı":"Paid image export"}</h3><select aria-label={tr?"Çözünürlük":"Resolution"} value={action} disabled={busy||!!jobId} onChange={e=>{setAction(e.target.value as Action);setQuote(null);setMessage("");}}><option value="hd">HD</option><option value="2k">2K</option><option value="4k">4K</option></select><button type="button" disabled={busy||!!jobId} onClick={getQuote}>{tr?"Kredi teklifini gör":"Get credit quote"}</button>{quote?.credits&&<p>{quote.credits} {tr?"kredi":"credits"}</p>}{quote?.availableForPurchase&&quote.dispatchEnabled&&<button type="button" disabled={busy} onClick={submit}>{tr?"Krediyi onayla ve üret":"Approve credits and produce"}</button>}<p role="status">{message}</p></section>;
}
// Mount only with an owned captured design and key by immutable view/source/tier.
// Current quote endpoint keeps commercial dispatch disabled.
