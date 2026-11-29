"use client";
import {useEffect,useRef,useState} from "react";
import type {WebsitePaidCMSInput} from "@/lib/website-paid-cms";
type Article=WebsitePaidCMSInput["articles"][number];type Product=WebsitePaidCMSInput["catalog"][number];
const newArticle=():Article=>({slug:"",title:"",description:"",body:"",state:"draft"});
const newProduct=():Product=>({sku:"",name:"",description:"",price_minor:0,currency:"TRY",stock:0,visible:false});
export type AssistantCanvasPreview={kind:"quick"|"ai";version:number;pages:{path:string;content:string}[]};
export default function PaidWebsiteProjectTools({projectId,endpoint,token,version,initial,disabled,onReload,onBusy,onDirty,pageSlug="home",onCanvasPreview,activeCanvasPreview}:{projectId?:string;pageSlug?:string;onCanvasPreview?:(preview:AssistantCanvasPreview|null)=>void;activeCanvasPreview?:AssistantCanvasPreview|null;endpoint:string;token:string;version:number;initial:any;disabled:boolean;onReload:()=>void;onBusy?:(busy:boolean)=>void;onDirty?:(dirty:boolean)=>void}){
 const [cms,setCms]=useState<WebsitePaidCMSInput>(initial.cms??{articles:[],catalog:[]}),[cmsVersion,setCmsVersion]=useState<number>(initial.cmsVersion??0),[instruction,setInstruction]=useState(""),[proposal,setProposal]=useState<any>(initial.revisionProposal??null),[available,setAvailable]=useState(Boolean(initial.revisionAvailable)),[revisionState,setRevisionState]=useState<string>(initial.revisionState??(initial.revisionAvailable?"available":initial.revisionProposal?"proposed":"unavailable")),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{
  if(!projectId||window.parent===window)return;
  const receive=(event:MessageEvent)=>{
   if(event.origin!==window.location.origin||event.source!==window.parent||event.data?.type!=="crelavo-studio-revision-draft"||event.data.productionId!==projectId||typeof event.data.instruction!=="string")return;
   const draft=event.data.instruction.trim().slice(0,1500);if(!draft)return;
   setInstruction(draft);setMessage(available?"Talep Studio asistanından aktarıldı. Öneri için ayrıca onay verin.":"Talep aktarıldı. AI üretim durumu aşağıda gösteriliyor; manuel düzenleme kullanılabilir.");
  };
  window.addEventListener("message",receive);
  window.parent.postMessage({type:"crelavo-studio-paid-website-ready",productionId:projectId},window.location.origin);
  return()=>window.removeEventListener("message",receive);
 },[projectId,available]);
 const [quickOpen,setQuickOpen]=useState(!available),[assistantReply,setAssistantReply]=useState(""),[quickInstruction,setQuickInstruction]=useState(""),[quickResult,setQuickResult]=useState<{version:number;page:string;instruction:string;resultHash:string;pages:{path:string;content:string}[]}|null>(null),[quickPath,setQuickPath]=useState("");
 const [preview,setPreview]=useState<{path:string;content:string}[]>([]),[previewPath,setPreviewPath]=useState("");
 const cmsDirty=JSON.stringify(cms)!==JSON.stringify(initial.cms??{articles:[],catalog:[]});
 useEffect(()=>{onDirty?.(cmsDirty);},[cmsDirty,onDirty]);
 const [commercialEstimate,setCommercialEstimate]=useState<{version:number;instruction:string;credits:number;available:number}|null>(null);
 const requestLock=useRef(false);
 function beginRequest(){if(requestLock.current)return false;requestLock.current=true;setBusy(true);onBusy?.(true);return true;}
 function endRequest(){requestLock.current=false;setBusy(false);onBusy?.(false);}
 const modules:string[]=Array.isArray(initial.cmsModules)?initial.cmsModules:[];
 const post=async(operation:string,body:unknown)=>{const r=await fetch(endpoint+(endpoint.includes("?")?"&":"?")+"operation="+operation,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body),cache:"no-store"});const data=await r.json();if(!r.ok||!data.ok)throw Error(data.code??"operation_unavailable");return data;};
 async function estimateCommercial(){
  if(!initial.revisionTestOnly||disabled||busy||cmsDirty||instruction.trim().length<3)return;
  const text=instruction.trim();if(!beginRequest())return;
  setCommercialEstimate(null);
  try{
   const d=await post("commercial-revision-estimate",{version,instruction:text});
   if(d.testOnly!==true||d.providerCalled!==false||d.approvedTariff!==false||d.dispatchEnabled!==false||d.chargeEnabled!==false||d.creditsReserved!==0||d.creditsCharged!==0||d.designVersion!==version||!Number.isSafeInteger(d.minimumCandidateCredits)||d.minimumCandidateCredits<=0||!Number.isSafeInteger(d.creditCheck?.balance)||d.creditCheck.balance<0)throw Error("unverified_estimate");
   setCommercialEstimate({version,instruction:text,credits:d.minimumCandidateCredits,available:d.creditCheck.balance});
   setMessage("Deneme tarifesi hesaplandı. Hiçbir üretim veya kredi işlemi yapılmadı.");
  }catch{setMessage("Deneme tarifesi hesaplanamadı. Kayıtlı tasarımı ve test hesabını kontrol edin.");}
  finally{endRequest();}
 }
 async function quickEdit(apply=false,override?:string){
 const text=(override??quickInstruction).trim();if(disabled||busy||cmsDirty||text.length<3)return;
 const instruction=text,page=apply?quickResult?.page??pageSlug:pageSlug;
 if(apply&&(!quickResult||quickResult.version!==version||quickResult.page!==page||quickResult.instruction!==instruction||(onCanvasPreview&&activeCanvasPreview?.pages!==quickResult.pages)))return;
 if(!beginRequest())return;
 try{
  const d=await post("quick-edit",{action:apply?"apply":"preview",version,page,instruction,...(apply?{resultHash:quickResult!.resultHash}:{})});
  if(apply){setQuickResult(null);onCanvasPreview?.(null);onReload();return;}
  if(d.providerCalled!==false||d.additionalCredits!==0||d.version!==version||typeof d.resultHash!=="string"||!Array.isArray(d.pages)||!d.pages.length)throw Error("quick_edit_unverified");
  setQuickResult({version,page,instruction,resultHash:d.resultHash,pages:d.pages});setQuickPath(d.pages.find((p:any)=>p.path===(page==="home"?"index.html":page+".html"))?.path??d.pages[0].path);onCanvasPreview?.({kind:"quick",version,pages:d.pages});setMessage("Ücretsiz düzenleme önizlemesi hazır; henüz kaydedilmedi.");setAssistantReply("Düzenleme önerisini büyük Canvas alanında görebilirsiniz. Kaydetmek için hızlı düzenleme bölümündeki onay düğmesini kullanın.");
 }catch(e){setQuickResult(null);onCanvasPreview?.(null);setAssistantReply("Değişiklik hazırlanamadı. Aynı renk veya tasarım zaten seçili olabilir; farklı bir seçenek deneyin.");setMessage(e instanceof Error&&e.message==="version_conflict"?"Kayıtlı tasarım değişti. Güncel sürümü açın.":"Düzenleme uygulanamadı. Örnek komutları ve geçerli sayfayı kontrol edin.")}
 finally{endRequest();}
 }
 async function previewRevision(){if(disabled||busy||cmsDirty)return;if(!beginRequest())return;setPreview([]);onCanvasPreview?.(null);try{const d=await post("revision-preview",{version});if(!Array.isArray(d.pages)||!d.pages.length)throw Error();setPreview(d.pages);setPreviewPath(d.pages[0].path);onCanvasPreview?.({kind:"ai",version,pages:d.pages});setMessage("Önerilen değişiklikler — henüz kaydedilmedi.");}catch{setMessage("Öneri önizlenemedi. Kayıtlı sürümü kontrol edin.");}finally{endRequest();}}
 async function saveCMS(){if(disabled||busy||!cmsDirty)return;if(!beginRequest())return;try{const d=await post("cms",{version:cmsVersion,cms});setCms(d.cms);setCmsVersion(d.cmsVersion);onDirty?.(false);setMessage("CMS kaydedildi. Bağımsız ZIP son kayıtlı içerikleri içerir.");onReload();}catch(e){setMessage(e instanceof Error?e.message:"CMS kaydedilemedi");}finally{endRequest();}}
 function submitAssistant(){
  if(busy||requestLock.current)return;
  if(disabled||cmsDirty){setAssistantReply("Önce açık düzenlemeleri kaydedin.");return;}
  const raw=instruction.trim(),v=raw.toLocaleLowerCase("tr-TR");
  if(raw.length<3){setAssistantReply("Nasıl bir değişiklik istediğinizi yazın.");return;}
  let command="";
  if(/^(renk|tasarım|başlık|açıklama|bölüm)\s*:/.test(v))command=raw;
  else if(/^(?:rengi? |temayı? )?(?:koyu|açık|yeşil)(?: renk| tema)?(?: yap| olsun| yapar mısın| yapabilir misin)?[.!?]?$/.test(v)){
   const color=v.match(/koyu|açık|yeşil/)?.[0];if(color)command="renk: "+color;
  }
  if(command){setQuickOpen(true);setQuickInstruction(command);setQuickResult(null);setAssistantReply("Ücretsiz komut önizlemesi hazırlanıyor…");void quickEdit(false,command);return;}
  if(/\bvideo\b/.test(v)){setAssistantReply("Bu Website editöründe video üretimi veya video başlığı düzenleme aracı yok. Site sayfasının H1 başlığını değiştirmek istiyorsanız yeni başlığı yazın: başlık: Yeni başlık");return;}
  if(/^(?:rengi|renkleri|renk)\s+(?:değiştir|değiştirir misin|değiştirebilir misin)[.!?]?$/.test(v)){setAssistantReply("Hangi rengi tercih edersiniz? Koyu, açık veya yeşil yazın. Ücretsiz önizleme oluşturabilirim.");return;}
  if(!available){setAssistantReply("Gerçek AI revizyon hakkı şu anda açık değil. Ücretsiz renk, tasarım ve başlık komutları çalışıyor. Örnek: renk: koyu veya başlık: Yeni başlık.");return;}
  setAssistantReply("AI isteği için maliyet kontrolü ve onay hazırlanıyor…");void revise();
 }
 async function revise(apply=false){if(disabled||busy||cmsDirty||(!apply&&(!available||instruction.trim().length<3)))return;
 if(apply&&(!preview.length||proposal?.expectedRevision!==version||(onCanvasPreview&&activeCanvasPreview?.pages!==preview)))return;
 if(!beginRequest())return;try{
 let payload:Record<string,unknown>={action:"apply",version};
 if(!apply){
  const text=instruction.trim(),quote=await post("revision-quote",{version,instruction:text});
  if(quote.providerCalled!==false||quote.additionalCredits!==0||quote.version!==version||!Number.isSafeInteger(quote.maximumMicroUSD)||quote.maximumMicroUSD<=0||quote.maximumMicroUSD>50000||typeof quote.quoteHash!=="string"||quote.testOnly!==Boolean(initial.revisionTestOnly))throw Error("revision_quote_changed");
  const cost=(quote.maximumMicroUSD/1000000).toFixed(4);
  if(!window.confirm(quote.testOnly?"İzole gerçek AI testi: en fazla $"+cost+" sağlayıcı maliyeti, 0 ek Crelavo kredisi. Tek istek gönderilsin mi?":"Dahil AI revizyon hakkınız kullanılacak. 0 ek kredi. Onaylıyor musunuz?")){setAssistantReply("İşlem iptal edildi. AI isteği gönderilmedi.");return;}
  payload={action:"propose",version,instruction:text,confirmIncludedRevision:true,quoteHash:quote.quoteHash,...(quote.testOnly?{confirmIsolatedProviderSpend:true}:{})};
 }
 const d=await post("revision",payload);if(apply){onCanvasPreview?.(null);onReload();return;}setProposal(d.proposal);setAvailable(false);setRevisionState("proposed");setMessage("AI önerisi hazır. Önizleyip uygula.");try{const v=await post("revision-preview",{version});if(!Array.isArray(v.pages)||!v.pages.length)throw Error();setPreview(v.pages);setPreviewPath(v.pages[0].path);onCanvasPreview?.({kind:"ai",version,pages:v.pages});setMessage("AI önerisi Canvas’ta hazır; henüz kaydedilmedi.");setAssistantReply("AI öneriniz büyük Canvas alanında. İnceleyip onaylayabilirsiniz.");}catch{setMessage("AI önerisi kaydedildi. Önizleme düğmesine basarak görüntüleyin.");}}catch(e){const code=e instanceof Error?e.message:"";const labels:Record<string,string>={version_conflict:"Kayıtlı tasarım değişti. Güncel sürümü açın.",invalid_revision_instruction:"Düzenleme talebini kontrol edin.",revision_not_enabled:"AI revizyon bağlantısı şu anda etkin değil.",included_revision_already_requested:"Dahil revizyon daha önce kullanılmış veya inceleme bekliyor.",revision_outcome_unconfirmed:"AI sonucu doğrulanamadı. Yeni sağlayıcı isteği gönderilmeyecek.",revision_quote_changed:"Revizyon fiyatı veya kayıtlı tasarım değişti. Güncel sürümü açın.",revision_budget_exceeded:"İzole testin toplam maliyet sınırı doldu. Ücretsiz komutları kullanabilirsiniz.",revision_no_supported_changes:"AI bu isteğe uygun güvenli bir düzenleme önerisi oluşturamadı. Mevcut site korunuyor.",revision_output_incomplete:"AI cevabı tamamlanmadı. Mevcut site korunuyor; işlem incelemeye alındı.",revision_commands_invalid:"AI önerisi tasarım kurallarını karşılamadı. Mevcut site korunuyor; işlem incelemeye alındı."};setMessage(labels[code]??"Revizyon sonucu doğrulanamadı. Kayıtlı durumu kontrol edin.");setAssistantReply(labels[code]??"Revizyon sonucu doğrulanamadı. Kayıtlı durumu kontrol edin.");if(!apply&&!["revision_quote_changed","version_conflict","invalid_revision_instruction","revision_not_enabled"].includes(code)){setAvailable(false);setRevisionState("review_required");}}finally{endRequest();}}
 const updateArticle=(i:number,patch:Partial<Article>)=>setCms(v=>({...v,articles:v.articles.map((a,j)=>j===i?{...a,...patch}:a)}));
 const updateProduct=(i:number,patch:Partial<Product>)=>setCms(v=>({...v,catalog:v.catalog.map((p,j)=>j===i?{...p,...patch}:p)}));
 return <section className="website-assistant-tools" style={{display:"grid",gap:10,padding:10,minWidth:0}}><div style={{display:"grid",gap:3}}><strong style={{fontSize:15}}>Website AI asistanı</strong><small>Kayıtlı siteniz için kontrollü düzenleme önerileri</small></div>
 {message&&<p role="status" style={{fontSize:12,margin:0}}>{message}</p>}
 <details open={quickOpen} onToggle={e=>setQuickOpen(e.currentTarget.open)} style={{border:"1px solid #46516a",borderRadius:8,padding:9}}>
 <summary style={{cursor:"pointer",fontWeight:600}}>Hızlı düzenleme · ücretsiz</summary>
 <small>AI kullanmadan, seçili sayfada sınırsız komut düzenlemesi. Önizleme ve onay gerekir. Sayfa: {pageSlug}</small>
 <div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:8}}>{["renk: koyu","renk: açık","renk: yeşil","tasarım: galeri","tasarım: editoryal","tasarım: hizmet"].map(v=><button type="button" key={v} disabled={busy||disabled||cmsDirty} style={{width:"auto"}} onClick={()=>{setQuickInstruction(v);setQuickResult(null);onCanvasPreview?.(null)}}>{v}</button>)}</div>
 <label>Komutlar<textarea rows={3} maxLength={1500} placeholder={"renk: koyu\nbaşlık: Yeni başlık\naçıklama: Yeni açıklama"} value={quickInstruction} disabled={busy} onChange={e=>{setQuickInstruction(e.target.value);setQuickResult(null);onCanvasPreview?.(null)}} onKeyDown={e=>{if(e.key!=="Enter"||e.shiftKey||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return;e.preventDefault();if(e.repeat||busy||requestLock.current)return;if(disabled||cmsDirty){setMessage("Önce açık düzenlemeleri kaydedin.");return;}if(quickInstruction.trim().length<3){setMessage("Önce bir düzenleme komutu yazın.");return;}void quickEdit();}}/></label><small>Enter: önizle · Shift+Enter: yeni satır</small>
 <button type="button" disabled={disabled||busy||cmsDirty||quickInstruction.trim().length<3} onClick={()=>void quickEdit()}>Ücretsiz önizle</button>
 {quickResult&&quickResult.version===version&&quickResult.instruction===quickInstruction.trim()&&<>{onCanvasPreview?<><small>{activeCanvasPreview?.pages===quickResult.pages?"Öneri Canvas’ta gösteriliyor. Henüz kaydedilmedi.":"Öneri hazır. Uygulamadan önce Canvas’ta gösterin."}</small><button type="button" onClick={()=>onCanvasPreview({kind:"quick",version,pages:quickResult.pages})}>Canvas’ta göster</button><button type="button" onClick={()=>{setQuickResult(null);onCanvasPreview(null)}}>Öneriyi kapat</button></>:<><label>Önizlenen sayfa<select value={quickPath} onChange={e=>setQuickPath(e.target.value)}>{quickResult.pages.map(p=><option key={p.path}>{p.path}</option>)}</select></label><iframe title="Ücretsiz düzenleme önizlemesi" sandbox="" referrerPolicy="no-referrer" srcDoc={quickResult.pages.find(p=>p.path===quickPath)?.content??""} style={{width:"100%",height:320,border:0}}/></>}<button type="button" disabled={disabled||busy||cmsDirty||!!onCanvasPreview&&activeCanvasPreview?.pages!==quickResult.pages} onClick={()=>{if(window.confirm("Önizlenen ücretsiz düzenlemeyi kaydet?"))void quickEdit(true)}}>Önizlemeyi uygula ve kaydet</button></>}
 </details>
 <div style={{border:"1px solid #46516a",borderRadius:8,padding:9,display:"grid",gap:8}}>
 <strong style={{fontSize:12}}>{available?(initial.revisionRetryTestOnly?"Test AI revizyonu · ikinci onaylı deneme":"AI revizyon hakkı hazır"):revisionState==="review_required"?"AI işlemi inceleme bekliyor":revisionState==="proposed"?"Öneri hazır":revisionState==="applied"?"Dahil revizyon kullanıldı":"AI revizyonu şu anda kullanılamıyor"}</strong>
 {!available&&revisionState==="review_required"&&<small>Önceki AI isteğinin sonucu doğrulanamadı. Çift ücret oluşmaması için yeniden gönderim kapalı. Mevcut tasarımınızı Düzenle sekmesinden değiştirebilirsiniz.</small>}
 {!available&&revisionState==="unavailable"&&<small>AI bağlantısı etkin değil. Manuel editör açık.</small>}
 {!available&&revisionState==="applied"&&<small>Kaydedilmiş tasarımı manuel olarak düzenlemeye devam edebilirsiniz.</small>}
 <label style={{margin:0}}>Düzenleme talebi<textarea aria-label="AI düzenleme talebi" rows={4} placeholder="Örn. Ana sayfa başlığını daha kısa yap, renkleri koyulaştır." maxLength={1500} value={instruction} disabled={busy} onChange={e=>setInstruction(e.target.value)} onKeyDown={e=>{if(e.key!=="Enter"||e.shiftKey||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return;e.preventDefault();if(e.repeat||busy||requestLock.current)return;submitAssistant();}}/></label><small>Enter: gönder · Shift+Enter: yeni satır</small>
 <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",fontSize:11}}><span>{instruction.length}/1500</span><span>{available?"0 ek kredi":"Ücretsiz komutlar açık"}</span></div>
 <button type="button" disabled={busy||instruction.trim().length<3} onClick={submitAssistant}>{busy?"İşleniyor…":"Talebi gönder"}</button>{assistantReply&&<p role="status" style={{fontSize:12,margin:0,padding:8,border:"1px solid #596985",borderRadius:6,background:"#202d43"}}>{assistantReply}</p>}
 {disabled&&available&&<small>Önce açık düzenlemeleri kaydedin ve diğer işlemlerin tamamlanmasını bekleyin.</small>}
 {initial.revisionTestOnly&&<details><summary>Ek AI revizyonu · tarife testi</summary><small>Yalnızca tahmini kredi hesabı. Satın alma ve ek AI üretimi kapalıdır.</small><button type="button" disabled={disabled||busy||cmsDirty||instruction.trim().length<3} onClick={()=>void estimateCommercial()}>Deneme kredi maliyetini hesapla</button>{commercialEstimate?.version===version&&commercialEstimate.instruction===instruction.trim()&&<p role="status" style={{fontSize:12}}>Tahmini alt sınır: {commercialEstimate.credits} kredi · Kullanılabilir test kredisi: {commercialEstimate.available} · {commercialEstimate.available>=commercialEstimate.credits?"Yeterli":"Eksik: "+(commercialEstimate.credits-commercialEstimate.available)} · Kesinti: 0</p>}</details>}
 </div>
 {proposal&&<><p>Öneri · kaynak sürüm {proposal.expectedRevision}</p><button type="button" disabled={disabled||busy||cmsDirty||proposal.expectedRevision!==version} onClick={()=>void previewRevision()}>Önerilen tasarımı önizle</button>{preview.length>0&&(onCanvasPreview?<><small>{activeCanvasPreview?.pages===preview?"AI önerisi Canvas’ta gösteriliyor.":"AI önerisini uygulamadan önce Canvas’ta gösterin."}</small><button type="button" onClick={()=>onCanvasPreview({kind:"ai",version,pages:preview})}>Canvas’ta göster</button></>:<><select aria-label="Öneri sayfası" value={previewPath} onChange={e=>setPreviewPath(e.target.value)}>{preview.map(p=><option key={p.path}>{p.path}</option>)}</select><iframe title="Kaydedilmemiş AI revizyon önerisi" sandbox="" referrerPolicy="no-referrer" srcDoc={preview.find(p=>p.path===previewPath)?.content??""} style={{width:"100%",height:500,border:0}}/></>)}<details><summary>Değişiklik ayrıntıları</summary><p>{Array.isArray(proposal.commands)?proposal.commands.length:0} önerilen düzenleme</p></details><button disabled={disabled||busy||cmsDirty||!preview.length||proposal.expectedRevision!==version||!!onCanvasPreview&&activeCanvasPreview?.pages!==preview} onClick={()=>revise(true)}>Öneriyi uygula ve kaydet</button></>}
 <fieldset disabled={disabled||busy} style={{border:0,padding:0,minWidth:0}}>
 {modules.includes("cms")&&<details><summary>Blog / makaleler</summary>{cms.articles.map((a,i)=><fieldset key={i}><input aria-label="URL slug" placeholder="article-slug" value={a.slug} onChange={e=>updateArticle(i,{slug:e.target.value})}/><input aria-label="Başlık" placeholder="Başlık" value={a.title} onChange={e=>updateArticle(i,{title:e.target.value})}/><input aria-label="SEO açıklama" placeholder="SEO açıklama" value={a.description} onChange={e=>updateArticle(i,{description:e.target.value})}/><textarea aria-label="Makale" value={a.body} onChange={e=>updateArticle(i,{body:e.target.value})}/><select aria-label="Durum" value={a.state} onChange={e=>updateArticle(i,{state:e.target.value as Article["state"]})}><option value="draft">Taslak</option><option value="reviewed">İncelendi, ZIP'e dahil et</option><option value="archived">Arşiv</option></select><button onClick={()=>setCms(v=>({...v,articles:v.articles.filter((_,j)=>i!==j)}))}>Kaldır</button></fieldset>)}<button disabled={cms.articles.length>=40} onClick={()=>setCms(v=>({...v,articles:[...v.articles,newArticle()]}))}>Makale ekle</button></details>}
 {modules.includes("catalog")&&<details><summary>Ürün kataloğu</summary>{cms.catalog.map((p,i)=><fieldset key={i}><input aria-label="SKU" placeholder="SKU" value={p.sku} onChange={e=>updateProduct(i,{sku:e.target.value})}/><input aria-label="Ürün adı" placeholder="Ürün adı" value={p.name} onChange={e=>updateProduct(i,{name:e.target.value})}/><textarea aria-label="Ürün açıklaması" value={p.description} onChange={e=>updateProduct(i,{description:e.target.value})}/><label>Fiyat (kuruş/cent)<input type="number" min={0} value={p.price_minor} onChange={e=>updateProduct(i,{price_minor:Number(e.target.value)})}/></label><select aria-label="Para birimi" value={p.currency} onChange={e=>updateProduct(i,{currency:e.target.value as Product["currency"]})}>{["TRY","USD","EUR","GBP"].map(c=><option key={c}>{c}</option>)}</select><label>Stok<input type="number" min={0} value={p.stock} onChange={e=>updateProduct(i,{stock:Number(e.target.value)})}/></label><label>ZIP'e dahil et<input type="checkbox" checked={p.visible} onChange={e=>updateProduct(i,{visible:e.target.checked})}/></label><button onClick={()=>setCms(v=>({...v,catalog:v.catalog.filter((_,j)=>i!==j)}))}>Kaldır</button></fieldset>)}<button disabled={cms.catalog.length>=80} onClick={()=>setCms(v=>({...v,catalog:[...v.catalog,newProduct()]}))}>Ürün ekle</button></details>}
 {(modules.includes("cms")||modules.includes("catalog"))&&<><button type="button" disabled={disabled||busy||!cmsDirty} onClick={saveCMS}>CMS içeriğini kaydet</button>{cmsDirty&&<button type="button" onClick={()=>setCms(initial.cms??{articles:[],catalog:[]})}>CMS düzenlemesini iptal et</button>}</>}
 </fieldset>
 {modules.includes("orders")&&<p>Ödemesiz sipariş talepleri ve manuel yönetim bağımsız sunucuda çalışır. Canlı ödeme dahil değildir.</p>}{modules.includes("booking")&&<p>Randevu talepleri ve kapasite kontrolü bağımsız sunucuda çalışır.</p>}{modules.includes("accounts")&&<p>Davetle müşteri hesabı, bağımsız sunucunun yönetim panelinden açılır.</p>}</section>;
}
