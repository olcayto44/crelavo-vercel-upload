"use client";
import {useEffect,useRef,useState} from "react";
type View={submissionPaused:boolean;available:number;providerCredits:number;providerMicroUSD:number;testCredits:number;job:null|{state:string;spent_credits:number;total_credits:number;storyboardId:string;runs:{ordinal:number;state:string;taskRecorded:boolean;frameReady:boolean}[];filmReady:boolean}};
const api="/api/studio/storyboard-isolated";
export default function StoryboardIsolatedTest({token,savedId,planHash}:{token:string;savedId:string|null;planHash:string|null}){
 const [view,setView]=useState<View|null>(null),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[message,setMessage]=useState(""),[film,setFilm]=useState("");
 const alive=useRef(true),generation=useRef(0),lock=useRef(false),url=useRef("");
 async function request(body?:unknown){
  const r=await fetch(api,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(125000)});
  const d=await r.json();if(!r.ok||!d.ok)throw Error(d.code??"unconfirmed");return d;
 }
 useEffect(()=>{alive.current=true;const epoch=++generation.current;lock.current=false;setView(null);setBusy(false);setConfirm(false);setFilm("");setMessage("");void request().then(d=>{if(alive.current&&epoch===generation.current)setView(d.view)}).catch(()=>{});return()=>{alive.current=false;generation.current++;if(url.current)URL.revokeObjectURL(url.current);url.current=""}},[token]);
 useEffect(()=>{setConfirm(false)},[savedId,planHash]);
 async function run(action:string){
  if(lock.current||action==="tick"&&view?.submissionPaused)return;const epoch=generation.current;const current=()=>alive.current&&epoch===generation.current;lock.current=true;setBusy(true);setMessage("");
  try{
   const d=await request(action==="create"?{action,id:savedId,hash:planHash,confirm:true,fictionalOnly:true,approvedProviderMicroUSD:640000,approvedTestCredits:388}:action==="sample"?{action,confirm:true,approvedProviderMicroUSD:640000,approvedTestCredits:388}:action==="tick"?{action,confirm:true}:action==="refresh"?undefined:{action});
   if(!current())return;if(d.view)setView(d.view);
   if(action==="download"){
    const u=new URL(d.url);if(u.origin!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||u.username||u.password||u.hash||!u.pathname.startsWith("/storage/v1/object/sign/central-video-private/"))throw Error("private_url");
    const r=await fetch(u.href,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(30000)});if(!r.ok||r.headers.get("content-type")?.split(";")[0]!=="video/mp4")throw Error("download");
    const rd=r.body?.getReader();if(!rd)throw Error("download");const chunks:Uint8Array<ArrayBuffer>[]=[];let total=0;try{for(;;){const x=await rd.read();if(x.done)break;total+=x.value.byteLength;if(total>50000000)throw Error("download_size");chunks.push(new Uint8Array(x.value))}}finally{await rd.cancel().catch(()=>{})}
    if(total<32||!current())return;if(url.current)URL.revokeObjectURL(url.current);url.current=URL.createObjectURL(new Blob(chunks,{type:"video/mp4"}));setFilm(url.current);
   }
   if(action==="create"||action==="sample")setConfirm(false);
  }catch(e){const code=e instanceof Error?e.message:"";const labels:Record<string,string>={isolated_test_shape:"Tam olarak iki 4 saniyelik sahne, 16:9, ses açık, ikinci sahnede önceki kare ve 0,64 USD bütçe gerekiyor.",isolated_test_no_personal_media:"İlk kabul testinde yüklenmiş medya veya gerçek kişi referansı kullanılamaz.",insufficient_credits:"Test hesabında 388 kullanılabilir kredi gerekiyor.",storyboard_changed:"Kaydı yeniden doğrulayın.",single_test_already_created:"Tek test hakkı kullanılmış. Durumu yenileyin."};if(current())setMessage(labels[code]??"İşlem doğrulanamadı. Durumu yenileyin; tekrar ücretli gönderim yapmayın.")}
  finally{if(current()){lock.current=false;setBusy(false)}}
 }
 if(!view)return null;
 const j=view.job;
 const statuses:Record<string,string>={queued:"Başlatılabilir",paused_credits:"Kredi bekleniyor",running:"Üretim sürüyor",ready:"Tamamlandı",reconcile_required:"Sağlayıcı incelemesi",review:"İnceleme gerekiyor",claimed:"Hazırlanıyor",submitted:"Sağlayıcı kuyruğunda",polling:"Kontrol ediliyor",failed:"Başarısız"};
 const stateLabel=(state:string)=>statuses[state]??state;
 return <section style={{display:"grid",gap:10,border:"1px solid var(--cr-line)",padding:12,borderRadius:8}}>
 <h3>Gerçek iki sahneli MAGI-2 kabul testi</h3><p>İzole test hesabı · toplam 8 saniye, 1080p, sesli · tahmini 0,64 USD (128 PoYo kredisi), 388 Crelavo test kredisi. Tek proje, her sahne tek gönderim; normal müşterilere açık değil.</p>
 <p>Kullanılabilir test kredisi: <strong>{view.available}</strong></p>
 {view.submissionPaused&&<div role="status" style={{padding:12,borderRadius:8,background:"rgba(245,158,11,.08)",border:"1px solid rgba(245,158,11,.35)"}}><strong>PoYo üretimi geçici olarak duraklatıldı</strong><p>Sağlayıcı destek yanıtı bekleniyor. Yeni ücretli istek gönderilmeyecek. Kayıtlı işlerin durumunu kontrol edebilirsiniz.</p></div>}
 {!j?<><p>Hazır test: özgün kurgusal robot Nova, iki diyaloglu sahne, aynı görünüm ve ses yönlendirmesi. Kişisel dosya kullanılmaz.</p><button className="cr-action" type="button" disabled={busy||view.available<388} onClick={()=>{if(window.confirm("Tek test projesini 388 test kredisi ve tahmini 0,64 USD üst sınırıyla kaydet? Henüz ücretli üretim başlamaz."))void run("sample")}}>Hazır Nova kabul testini oluştur</button><p>İstersen kendi kurgu sahne taslağını da kullanabilirsin. İki 4 saniyelik sahne oluştur; 16:9, ses açık, bütçe 0,64 USD, ikinci sahne önceki kareyi beklemeli. Yalnızca kurgu karakter/ürün açıklamaları içeren, yüklenmiş medyası olmayan koleksiyon kullan. Planı doğrula ve kaydet.</p><label><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)} disabled={busy}/> Yalnızca kurgu içerik kullanıyorum ve toplam test maliyetini onaylıyorum.</label><button className="cr-action" type="button" disabled={busy||!confirm||!savedId||!planHash||view.available<388} onClick={()=>void run("create")}>Tek kabul testi işini kaydet</button></>:<>
 <strong>İş durumu: {stateLabel(j.state)} · Kesinleşen {j.spent_credits}/{j.total_credits} kredi</strong>
 {j.runs.map(r=><p key={r.ordinal}>Sahne {r.ordinal+1}: {stateLabel(r.state)} · {r.taskRecorded?"İş numarası kayıtlı":"İş numarası yok"} {r.frameReady?"· Son kare hazır":""}</p>)}
 {!view.submissionPaused&&["queued","paused_credits"].includes(j.state)&&<button className="cr-action" type="button" disabled={busy} onClick={()=>{if(window.confirm("Sıradaki tek sahne için tahmini 0,32 USD sağlayıcı maliyetini onaylıyor musunuz?"))void run("tick")}}>Sıradaki onaylı sahneyi başlat</button>}
 {j.state==="running"&&<button className="cr-action" type="button" disabled={busy} onClick={()=>void run("poll")}>Mevcut sağlayıcı işini kontrol et</button>}
 {j.state==="ready"&&!j.filmReady&&<button className="cr-action" type="button" disabled={busy} onClick={()=>void run("assemble")}>Sahneleri birleştir ve özel MP4 kaydet</button>}
 {j.filmReady&&<button className="cr-action" type="button" disabled={busy} onClick={()=>void run("download")}>Doğrulanmış filmi aç</button>}
 {j.state==="reconcile_required"&&<p>Sağlayıcı veya kredi sonucu inceleme gerektiriyor. Yeni sahne başlatılmayacak.</p>}
 </>}
 <button className="cr-action" type="button" disabled={busy} onClick={()=>void run("refresh")}>Durumu yenile</button>{film&&<><video controls playsInline src={film} style={{width:"100%",maxHeight:420}}/><a href={film} download="crelavo-storyboard-test.mp4">MP4 indir</a></>}
 {message&&<p role="alert">{message}</p>}</section>
}
