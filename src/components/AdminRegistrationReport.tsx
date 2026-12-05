"use client";
import {useEffect,useState} from "react";
type Report={updatedAt:string;days:number;totalMembers:number;today:number;yesterday:number;last7:number;last30:number;selectedCount:number;daily:{date:string;count:number}[];page:number;pageSize:number;users:{id:string;email:string|null;name:string|null;registeredAt:string;confirmed:boolean;provider:string;lastSignIn:string|null}[]};
const fmt=(n:number)=>n.toLocaleString("tr-TR");
const dt=(v:string|null)=>v?new Date(v).toLocaleString("tr-TR",{timeZone:"Europe/Istanbul"}):"—";
export function AdminRegistrationReport(){
 const [days,setDays]=useState(1),[page,setPage]=useState(1),[report,setReport]=useState<Report|null>(null),[error,setError]=useState("");
 useEffect(()=>{let active=true,busy=false;let controller:AbortController|null=null;
 async function load(){if(busy||document.hidden)return;busy=true;controller=new AbortController();try{const r=await fetch("/api/admin/registrations?days="+days+"&page="+page,{cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});const d=await r.json();if(!r.ok||typeof d.today!=="number"||!Array.isArray(d.users)||d.days!==days||d.page!==page)throw Error("report_unavailable");if(active){setReport(d);setError("")}}catch{if(active)setError("Kayıt raporu alınamadı; varsa son başarılı ölçüm gösteriliyor.")}finally{busy=false}}
 void load();const t=setInterval(load,60000);const show=()=>{if(!document.hidden)void load()};document.addEventListener("visibilitychange",show);return()=>{active=false;controller?.abort();clearInterval(t);document.removeEventListener("visibilitychange",show)}},[days,page]);
 const selected=report?.days===days&&report.page===page?report:null;
 const max=Math.max(1,...(selected?.daily.map(x=>x.count)??[]));
 return <section className="card admin-wide-card" style={{marginBlock:12}}>
 <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}><h2 style={{margin:0}}>Yeni üye kayıtları</h2><a className="btn secondary" href="/admin/users">Tüm üyeler</a></div>
 <p style={{color:"var(--muted)"}}>Supabase Auth · İstanbul saati · Yönetici ve anonim hesaplar hariç. Ziyaret değil, oluşturulmuş mevcut hesaplar.</p>
 <div className="admin-info-grid">{[["Bugün yeni kayıt",report?.today],["Dün",report?.yesterday],["Son 7 gün",report?.last7],["Son 30 gün",report?.last30],["Toplam üye",report?.totalMembers]].map(([label,n])=><div key={String(label)}><span>{label}</span><strong>{typeof n==="number"?fmt(n):"—"}</strong><small>Gerçek hesap</small></div>)}</div>
 <p role="status" style={{color:"var(--muted)",minHeight:20}}>{error||(!report?"Kayıtlar yükleniyor…":"Dakikada bir yenilenir.")}{report?" · Son ölçüm: "+dt(report.updatedAt):""}</p>
 <div className="button-nav" style={{marginBlock:12}}>{[[1,"Bugün"],[7,"7 gün"],[30,"30 gün"]].map(([n,label])=><button key={n} type="button" className={days===n?"btn":"btn secondary"} aria-pressed={days===n} onClick={()=>{setDays(Number(n));setPage(1)}}>{label}</button>)}</div>
 {selected&&<><h3>Günlük kayıt sayısı</h3>{selected.daily.map(r=><div key={r.date} style={{display:"grid",gridTemplateColumns:"100px 1fr 50px",alignItems:"center",gap:10,marginBlock:5,fontSize:13}}><span>{r.date.split("-").reverse().join(".")}</span><div style={{height:8,background:"rgba(66,133,244,.12)",borderRadius:8}}><div style={{height:8,width:(r.count/max*100)+"%",background:"#4285f4",borderRadius:8}}/></div><strong style={{textAlign:"right"}}>{fmt(r.count)}</strong></div>)}
 <h3 style={{marginTop:18}}>Kayıt olan kullanıcılar · {fmt(selected.selectedCount)}</h3>
 {selected.users.length===0?<p>Bu dönemde listelenecek yeni hesap yok.</p>:<div style={{overflowX:"auto"}}><table><thead><tr><th>Ad / e-posta</th><th>Kayıt tarihi ve saati</th><th>Kayıt yöntemi</th><th>E-posta doğrulaması</th><th>Son giriş</th></tr></thead><tbody>{selected.users.map(u=><tr key={u.id}><td style={{overflowWrap:"anywhere"}}>{u.name&&<><strong>{u.name}</strong><br/></>}{u.email??"E-posta yok"}</td><td>{dt(u.registeredAt)}</td><td>{u.provider}</td><td>{u.confirmed?"Doğrulandı":"Doğrulanmadı"}</td><td>{dt(u.lastSignIn)}</td></tr>)}</tbody></table></div>}
 <div className="button-nav"><button type="button" className="btn secondary" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Önceki</button><span>Sayfa {page} / {Math.max(1,Math.ceil(selected.selectedCount/selected.pageSize))}</span><button type="button" className="btn secondary" disabled={page*selected.pageSize>=selected.selectedCount} onClick={()=>setPage(p=>p+1)}>Sonraki</button></div>
 </>}{!selected&&report&&!error&&<p>Seçili dönem yükleniyor…</p>}
 <small style={{color:"var(--muted)"}}>Silinmiş hesaplar geçmiş sayıdan çıkar. Trafik kaynakları ve ziyaret dönüşümleri ayrı raporda gösterilir.</small>
 </section>
}
