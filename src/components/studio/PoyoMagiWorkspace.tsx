"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "@supabase/supabase-js";
import {z} from "zod";
import StudioAssetLibrary from "./StudioAssetLibrary";
import StudioAssetExpansion from "./StudioAssetExpansion";
import LocalVideoEditor from "./LocalVideoEditor";
const api="/api/studio/poyo-magi-canary";
const jobSchema=z.object({id:z.string().uuid(),title:z.string(),state:z.string(),totalCredits:z.number(),spentCredits:z.number(),notice:z.object({available:z.number(),shortfall:z.number(),level:z.string()}),deliveryAvailable:z.boolean(),runs:z.array(z.object({state:z.string(),providerTaskRecorded:z.boolean()}))});
const stateLabels:Record<string,string>={queued:"Onaylandı / sırada",paused_credits:"Kredi bekleniyor",running:"Sağlayıcı işlemi devam ediyor",ready:"Doğrulanmış MP4 hazır",reconcile_required:"İnceleme gerekli — tekrar üretim yok",failed:"Başarısız",cancelled:"İptal"};
type Job=z.infer<typeof jobSchema>;
const viewSchema=z.object({jobId:z.string().uuid(),maximumMicroUSD:z.number(),job:jobSchema.nullable()});
const planSchema=z.object({planHash:z.string().regex(/^[a-f0-9]{64}$/),totalCredits:z.number().int().positive(),estimatedProviderMicroUSD:z.number(),creditCheck:z.object({ok:z.boolean(),balance:z.number().optional(),shortfall:z.number().optional()})});
export default function PoyoMagiWorkspace({databaseUrl,publishableKey}:{databaseUrl:string;publishableKey:string}){
 const db=useMemo(()=>createClient(databaseUrl,publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:"crelavo-isolated-poyo-canary"}}),[databaseUrl,publishableKey]);
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[session,setSession]=useState<{owner:string;token:string}|null>(null),[view,setView]=useState<z.infer<typeof viewSchema>|null>(null),[job,setJob]=useState<Job|null>(null),[title,setTitle]=useState("Video acceptance"),[prompt,setPrompt]=useState("A cobalt blue ceramic vase on a wooden table, subtle camera movement, soft natural daylight, quiet room ambience."),[duration,setDuration]=useState(4),[aspect,setAspect]=useState<"16:9"|"9:16">("16:9"),[quote,setQuote]=useState<z.infer<typeof planSchema>|null>(null),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[asset,setAsset]=useState<{url:string;bytes:number}|null>(null);
 const [analysis,setAnalysis]=useState<{durationSeconds:number;cuts:number[]}|null>(null),[trimStart,setTrimStart]=useState(0),[trimEnd,setTrimEnd]=useState(1),[trimAspect,setTrimAspect]=useState<"16:9"|"9:16"|"1:1">("16:9"),[edited,setEdited]=useState<{url:string;bytes:number}|null>(null);
 const [editorFile,setEditorFile]=useState<File|null>(null),[editorOpen,setEditorOpen]=useState(false);
 const editedUrl=useRef("");
 const lock=useRef(false),generation=useRef(0),alive=useRef(true),objectUrl=useRef(""),video=useRef<HTMLVideoElement>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);if(editedUrl.current)URL.revokeObjectURL(editedUrl.current);void db.auth.signOut({scope:"local"})}},[db]);
 const guarded=async(fn:(epoch:number)=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setMessage("");const epoch=generation.current;try{await fn(epoch)}catch(e){if(alive.current&&epoch===generation.current)setMessage(e instanceof Error&&e.message==="invalid_credentials"?"Test hesabının e-posta veya parolası yanlış. Normal Crelavo hesabı ile test hesabının parolaları farklı olabilir.":e instanceof Error&&e.message==="auth_unavailable"?"Test hesabında oturum açılamadı. Giriş bilgilerini kontrol edin.":e instanceof Error&&e.message==="poyo_preflight_ffmpeg_unavailable"?"FFmpeg video işleme motoru sunucuda bulunamadı. Üretim başlatılmadı.":e instanceof Error&&e.message==="poyo_preflight_private_storage_unavailable"?"Özel video depolaması hazırlanamadı. Üretim başlatılmadı.":e instanceof Error&&e.message==="quote_changed"?"Onaylı üretim planı doğrulanamadı. Üretim başlatılmadı.":"İşlem doğrulanamadı. Durumu yenileyin; yeni üretim başlatmayın.")}finally{lock.current=false;if(alive.current)setBusy(false)}};
 const valid=(epoch:number)=>{if(!alive.current||epoch!==generation.current)throw Error("session_changed");};
 async function request(token:string,body?:unknown){
  const r=await fetch(api,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(body?125000:20000)});
  const data=await r.json();if(!r.ok||!data.ok)throw Error(typeof data.code==="string"?data.code:"request_unconfirmed");return data;
 }
 async function refresh(token:string,epoch:number){const data=viewSchema.parse(await request(token));valid(epoch);setView(data);setJob(data.job);}
 async function signIn(){await guarded(async epoch=>{const r=await db.auth.signInWithPassword({email:email.trim(),password});setPassword("");if(r.error||!r.data.session||!r.data.user?.id)throw Error(r.error?.code==="invalid_credentials"?"invalid_credentials":"auth_unavailable");const token=r.data.session.access_token;try{await refresh(token,epoch)}catch(e){await db.auth.signOut({scope:"local"});throw e}valid(epoch);setSession({owner:r.data.user.id,token});});}
 async function signOut(){if(lock.current)return;generation.current++;setSession(null);setView(null);setJob(null);setQuote(null);setConfirm(false);setPassword("");setEmail("");setMessage("");if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current="";setAsset(null);setEditorFile(null);setEditorOpen(false);if(editedUrl.current)URL.revokeObjectURL(editedUrl.current);editedUrl.current="";setEdited(null);setAnalysis(null);await db.auth.signOut({scope:"local"});}
 const draft=()=>({jobId:view?.jobId,title,input:{model:"magi-2",prompt,duration:4,aspect:"16:9",generateAudio:true},autoResume:false});
 function invalidate(){setQuote(null);setConfirm(false);}
 async function action(kind:"quote"|"create"|"tick"|"poll"|"recover"|"refresh"|"preview"|"analyze"|"edit"){
  if(!session||!view)return;const token=session.token;
  await guarded(async epoch=>{
   if(kind==="refresh"){await refresh(token,epoch);return;}
   if(kind==="quote"){const result=planSchema.parse((await request(token,{action:"quote",draft:draft()})).plan);valid(epoch);setQuote(result);setConfirm(false);return;}
   if(kind==="create"){if(!quote||!confirm||job)return;await request(token,{action:"create",draft:draft(),planHash:quote.planHash,approvedCredits:quote.totalCredits,confirmProduction:true});valid(epoch);setConfirm(false);setQuote(null);await refresh(token,epoch);return;}
   if(kind==="analyze"){const result=z.object({durationSeconds:z.number().positive(),cuts:z.array(z.number()).max(500)}).parse((await request(token,{action:"analyze"})).analysis);valid(epoch);setAnalysis(result);setTrimStart(0);setTrimEnd(Math.min(result.durationSeconds,60));return;}
   if(kind==="preview"||kind==="edit"){
    const result=kind==="preview"?await request(token,{action:"download",download:false}):await request(token,{action:"edit",trim:{start:trimStart,end:trimEnd,aspect:trimAspect}});
    const media=kind==="preview"?result:result.edit;
    const u=new URL(String(media.url));
    if(u.origin!==databaseUrl||u.username||u.password||u.hash||!u.pathname.startsWith("/storage/v1/object/sign/central-video-private/"))throw Error("private_url");
    const r=await fetch(u.href,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(30000)});if(!r.ok||r.headers.get("Content-Type")?.split(";")[0]!=="video/mp4")throw Error("media");
    const reader=r.body?.getReader();if(!reader)throw Error("body");const chunks:Uint8Array<ArrayBuffer>[]=[];let size=0;try{for(;;){const a=await reader.read();if(a.done)break;size+=a.value.length;if(size>64*1024*1024)throw Error("size");chunks.push(new Uint8Array(a.value))}}finally{await reader.cancel().catch(()=>{})}
    
    valid(epoch);if(size<32)throw Error("media_size");const url=URL.createObjectURL(new Blob(chunks,{type:"video/mp4"}));
    if(kind==="edit"){if(editedUrl.current)URL.revokeObjectURL(editedUrl.current);editedUrl.current=url;setEdited({url,bytes:size});}
    else{if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=url;setAsset({url,bytes:size});setEditorFile(new File(chunks,"crelavo-magi-2.mp4",{type:"video/mp4"}));setEditorOpen(false);}return;
   }
   await request(token,{action:kind});valid(epoch);await refresh(token,epoch);
  });
 }
 // Only check an already recorded provider task. Never automatically start production.
 useEffect(()=>{
  if(!session||job?.state!=="running"||!job.runs.some(r=>r.providerTaskRecorded)||busy)return;
  const timer=window.setTimeout(()=>{if(document.visibilityState==="visible"&&!lock.current)void action("poll");},15000);
  // A hidden tab resumes via a fresh read-only refresh when visible.
  const onVisible=()=>{if(document.visibilityState==="visible"&&!lock.current)void action("refresh");};
  document.addEventListener("visibilitychange",onVisible);
  return()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",onVisible);};
 },[session,job,busy]);
 return <main className="cr-premium" style={{maxWidth:1000,margin:"auto",padding:"32px 20px",display:"grid",gap:18}}>
 <h1>Video üretimi — izole kabul testi</h1><p>PoYo MAGI-2 · 1080p · 4 saniye · sesli · Test hesabı. Gerçek sağlayıcı maliyeti oluşabilir; canlı müşterilere açık değildir. Test projesi tek üretimle sınırlıdır.</p>
 {!session?<form onSubmit={e=>{e.preventDefault();void signIn()}} style={{display:"grid",gap:10,maxWidth:450}}><label>Test hesabı e-posta<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Test hesabı parola<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="cr-action" disabled={busy}>Test hesabıyla giriş</button></form>:<>
 <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className="cr-action" disabled={busy} onClick={()=>void action("refresh")}>Durumu yenile</button><button className="cr-action" disabled={busy} onClick={()=>void signOut()}>Test oturumunu kapat</button></div>
 {!job&&<section style={{display:"grid",gap:12,border:"1px solid var(--cr-line)",borderRadius:12,padding:16}}><h2>Üretim planı</h2><p>İzin verilen tahmini API üst sınırı: {view?(view.maximumMicroUSD/1000000).toFixed(2):"—"} USD</p><fieldset disabled={busy} style={{display:"grid",gap:10,border:0,padding:0}}><label>Proje adı<input maxLength={160} value={title} onChange={e=>{setTitle(e.target.value);invalidate()}}/></label><label>Sahne açıklaması<textarea rows={4} maxLength={1000} value={prompt} onChange={e=>{setPrompt(e.target.value);invalidate()}}/></label><p>4 saniye · 16:9 · 1080p · sesli MP4 · 64 PoYo kredisi</p><button className="cr-action" disabled={busy||!prompt.trim()||!title.trim()} onClick={()=>void action("quote")}>Kredi ve tahmini maliyeti hesapla</button></fieldset>
 {quote&&<div style={{display:"grid",gap:10}}><strong>{quote.totalCredits} test kredisi · { (quote.estimatedProviderMicroUSD/1000000).toFixed(2)} USD tahmini API maliyeti</strong><p>Kullanılabilir: {quote.creditCheck.balance??"—"} · Eksik: {quote.creditCheck.shortfall??0}</p><label><input type="checkbox" checked={confirm} disabled={busy} onChange={e=>setConfirm(e.target.checked)}/> Bu tek test için üretim planını ve tahmini sağlayıcı maliyetini onaylıyorum.</label><button className="cr-action cr-action-primary" disabled={busy||!confirm} onClick={()=>void action("create")}>Onaylı işi kaydet</button></div>}</section>}
 {job&&<section style={{display:"grid",gap:10,border:"1px solid var(--cr-line)",borderRadius:12,padding:16}}><h2>{job.title}</h2><strong>{stateLabels[job.state]??job.state}</strong><p>Toplam {job.totalCredits} · Kesinleşen {job.spentCredits} · Kullanılabilir {job.notice.available} kredi</p>{job.state==="paused_credits"&&<p role="status">Eksik kredi: {job.notice.shortfall}. Test bakiyesi güncellenince devam edilebilir. Canlı ödeme yapılmaz.</p>}{job.runs.map((r,i)=><p key={i}>İş {i+1}: {r.state} · Sağlayıcı iş numarası {r.providerTaskRecorded?"kayıtlı":"henüz kayıtlı değil"}</p>)}{["queued","paused_credits"].includes(job.state)&&<button className="cr-action cr-action-primary" disabled={busy} onClick={()=>void action("tick")}>Onaylı üretimi başlat / devam ettir</button>}{job.state==="running"&&<button className="cr-action" disabled={busy} onClick={()=>void action("poll")}>Sağlayıcı durumunu kontrol et (yeni üretim yok)</button>}{job.state==="reconcile_required"&&job.runs.some(r=>r.providerTaskRecorded)&&<button className="cr-action" disabled={busy} onClick={()=>void action("recover")}>Mevcut videonun teslimatını tekrar doğrula (yeni üretim yok)</button>}{job.deliveryAvailable&&<button className="cr-action" disabled={busy} onClick={()=>void action("preview")}>Özel MP4 dosyasını aç</button>}</section>}
 <StudioAssetLibrary key={session.owner} token={session.token}/>
 <StudioAssetExpansion key={"expansion-"+session.owner} token={session.token} owner={session.owner} databaseUrl={databaseUrl} publishableKey={publishableKey}/>
 {asset&&<section style={{display:"grid",gap:10}}><h2>Doğrulanmış çıktı</h2><video ref={video} src={asset.url} controls playsInline style={{width:"100%",maxHeight:420,background:"#090b10"}}/><p>{(asset.bytes/1024/1024).toFixed(2)} MB</p><a className="cr-action" href={asset.url} download="crelavo-test-video.mp4">MP4 indir</a><button type="button" className="cr-action" disabled={busy||!editorFile} onClick={()=>setEditorOpen(true)}>Video düzenleyiciye aktar</button><p>İzole düzenleme: orijinal MP4 korunur, düzenlenen zaman çizelgesi yalnızca bu oturumda çalışır. WebM dışa aktarımı kullanılabilir.</p></section>}
 {editorOpen&&editorFile&&<section style={{display:"grid",gap:12}}><button className="cr-action" onClick={()=>{if(window.confirm("Düzenleyiciyi kapat? Kaydedilmemiş düzenlemeler silinir."))setEditorOpen(false)}}>Düzenleyiciyi kapat</button><LocalVideoEditor isolatedSource={editorFile} allowAnonymousLocalSave={false} cloudSyncEnabled={false} mp4Enabled={false}/></section>}
 </>}{busy&&<p role="status">İşlem sürüyor…</p>}{message&&<p role="alert">{message}</p>}</main>;
}
