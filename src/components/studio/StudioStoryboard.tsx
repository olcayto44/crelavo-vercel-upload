"use client";
import {useEffect,useRef,useState} from "react";
import StoryboardIsolatedTest from "./StoryboardIsolatedTest";
type Scene={id:string;title:string;prompt:string;duration:number;continuePrevious:boolean};
type SavedDraft={id:string;title:string;total_seconds:number;estimated_micro_usd:number;plan_hash:string;created_at:string};
const savedPath="/api/studio/asset-library/storyboards";
type Plan={hash:string;totalSeconds:number;providerMicroUSD:number;providerCredits:number;dispatchEnabled:false;scenes:{id:string;title:string;ordinal:number;startSeconds:number;endSeconds:number;continuity:string}[]};
const fresh=(n:number):Scene=>({id:crypto.randomUUID(),title:"Sahne "+n,prompt:"",duration:10,continuePrevious:n>1});
export default function StudioStoryboard({token,collectionId}:{token:string;collectionId:string}){
 const [title,setTitle]=useState("Yeni film"),[scenes,setScenes]=useState<Scene[]>([]),[aspect,setAspect]=useState("16:9"),[audio,setAudio]=useState(true),[seed,setSeed]=useState(""),[budget,setBudget]=useState("5"),[plan,setPlan]=useState<Plan|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [queue,setQueue]=useState<{state:string;availableCredits:number;nextCandidateCredits:number;totalCandidateCredits:number;shortfall:number;projectShortfall:number}|null>(null);
 const [saved,setSaved]=useState<SavedDraft[]>([]),[savedId,setSavedId]=useState<string|null>(null);
 const lock=useRef(false),generation=useRef(0),alive=useRef(true);
 useEffect(()=>{alive.current=true;setScenes([fresh(1),fresh(2)]);return()=>{alive.current=false;generation.current++}},[]);
 useEffect(()=>{
  generation.current++;setPlan(null);setQueue(null);setSavedId(null);setMessage("");setSaved([]);
  if(!collectionId)return;
  const epoch=generation.current;
  void loadList(epoch).catch(()=>{if(alive.current&&epoch===generation.current)setMessage("Kayıtlı film taslakları yüklenemedi.")});
 },[collectionId,token]);
 async function savedRequest(id?:string,body?:unknown){
  const url=savedPath+"?collection="+encodeURIComponent(collectionId)+(id?"&id="+encodeURIComponent(id):"");
  const r=await fetch(url,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
  const d=await r.json();if(!r.ok||!d.ok)throw Error("Film taslağı işlemi doğrulanamadı.");return d;
 }
 async function loadList(epoch:number){const d=await savedRequest();if(alive.current&&epoch===generation.current)setSaved(Array.isArray(d.records)?d.records:[]);}
 async function openSaved(id:string,remove=false){
  if(lock.current||!collectionId)return;lock.current=true;setBusy(true);setQueue(null);setMessage("");const epoch=++generation.current;
  try{
   if(remove){await savedRequest(undefined,{action:"delete_draft",id,collection:collectionId});if(alive.current&&epoch===generation.current){if(savedId===id)setSavedId(null);setPlan(null);setMessage("Film taslağı silindi.");}await loadList(epoch);return;}
   const d=await savedRequest(id),v=d.record?.draft;
   if(d.dispatchEnabled!==false||d.record?.id!==id||!v||!Array.isArray(v.scenes)||v.scenes.length<2||v.scenes.length>20)throw Error("Film kaydı doğrulanamadı.");
   if(alive.current&&epoch===generation.current){setTitle(v.title);setAspect(v.aspect);setAudio(v.generateAudio);setSeed(v.seed===undefined?"":String(v.seed));setBudget(String(v.budgetMicroUSD/1000000));setScenes(v.scenes);setSavedId(id);setPlan(null);setMessage("Taslak açıldı. Üretim öncesi güncel referans ve izinleri yeniden doğrulayın.");}
  }catch(e){if(alive.current&&epoch===generation.current)setMessage(e instanceof Error?e.message:"Film kaydı açılamadı.")}
  finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 function change(fn:()=>void){if(lock.current)return;generation.current++;setPlan(null);setQueue(null);setSavedId(null);setMessage("");fn()}
 function update(id:string,patch:Partial<Scene>){change(()=>setScenes(rows=>rows.map(r=>r.id===id?{...r,...patch}:r)))}
 function move(i:number,delta:number){change(()=>setScenes(rows=>{const next=[...rows];[next[i],next[i+delta]]=[next[i+delta],next[i]];return next.map((r,j)=>j===0?{...r,continuePrevious:false}:r)}))}
 async function compile(save=false){
  if(lock.current||!collectionId||save&&!plan)return;const expectedHash=plan?.hash;lock.current=true;setBusy(true);setPlan(null);setQueue(null);setMessage("");const epoch=generation.current;
  try{
   const budgetMicroUSD=Math.round(Number(budget)*1000000);
   const r=await fetch("/api/studio/asset-library/extended",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(125000),body:JSON.stringify({action:save?"storyboard_save":"storyboard",...(save?{expectedHash}:{}),id:collectionId,storyboard:{title,aspect,generateAudio:audio,budgetMicroUSD,scenes,...(seed===""?{}:{seed:Number(seed)})}})});
   const d=await r.json();
   if(!r.ok||!d.ok){const errors:Record<string,string>={plan_changed:"Koleksiyon veya referans değişti. Planı tekrar doğrulayın.",storyboard_save_rejected:"Taslak kaydı doğrulanamadı. İzinleri ve kayıt sınırını kontrol edin.",storyboard_budget_exceeded:"Tahmini sağlayıcı maliyeti bütçe sınırını aşıyor.",storyboard_frame_capacity:"Son kare için bir görsel referans yuvası boş bırakılmalı.",permission_review_required:"Referans izinleri henüz doğrulanmadı.",permission_scope:"Yüz veya ses kullanım izni eksik."};throw Error(errors[d.code]??"Sahne planı doğrulanamadı. Koleksiyon ve ayarları kontrol edin.")}
   if(d.storyboard?.dispatchEnabled!==false||!Array.isArray(d.storyboard.scenes)||d.storyboard.scenes.length!==scenes.length)throw Error("Plan doğrulanamadı.");
   if(alive.current&&epoch===generation.current){setPlan(d.storyboard);if(!save)setSavedId(saved.find(r=>r.plan_hash===d.storyboard.hash)?.id??null);if(save){if(typeof d.storyboardId!=="string"||d.storyboard.hash!==expectedHash)throw Error("Kayıt doğrulanamadı.");setSavedId(d.storyboardId);setMessage("Film taslağı ve sahne sırası buluta kaydedildi. Kredi kesilmedi.");}}
   if(save)await loadList(epoch);
  }catch(e){if(alive.current&&epoch===generation.current)setMessage(e instanceof Error?e.message:"Plan hazırlanamadı.")}
  finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 async function checkQueue(){
  if(lock.current||!savedId||!plan)return;
  lock.current=true;setBusy(true);setQueue(null);setMessage("");const epoch=generation.current;
  try{
   const d=await savedRequest(undefined,{action:"queue_check",id:savedId,collection:collectionId,expectedHash:plan.hash});
   if(d.queue?.dispatchEnabled!==false||d.queue?.tariffApproved!==false)throw Error("Hazırlık sonucu doğrulanamadı.");
   if(alive.current&&epoch===generation.current)setQueue(d.queue);
  }catch(e){if(alive.current&&epoch===generation.current)setMessage(e instanceof Error?e.message:"Kredi kontrolü başarısız.")}
  finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 const seconds=scenes.reduce((sum,s)=>sum+s.duration,0);
 return <section style={{display:"grid",gap:10,border:"1px solid var(--cr-line)",borderRadius:12,padding:16}}>
 <h3>MAGI-2 · Çok sahneli film planı</h3><small>Aynı seçili koleksiyon bütün sahnelerde kullanılır. Bu ekran yalnızca planlama yapar; otomatik üretim, kesin tutarlılık ve müşteri kredi tarifesi etkin değildir.</small>
 {!collectionId&&<p role="status">Önce yukarıdan bir koleksiyon seç.</p>}
 {collectionId&&<div style={{display:"grid",gap:6}}><h4>Kayıtlı film taslakları</h4>{saved.length===0&&<small>Henüz kayıt yok.</small>}{saved.map(r=><div key={r.id} style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}><strong>{r.title}</strong><small>{r.total_seconds} sn · ${(r.estimated_micro_usd/1000000).toFixed(2)} tahmin</small><button type="button" disabled={busy} onClick={()=>{if(window.confirm("Mevcut ekrandaki taslak yerine bu kaydı aç?"))void openSaved(r.id)}}>Aç</button><button type="button" disabled={busy} onClick={()=>{if(window.confirm("Bu kayıtlı film taslağını sil? Varlıklar silinmez."))void openSaved(r.id,true)}}>Sil</button></div>)}</div>}
 <fieldset disabled={busy} style={{display:"grid",gap:10,border:0,padding:0}}>
 <label>Proje adı<input value={title} maxLength={120} onChange={e=>change(()=>setTitle(e.target.value))}/></label>
 <label>Oran<select value={aspect} onChange={e=>change(()=>setAspect(e.target.value))}>{["16:9","9:16","1:1","4:3","3:4","21:9"].map(x=><option key={x}>{x}</option>)}</select></label>
 <label><input type="checkbox" checked={audio} onChange={e=>change(()=>setAudio(e.target.checked))}/> Tüm sahnelerde ses üret</label>
 <label>Ortak seed (isteğe bağlı)<input type="number" min={0} max={2147483647} value={seed} onChange={e=>change(()=>setSeed(e.target.value))}/></label>
 <label>Sağlayıcı bütçe üst sınırı (USD)<input type="number" min={0.32} max={48} step={0.01} value={budget} onChange={e=>change(()=>setBudget(e.target.value))}/></label>
 {scenes.map((s,i)=><div key={s.id} style={{display:"grid",gap:6,border:"1px solid var(--cr-line)",padding:12,borderRadius:8}}>
 <strong>Sahne {i+1}</strong><label>Başlık<input maxLength={120} value={s.title} onChange={e=>update(s.id,{title:e.target.value})}/></label>
 <label>Sahne / diyalog<textarea maxLength={4000} rows={3} value={s.prompt} onChange={e=>update(s.id,{prompt:e.target.value})}/></label>
 <label>Süre (4–30 saniye)<input type="number" min={4} max={30} value={s.duration} onChange={e=>update(s.id,{duration:Number(e.target.value)})}/></label>
 {i>0&&<label><input type="checkbox" checked={s.continuePrevious} onChange={e=>update(s.id,{continuePrevious:e.target.checked})}/> Önceki sahnenin doğrulanmış son karesini bekle</label>}
 <div style={{display:"flex",gap:8}}><button type="button" disabled={i===0} onClick={()=>move(i,-1)}>Yukarı</button><button type="button" disabled={i===scenes.length-1} onClick={()=>move(i,1)}>Aşağı</button><button type="button" disabled={scenes.length<=2} onClick={()=>change(()=>setScenes(rows=>rows.filter(r=>r.id!==s.id).map((r,j)=>j===0?{...r,continuePrevious:false}:r)))}>Sil</button></div></div>)}
 <button type="button" disabled={scenes.length>=20} onClick={()=>change(()=>setScenes(rows=>[...rows,fresh(rows.length+1)]))}>+ Sahne ekle</button>
 <p>{scenes.length} sahne · {seconds} saniye · ${(seconds*.08).toFixed(2)} ön tahmin (sağlayıcı maliyeti)</p>
 <button type="button" className="cr-action" disabled={!collectionId||busy||!title.trim()||scenes.length<2||scenes.some(s=>!s.prompt.trim()||!s.title.trim())} onClick={()=>void compile()}>Tüm sahnelerin planını doğrula</button></fieldset>
 {plan&&<div style={{display:"grid",gap:6}}><strong>Plan hazır · üretim kapalı</strong><p>{plan.totalSeconds} saniye · {plan.providerCredits} PoYo kredisi · ${(plan.providerMicroUSD/1000000).toFixed(2)} tahmini maliyet</p>{plan.scenes.map(s=><div key={s.id}>{s.ordinal+1}. {s.title} · {s.startSeconds}–{s.endSeconds} sn · {s.continuity==="await_verified_previous_frame"?"Önceki doğrulanmış kare bekleniyor":"Ortak varlık profilleri"}</div>)}<small>Plan özeti: {plan.hash.slice(0,16)}. {savedId?"Buluta kaydedildi; ücretli üretim işi değil.":"Henüz buluta kaydedilmedi."}</small><button type="button" className="cr-action" disabled={busy||!!savedId} onClick={()=>void compile(true)}>{savedId?"Taslak kaydedildi":"Doğrulanmış film taslağını buluta kaydet"}</button>{savedId&&<button type="button" className="cr-action" disabled={busy} onClick={()=>void checkQueue()}>Kuyruk ve kredi hazırlığını kontrol et (test)</button>}</div>}
 {queue&&<div style={{border:"1px solid var(--cr-line)",borderRadius:8,padding:12,display:"grid",gap:6}}><strong>{queue.state==="paused_credits"?"Hazırlık duraklatıldı · kredi yetersiz":queue.state==="permission_review"?"Referans izni inceleme gerekli":"Üretim onayı bekleniyor"}</strong><p>Kullanılabilir kredi: {queue.availableCredits} · İlk sahne tahmini: {queue.nextCandidateCredits} · Film tahmini: {queue.totalCandidateCredits}</p>{queue.shortfall>0&&<p>İlk sahne için eksik kredi: {queue.shortfall}</p>}<small>Aday tarife, kesin müşteri fiyatı değildir. Bu işlem bakiye ayırmaz, kredi kesmez ve üretim başlatmaz.</small><button type="button" disabled={busy} onClick={()=>void checkQueue()}>Durumu yeniden kontrol et</button></div>}
 <StoryboardIsolatedTest token={token} savedId={savedId} planHash={plan?.hash??null}/>
 {busy&&<p role="status">Plan doğrulanıyor…</p>}{message&&<p role="alert">{message}</p>}
 </section>
}
