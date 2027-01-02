"use client";
import {useEffect,useState} from "react";
import {growthCapacity,totalEmailTarget} from "@/lib/b2b-growth-plan";
import styles from "./B2bResearchPanel.module.css";

type Research={verified:boolean;data:{status:string;requested:number;received?:number|null;qualified?:number|null;added?:number|null}|null};
type Category={research:Research;crm:number|null;automation:boolean|null};
type Usage={daily:{used:number;limit:number|null};monthly:{used:number;limit:number|null};contacts:{used:number;limit:number|null}};
type Result={day:string;target:number;monthDays:number;monthTarget:number;provider:{liveUsage:Usage|null;keyConfigured:boolean;quotaVerified:boolean;recordedDailyQuota:number|null;transactionalReserve:number|null;cronConfigured:boolean};
 business:Category&{consented:number|null;mail:{enabled:boolean;codeLimit:number;used:number|null;accepted:number|null;failed:number|null;blocked:number|null;reserved:number|null;pending:number|null;remainingCodeSlots:number|null}};
 space:Category&{mail:{implemented:boolean;enabled:boolean;codeLimit:number;consented:number|null}};sharedDispatchImplemented:boolean;sharedReady:boolean;centralConfigured:boolean;centralReady:boolean};
const fmt=(n:number|null|undefined)=>typeof n==="number"?n.toLocaleString("tr-TR"):"—";
const toggle=(b:boolean|null)=>b===null?"Doğrulanamadı":b?"Açık":"Kapalı";
const status=(r:Research)=>!r.verified?"Veri okunamadı":!r.data?"Bugün kayıt yok":(({completed:"Tamamlandı",reserved:"Ayrıldı",failed:"Başarısız"} as Record<string,string>)[r.data.status]??"Bilinmeyen durum");
export function B2bCapacityPanel({onSettings}:{onSettings:()=>void}){
 const [data,setData]=useState<Result|null>(null),[message,setMessage]=useState("Yükleniyor…"),[version,refresh]=useState(0);
 useEffect(()=>{const c=new AbortController();setData(null);setMessage("Yükleniyor…");
  fetch("/api/admin/b2b-capacity",{cache:"no-store",signal:c.signal}).then(async r=>{if(!r.ok)throw Error("Kapasite verisi alınamadı.");return r.json()}).then(j=>{if(!c.signal.aborted){setData(j);setMessage("")}}).catch(()=>{if(!c.signal.aborted)setMessage("Kapasite verisi alınamadı. Tekrar deneyin.")});
  return()=>c.abort();
 },[version]);
 return <section className={"card "+styles.panel}>
  <div className={styles.header}><div><h2>Günlük araştırma ve e-posta kapasitesi</h2><p>Business ve AI Mekân Tasarımı · {data?.day??"İstanbul takvimi"}</p></div><button type="button" className="btn secondary" onClick={()=>refresh(v=>v+1)}>Yenile</button></div>
  <div className={styles.metrics}><div><small>Toplam günlük gönderim hedefi</small><strong>{fmt(totalEmailTarget)}</strong></div><div><small>Ayın hedefi {data?"("+data.monthDays+" gün)":""}</small><strong>{fmt(data?.monthTarget)}</strong></div><div><small>Business · kod rezervasyon sınırı</small><strong>{fmt(data?.business.mail.codeLimit)}</strong></div><div><small>Bugün Resend kabulü (Business)</small><strong>{fmt(data?.business.mail.accepted)}</strong></div><div><small>Business · kodda kalan rezervasyon</small><strong>{fmt(data?.business.mail.remainingCodeSlots)}</strong></div><div><small>Son doğrulanmış kota kaydı</small><strong>{fmt(data?.provider.recordedDailyQuota)}</strong></div></div>
  {!data?<p role="status">{message}</p>:<>
   <div className={styles.tableWrap}><table><thead><tr><th>Kategori</th><th>Araştırma hedefi / bugün ayrılan</th><th>Bugünkü araştırma / ayar</th><th>CRM firma adayı</th><th>İzinli e-posta / hedef</th><th>Gönderim ayarı</th></tr></thead><tbody>
    <tr><td>Business</td><td>{fmt(growthCapacity.business.research)} / {fmt(data.business.research.data?.requested)}</td><td>{status(data.business.research)}<small className={styles.note}>{toggle(data.business.automation)}</small></td><td>{fmt(data.business.crm)}</td><td>{fmt(data.business.consented)} / {fmt(growthCapacity.business.email)}</td><td>{toggle(data.business.mail.enabled)}<small className={styles.note}>Kod sınırı: {fmt(data.business.mail.codeLimit)} / gün</small></td></tr>
    <tr><td>AI Mekân Tasarımı</td><td>{fmt(growthCapacity.space.research)} / {fmt(data.space.research.data?.requested)}</td><td>{status(data.space.research)}<small className={styles.note}>{toggle(data.space.automation)}</small></td><td>{fmt(data.space.crm)}</td><td>{fmt(data.space.mail.consented)} / {fmt(growthCapacity.space.email)}</td><td>{toggle(data.space.mail.enabled)}<small className={styles.note}>{data.space.mail.implemented?"Altyapı doğrulandı":"Altyapı doğrulanamadı"} · sınır: {fmt(data.space.mail.codeLimit)} / gün</small></td></tr>
   </tbody></table></div>
   <p>Business · bugün ayrılan {fmt(data.business.mail.used)} · sonucu bekleyen {fmt(data.business.mail.reserved)} · engellenen {fmt(data.business.mail.blocked)} · başarısız {fmt(data.business.mail.failed)} · tüm tarihlerde kuyruk {fmt(data.business.mail.pending)}</p>
   <p>Resend canlı kullanım: {data.provider.liveUsage?"Günlük "+fmt(data.provider.liveUsage.daily.used)+" / "+(data.provider.liveUsage.daily.limit===null?"Sınırsız":fmt(data.provider.liveUsage.daily.limit))+" · Aylık "+fmt(data.provider.liveUsage.monthly.used)+" / "+(data.provider.liveUsage.monthly.limit===null?"Sınırsız":fmt(data.provider.liveUsage.monthly.limit))+" · Kişiler "+fmt(data.provider.liveUsage.contacts.used)+" / "+(data.provider.liveUsage.contacts.limit===null?"Sınırsız":fmt(data.provider.liveUsage.contacts.limit)):"Doğrulanamadı"}</p>
   <p>Resend anahtarı: {data.provider.keyConfigured?"Tanımlı":"Eksik"} · Cron anahtarı: {data.provider.cronConfigured?"Tanımlı":"Eksik"}. Anahtarın tanımlı olması sağlayıcı erişimini veya kotayı doğrulamaz.</p>
  </>}
  <div className={styles.messageCard}><strong>{data?.sharedReady?"Ortak kota ayarı doğrulandı":"2.000/gün henüz doğrulanmadı"}</strong><p>İki kategori için ayrı belgeli pazarlama izni, ortak günlük rezervasyon ve tekrar engeli, doğrulanmış sağlayıcı kapasitesi ve işlem e-postaları için ayrılmış kota gerekiyor. Firma araştırması izin oluşturmaz. Belgeli izin sayısı sağlayıcı teslimat uygunluğu değildir. Ortak rezervasyon: {data?.sharedDispatchImplemented?"veritabanında doğrulandı":"doğrulanamadı"}. Merkezi zamanlayıcı: {data?.centralReady?"ayarları açık":"kapalı veya doğrulanamadı"}. Kota kaydı canlı sağlayıcı sorgusu değildir. — işareti bilinmeyen veridir, sıfır değildir.</p></div>
  <p className={styles.note}>Resend kabulü teslimat değildir. Hedefler ilk ve takip e-postalarının toplamıdır; gerçek gönderim planı veya sağlayıcı faturası değildir.</p>
  <div className={styles.actions}><button type="button" className="btn secondary" onClick={onSettings}>Gönderim ayarları</button></div>
 </section>;
}


