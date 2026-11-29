"use client";
import {useEffect,useRef,useState} from "react";
import type {AssistantCanvasPreview,WebsiteAssistantMessage} from "./PaidWebsiteProjectTools";

type Props={projectId:string;endpoint:string;token:string;version:number;pageSlug:string;initial:any;disabled:boolean;conversation:WebsiteAssistantMessage[];onConversationMessage:(item:WebsiteAssistantMessage)=>void;onCanvasPreview:(value:AssistantCanvasPreview|null)=>void;onBusy:(busy:boolean)=>void;onReload:()=>void};
const errors:Record<string,string>={
 quick_edit_no_changes:"İstediğiniz değişiklik zaten mevcut. Taslağınız aynı kaldı.",
 version_conflict:"Taslak başka bir işlemde değişti. Güncel taslağı açıp tekrar yazın.",
 revision_in_progress:"Bir düzenleme zaten işleniyor. Tamamlandığında yeni talebinizi gönderebilirsiniz.",
 revision_quote_changed:"İşlem koşulları değişti. Güncel taslağı açın.",
 revision_budget_exceeded:"Bu test projesinin AI bütçesi doldu. Yeni ücretli AI işlemi başlatılmadı.",
 revision_clarification_needed:"Talebinizi uygulamak için değiştirmek istediğiniz öğeyi biraz daha açık belirtin.",
 revision_already_set:"İstediğiniz ayar zaten mevcut.",
 revision_no_supported_changes:"Bu isteğe uygun bir değişiklik oluşturamadım. Mevcut taslak korundu.",
 revision_outcome_unconfirmed:"AI sonucunu doğrulayamadım. Yeni bir ücretli istek göndermedim.",
 quick_edit_invalid_or_unsupported:"Düzenlemeyi doğrulayamadım. Mevcut taslağınız korundu."
};
export default function WebsiteConversationAssistant(p:Props){
 const [draft,setDraft]=useState(""),[busy,setBusy]=useState(false),[progress,setProgress]=useState("");
 const lock=useRef(false),log=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null);
 const pending=useRef(p.initial.revisionProposal?.expectedRevision===p.version?p.initial.revisionProposal:null);
 const aiAvailable=useRef(Boolean(p.initial.revisionAvailable));
 const append=(role:WebsiteAssistantMessage["role"],text:string)=>p.onConversationMessage({role,text});
 const reply=(text:string)=>append("assistant",text);
 useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[p.conversation,progress]);
 useEffect(()=>{
  if(window.parent===window)return;
  function receive(e:MessageEvent){if(e.origin===window.location.origin&&e.source===window.parent&&e.data?.type==="crelavo-studio-revision-draft"&&e.data.productionId===p.projectId&&typeof e.data.instruction==="string"&&!lock.current){setDraft(e.data.instruction.slice(0,1500));input.current?.focus();}}
  window.addEventListener("message",receive);window.parent.postMessage({type:"crelavo-studio-paid-website-ready",productionId:p.projectId},window.location.origin);return()=>window.removeEventListener("message",receive);
 },[p.projectId]);
 async function post(operation:string,body:unknown){
  const r=await fetch(p.endpoint+(p.endpoint.includes("?")?"&":"?")+"operation="+operation,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+p.token},body:JSON.stringify(body),cache:"no-store"});
  const d=await r.json();if(!r.ok||!d.ok)throw Error(d.code??"operation_unavailable");return d;
 }
 function show(kind:"quick"|"ai",d:any){
  if(!Array.isArray(d.pages)||!d.pages.length||!d.pages.every((v:any)=>typeof v.path==="string"&&typeof v.content==="string"))throw Error("preview_unverified");
  p.onCanvasPreview({kind,version:p.version,pages:d.pages});
 }
 async function applyAI(){
  const v=await post("revision-preview",{version:p.version});
  show("ai",v);setProgress("Değişikliği taslağa kaydediyorum…");
  const saved=await post("revision",{action:"apply",version:p.version});
  if(saved.version!==p.version+1)throw Error("save_unverified");
  pending.current=null;reply("Değişikliği uyguladım ve taslağınıza kaydettim. Sonucu sağda görebilirsiniz.");p.onReload();
 }
 async function submit(){
  const text=draft.trim();if(lock.current||busy||!text)return;
  if(p.disabled){setProgress("Önce devam eden işlemin tamamlanmasını bekleyin veya açık düzenlemeyi kaydedin.");return;}
  if(text.length<3){setProgress("Ne yapmak istediğinizi biraz daha açık yazın.");return;}
  lock.current=true;setBusy(true);p.onBusy(true);append("user",text);setDraft("");setProgress("Talebinizi değerlendiriyorum…");
  try{
   // A previously metered proposal may be applied without another provider call.
   if(pending.current&&/^(uygula|öneriyi uygula|kaydet|öneriyi kaydet|apply|save)[.!]?$/i.test(text)){await applyAI();return;}
   let preview:any;
   try{preview=await post("quick-edit",{action:"preview",version:p.version,page:p.pageSlug,instruction:text});}
   catch(e){if(!(e instanceof Error)||e.message!=="quick_edit_unsupported")throw e;}
   if(preview){
    if(preview.providerCalled!==false||preview.additionalCredits!==0||preview.version!==p.version||!/^([a-f0-9]{64})$/.test(preview.resultHash??""))throw Error("preview_unverified");
    show("quick",preview);setProgress("Değişikliği taslağa kaydediyorum…");
    const saved=await post("quick-edit",{action:"apply",version:p.version,page:p.pageSlug,instruction:text,resultHash:preview.resultHash});
    if(saved.version!==p.version+1)throw Error("save_unverified");
    reply("Değişikliği uyguladım. Sağdaki tasarım güncellendi ve özel taslağınız kaydedildi.");p.onReload();return;
   }
   if(!aiAvailable.current){
    reply(pending.current?"Önceki AI önerisi hazır. Onu uygulamamı isterseniz 'uygula' yazabilirsiniz. Yeni gerçek AI işlemleri bu test projesinde henüz açık değil.":"Bu istek gerçek AI düzenlemesi gerektiriyor. Bu projede ek AI işlemleri henüz açık değil; taslağınızı değiştirmedim.");return;
   }
   const quote=await post("revision-quote",{version:p.version,instruction:text});
   if(quote.providerCalled!==false||quote.additionalCredits!==0||quote.version!==p.version||!Number.isSafeInteger(quote.maximumMicroUSD)||quote.maximumMicroUSD<=0||quote.maximumMicroUSD>50000||typeof quote.quoteHash!=="string"||quote.testOnly!==Boolean(p.initial.revisionTestOnly))throw Error("revision_quote_changed");
   if(!window.confirm(quote.testOnly?"Gerçek AI testi: en fazla $"+(quote.maximumMicroUSD/1000000).toFixed(4)+" sağlayıcı maliyeti. 0 ek kredi. Onaylıyor musunuz?":"Dahil AI düzenleme hakkınızı kullanmayı onaylıyor musunuz?")){reply("İşlemi iptal ettiniz. AI isteği gönderilmedi.");return;}
   aiAvailable.current=false;setProgress("AI düzenlemesi hazırlanıyor…");
   const d=await post("revision",{action:"propose",version:p.version,instruction:text,confirmIncludedRevision:true,quoteHash:quote.quoteHash,...(quote.testOnly?{confirmIsolatedProviderSpend:true}:{})});
   if(d.proposal?.expectedRevision!==p.version)throw Error("revision_outcome_unconfirmed");
   pending.current=d.proposal;await applyAI();
  }catch(e){
   p.onCanvasPreview(null);reply(errors[e instanceof Error?e.message:""]??"İşlemin sonucunu doğrulayamadım. Kayıtlı taslağı kontrol edin; isteği otomatik olarak tekrarlamadım.");
  }finally{lock.current=false;setBusy(false);p.onBusy(false);setProgress("");}
 }
 return <section aria-label="Website asistanı" style={{display:"flex",flexDirection:"column",gap:10,minHeight:260,height:"100%",minWidth:0,padding:10,boxSizing:"border-box"}}>
  <div style={{fontSize:14,fontWeight:600}}>Asistan</div>
  <div ref={log} role="log" aria-label="Asistan konuşması" aria-live="polite" style={{flex:1,minHeight:120,overflowY:"auto",display:"flex",flexDirection:"column",gap:8,paddingRight:3}}>
   {!p.conversation.length&&<p style={{fontSize:13,lineHeight:1.5,margin:0}}>Sitenizde neyi değiştirmek istersiniz? İstediğiniz değişikliği kendi cümlelerinizle yazın.</p>}
   {p.conversation.map((m,i)=><div key={i} style={{background:m.role==="user"?"#423369":"#243349",alignSelf:m.role==="user"?"flex-end":"stretch",maxWidth:"100%",padding:"9px 11px",borderRadius:9,fontSize:13,lineHeight:1.5,overflowWrap:"anywhere",whiteSpace:"pre-wrap"}}>{m.text}</div>)}
   {progress&&<div role="status" style={{fontSize:12,color:"#c4d3ea",padding:6}}>{progress}</div>}
  </div>
  <div style={{position:"sticky",bottom:0,background:"#182233",paddingTop:7,display:"grid",gap:6}}>
   <textarea ref={input} aria-label="Asistana yaz" placeholder="Değişiklik isteğinizi yazın…" rows={3} maxLength={1500} value={draft} disabled={busy} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key!=="Enter"||e.shiftKey||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return;e.preventDefault();if(!e.repeat)void submit();}} style={{resize:"none",width:"100%",minHeight:76,boxSizing:"border-box"}}/>
   <button type="button" disabled={busy||!draft.trim()} onClick={()=>void submit()} style={{minHeight:38,width:"100%"}}>{busy?"Düzenleniyor…":"Gönder"}</button>
  </div>
 </section>;
}
