"use client";
import {useEffect,useRef,useState} from "react";
type Scene={id:string;title:string;prompt:string;duration:number;continuePrevious:boolean};
type Plan={hash:string;totalSeconds:number;providerMicroUSD:number;providerCredits:number;dispatchEnabled:false;scenes:{id:string;title:string;ordinal:number;startSeconds:number;endSeconds:number;continuity:string}[]};
const fresh=(n:number):Scene=>({id:crypto.randomUUID(),title:"Sahne "+n,prompt:"",duration:10,continuePrevious:n>1});
export default function StudioStoryboard({token,collectionId}:{token:string;collectionId:string}){
 const [title,setTitle]=useState("Yeni film"),[scenes,setScenes]=useState<Scene[]>([]),[aspect,setAspect]=useState("16:9"),[audio,setAudio]=useState(true),[seed,setSeed]=useState(""),[budget,setBudget]=useState("5"),[plan,setPlan]=useState<Plan|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const lock=useRef(false),generation=useRef(0),alive=useRef(true);
 useEffect(()=>{alive.current=true;setScenes([fresh(1),fresh(2)]);return()=>{alive.current=false;generation.current++}},[]);
 useEffect(()=>{generation.current++;setPlan(null);setMessage("")},[collectionId,token]);
 function change(fn:()=>void){if(lock.current)return;generation.current++;setPlan(null);setMessage("");fn()}
 function update(id:string,patch:Partial<Scene>){change(()=>setScenes(rows=>rows.map(r=>r.id===id?{...r,...patch}:r)))}
 function move(i:number,delta:number){change(()=>setScenes(rows=>{const next=[...rows];[next[i],next[i+delta]]=[next[i+delta],next[i]];return next.map((r,j)=>j===0?{...r,continuePrevious:false}:r)}))}
 async function compile(){
  if(lock.current||!collectionId)return;lock.current=true;setBusy(true);setPlan(null);setMessage("");const epoch=generation.current;
  try{
   const budgetMicroUSD=Math.round(Number(budget)*1000000);
   const r=await fetch("/api/studio/asset-library/extended",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(125000),body:JSON.stringify({action:"storyboard",id:collectionId,storyboard:{title,aspect,generateAudio:audio,budgetMicroUSD,scenes,...(seed===""?{}:{seed:Number(seed)})}})});
   const d=await r.json();
   if(!r.ok||!d.ok){const errors:Record<string,string>={storyboard_budget_exceeded:"Tahmini sağlayıcı maliyeti bütçe sınırını aşıyor.",storyboard_frame_capacity:"Son kare için bir görsel referans yuvası boş bırakılmalı.",permission_review_required:"Referans izinleri henüz doğrulanmadı.",permission_scope:"Yüz veya ses kullanım izni eksik."};throw Error(errors[d.code]??"Sahne planı doğrulanamadı. Koleksiyon ve ayarları kontrol edin.")}
   if(d.storyboard?.dispatchEnabled!==false||!Array.isArray(d.storyboard.scenes)||d.storyboard.scenes.length!==scenes.length)throw Error("Plan doğrulanamadı.");
   if(alive.current&&epoch===generation.current)setPlan(d.storyboard);
  }catch(e){if(alive.current&&epoch===generation.current)setMessage(e instanceof Error?e.message:"Plan hazırlanamadı.")}
  finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 const seconds=scenes.reduce((sum,s)=>sum+s.duration,0);
 return <section style={{display:"grid",gap:10,border:"1px solid var(--cr-line)",borderRadius:12,padding:16}}>
 <h3>MAGI-2 · Çok sahneli film planı</h3><small>Aynı seçili koleksiyon bütün sahnelerde kullanılır. Bu ekran yalnızca planlama yapar; otomatik üretim, kesin tutarlılık ve müşteri kredi tarifesi etkin değildir.</small>
 {!collectionId&&<p role="status">Önce yukarıdan bir koleksiyon seç.</p>}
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
 {plan&&<div style={{display:"grid",gap:6}}><strong>Plan hazır · üretim kapalı</strong><p>{plan.totalSeconds} saniye · {plan.providerCredits} PoYo kredisi · ${(plan.providerMicroUSD/1000000).toFixed(2)} tahmini maliyet</p>{plan.scenes.map(s=><div key={s.id}>{s.ordinal+1}. {s.title} · {s.startSeconds}–{s.endSeconds} sn · {s.continuity==="await_verified_previous_frame"?"Önceki doğrulanmış kare bekleniyor":"Ortak varlık profilleri"}</div>)}<small>Plan özeti: {plan.hash.slice(0,16)}. Henüz üretim işi kaydedilmedi.</small></div>}
 {busy&&<p role="status">Plan doğrulanıyor…</p>}{message&&<p role="alert">{message}</p>}
 </section>
}
