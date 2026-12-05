"use client";
import {useEffect,useState} from "react";
type Live={active5Minutes:number;active30Minutes:number;updatedAt:string};
type Row={label:string;activeUsers:number;sessions:number;pageViews:number};
type History={updatedAt:string;timeZone:string|null;totals:{totalUsers:number;activeUsers:number;sessions:number;pageViews:number;averageSessionDuration:number};daily:{date:string;activeUsers:number;sessions:number;pageViews:number}[];pages:{label:string;pageViews:number;activeUsers:number}[];countries:Row[];sources:Row[];devices:Row[];thresholded:boolean};
const messages:Record<string,string>={not_configured:"Google Analytics okuma erişimi henüz tanımlanmadı.",invalid_property:"GA4 mülk kimliği sayısal olmalıdır.",invalid_credentials:"Servis hesabı yapılandırması geçersiz.",google_auth_failed:"Google kimlik doğrulaması başarısız.",api_disabled:"Google Analytics Data API etkin değil.",property_access_denied:"Servis hesabının GA4 mülkünü okuma izni yok veya mülk kimliği yanlış.",quota_exceeded:"Google API kota sınırına ulaşıldı.",report_unavailable:"Google raporu şu anda alınamıyor.",invalid_report:"Google rapor biçimi doğrulanamadı."};
const fmt=(n:number)=>n.toLocaleString("tr-TR");
const time=(s:string)=>new Date(s).toLocaleTimeString("tr-TR",{timeZone:"Europe/Istanbul"});
const duration=(v:number)=>Math.floor(v/60)+" dk "+Math.floor(v%60)+" sn";
function useReport<T>(url:string,interval:number,enabled=true){
 const [data,setData]=useState<T|null>(null),[error,setError]=useState("");
 useEffect(()=>{if(!enabled)return;let active=true,busy=false;let controller:AbortController|null=null;setData(null);setError("");
 async function load(){if(busy||document.hidden)return;busy=true;controller=new AbortController();try{const r=await fetch(url,{cache:"no-store",signal:controller.signal});const d=await r.json();if(!r.ok)throw Error(typeof d.error==="string"?d.error:"report_unavailable");if(active){setData(d);setError("")}}catch(e){if(active){setData(null);setError(e instanceof Error?e.message:"report_unavailable")}}finally{busy=false}}
 void load();const t=setInterval(load,interval);const show=()=>{if(!document.hidden)void load()};document.addEventListener("visibilitychange",show);return()=>{active=false;controller?.abort();clearInterval(t);document.removeEventListener("visibilitychange",show)}},[url,interval,enabled]);return {data,error};
}
function Breakdown({title,rows}:{title:string;rows:Row[]}){return <section style={{minWidth:0}}><h3>{title}</h3><div style={{overflowX:"auto"}}><table><thead><tr><th>Kaynak</th><th>Aktif kullanıcı</th><th>Oturum</th><th>Görüntüleme</th></tr></thead><tbody>{rows.map(r=><tr key={r.label}><td style={{overflowWrap:"anywhere"}}>{r.label}</td><td>{fmt(r.activeUsers)}</td><td>{fmt(r.sessions)}</td><td>{fmt(r.pageViews)}</td></tr>)}</tbody></table></div>{!rows.length&&<p>Veri yok.</p>}</section>}
export function AdminGoogleAnalytics({compact=false}:{compact?:boolean}){
 const [days,setDays]=useState(7);
 const live=useReport<Live>("/api/admin/google-analytics?mode=live",30000);
 const history=useReport<History>("/api/admin/google-analytics?mode=history&days="+days,300000,!compact&&!live.error&&!!live.data);
 const h=history.data;
 return <section className="card admin-wide-card" style={{marginBlock:16}}><h2>Google Analytics 4 · Doğrudan rapor</h2><p>Google mülkünün kendi ölçümü. Crelavo iç sayacıyla toplanmaz; yönetici filtresi, kimlik ve izin kuralları farklı olabilir.</p>
 {live.error?<p role="status">{messages[live.error]??messages.report_unavailable} Sayılar sıfır olarak gösterilmez.</p>:!live.data?<p>Google bağlantısı kontrol ediliyor…</p>:<><div className="admin-info-grid"><div><span>Google · Son 5 dakika</span><strong>{fmt(live.data.active5Minutes)}</strong></div><div><span>Google · Son 30 dakika</span><strong>{fmt(live.data.active30Minutes)}</strong></div></div><small>Google verisi · {time(live.data.updatedAt)} · 30 saniyede bir yenilenir.</small></>}
 {compact?<p><a href="/admin/analytics">Google ve Crelavo detaylı raporları</a></p>:live.data&&<>
 <div className="button-nav" style={{marginBlock:16}}>{[[1,"Bugün"],[7,"7 gün"],[30,"30 gün"]].map(([n,label])=><button type="button" key={n} className={days===n?"btn":"btn secondary"} aria-pressed={days===n} onClick={()=>setDays(Number(n))}>{label}</button>)}</div>
 {history.error?<p role="status">{messages[history.error]??messages.report_unavailable}</p>:!h?<p>Google dönem raporu yükleniyor…</p>:<>
 <p style={{color:"var(--muted)"}}>Google mülkünün saat dilimi: {h.timeZone??"Google ayarı"} · Son güncelleme {time(h.updatedAt)}. Bugünün raporu işleme gecikmesi içerebilir.</p>
 <div className="admin-info-grid">{[["Tekil kullanıcı",fmt(h.totals.totalUsers)],["Aktif kullanıcı",fmt(h.totals.activeUsers)],["Oturum",fmt(h.totals.sessions)],["Sayfa görüntüleme",fmt(h.totals.pageViews)],["Ortalama oturum süresi",duration(h.totals.averageSessionDuration)]].map(([l,v])=><div key={l}><span>{l}</span><strong>{v}</strong></div>)}</div>
 <h3>Günlük ziyaretler</h3><div style={{overflowX:"auto"}}><table><thead><tr><th>Tarih</th><th>Aktif kullanıcı</th><th>Oturum</th><th>Görüntüleme</th></tr></thead><tbody>{h.daily.map(r=><tr key={r.date}><td>{r.date.slice(6,8)}.{r.date.slice(4,6)}.{r.date.slice(0,4)}</td><td>{fmt(r.activeUsers)}</td><td>{fmt(r.sessions)}</td><td>{fmt(r.pageViews)}</td></tr>)}</tbody></table></div>
 <h3>En çok görüntülenen sayfalar</h3><div style={{overflowX:"auto"}}><table><thead><tr><th>Sayfa</th><th>Görüntüleme</th><th>Aktif kullanıcı</th></tr></thead><tbody>{h.pages.map(r=><tr key={r.label}><td style={{overflowWrap:"anywhere"}}>{r.label}</td><td>{fmt(r.pageViews)}</td><td>{fmt(r.activeUsers)}</td></tr>)}</tbody></table></div>
 <Breakdown title="Ülkeler" rows={h.countries}/><Breakdown title="Reklam ve trafik kaynakları" rows={h.sources}/><Breakdown title="Cihazlar" rows={h.devices}/>
 {h.thresholded&&<p>Google gizlilik eşiklerini uygulamış olabilir. Alt satırlar toplamla birebir eşleşmeyebilir.</p>}
 </>}</>}
 </section>
}
