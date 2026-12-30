"use client";
import {B2bSpaceCampaignPanel} from "./B2bSpaceCampaignPanel";
import {B2bMailPerformancePanel} from "./B2bMailPerformancePanel";
import {B2bCapacityPanel} from "./B2bCapacityPanel";
import {CampaignDesk} from "./CampaignDesk";
import {B2bGrowthPlanPanel} from "./B2bGrowthPlanPanel";
import {B2bSpaceResearchPanel} from "./B2bSpaceResearchPanel";
import {B2bMailPanel} from "./B2bMailPanel";
import {useEffect,useState} from "react";
import {B2bInboxPanel} from "./B2bInboxPanel";
import {B2bSalesPanel} from "./B2bSalesPanel";
import {B2bAutomationPanel} from "./B2bAutomationPanel";
import {B2bResearchPanel} from "./B2bResearchPanel";
import {qualifyBusinessResearch} from "@/lib/b2b-research";
import styles from "./B2bResearchPanel.module.css";
const tabs=[["overview","Genel Bakış"],["growth","İki kategori planı"],["desk","Kampanya planı"],["inbox","E-postalar"],["companies","Firmalar"],["offers","Teklifler"],["settings","Ayarlar"]] as const;
type Tab=typeof tabs[number][0];
type Summary={companies:number|null;unread:number|null;research:number|null;received:number|null;unique:number|null;drafts:number|null;sales:number|null;enabled:boolean|null};
export function B2bWorkspace(){
 const [revision,refresh]=useState(0),[loading,setLoading]=useState(true);
 const [activity,setActivity]=useState<{day?:string;limit?:number;cron?:boolean;done?:number;failed?:number;accepted?:number;pending?:number;blocked?:number;errors?:number}>({});
 const [conversion,setConversion]=useState<{contacted:number;converted:number;receipts:number;gross_cents:number}|null>(null);
 const [tab,setTab]=useState<Tab>("overview"),[summary,setSummary]=useState<Summary>({companies:null,unread:null,research:null,received:null,unique:null,drafts:null,sales:null,enabled:null});
 useEffect(()=>{if(tab!=="overview")return;
 let active=true;setLoading(true);setConversion(null);async function read(path:string){try{const r=await fetch(path,{cache:"no-store",signal:AbortSignal.timeout(15000)});return r.ok?await r.json():null;}catch{return null;}}

 if(tab==="overview")void Promise.all([read("/api/admin/b2b-sales?view=summary"),read("/api/admin/b2b-inbox?folder=inbox"),read("/api/admin/b2b-research"),read("/api/admin/b2b-automation"),read("/api/admin/b2b-sales?view=analysis-day"),read("/api/admin/b2b-mail"),read("/api/admin/b2b-sales?view=conversion")]).then(([s,i,r,a,ai,mail,conversion])=>{if(!active)return;setConversion(conversion);setActivity({day:r?.runs?.[0]?.research_day,limit:a?.dailyLimit??r?.dailyLimit,cron:a?.cronConfigured,done:ai?.completed,failed:ai?.failed,accepted:mail?.accepted,pending:mail?.pending,blocked:mail?.blocked,errors:mail?.failed});setLoading(false);const last=r?.runs?.[0];const completed=last?.status==="completed"&&Array.isArray(last?.result?.rows);if(active)setSummary({companies:s?.total??null,unread:Array.isArray(i?.rows)?i.rows.filter((x:{read:boolean})=>!x.read).length:null,research:last?.requested??null,received:completed?last.result.received??null:null,unique:completed?qualifyBusinessResearch(last.result.rows,last.sector).companies.length:null,drafts:s?.drafts??null,sales:s?.won??null,enabled:typeof a?.enabled==="boolean"?a.enabled:null});});return()=>{active=false;};},[tab,revision]);
 return <div className={styles.workspace}><nav aria-label="B2B çalışma alanları" className={styles.workspaceNav}>{tabs.map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} className={styles.workspaceTab+" "+(tab===id?styles.activeTab:"")} onClick={()=>setTab(id)}>{label}</button>)}</nav>
 {tab==="overview"&&<B2bCapacityPanel onSettings={()=>setTab("settings")}/>}
 {tab==="overview"&&<B2bMailPerformancePanel/>}
 {tab==="overview"&&<section className={"card "+styles.panel}><div className={styles.header}><div><h2>İşletme özeti</h2><p>Günlük araştırma, müşteri görüşmeleri ve satış takibi. Eksik veriler — ile gösterilir.</p></div><button className="btn secondary" disabled={loading} onClick={()=>refresh(v=>v+1)}>{loading?"Yükleniyor…":"Özeti yenile"}</button></div>{!loading&&<><div className={styles.overviewMetrics}>{[["Bugün tamamlanan AI analizleri",activity.done,"companies"],["Bugün başarısız AI analizleri",activity.failed,"companies"],["CRM firmaları",summary.companies,"companies"],["Okunmamış (ilk sayfa)",summary.unread,"inbox"],["Son araştırma hedefi",summary.research,"companies"],["Son araştırma ham sonuçları",summary.received,"companies"],["Son araştırma benzersiz firma adayları",summary.unique,"companies"],["İç teklif taslakları",summary.drafts,"offers"],["Bildirilen satış",summary.sales,"offers"]].map(([label,value,target])=><button key={String(label)} className={styles.overviewMetric} onClick={()=>setTab(target as Tab)}><small>{label}</small><strong>{value??"—"}</strong></button>)}</div><div className={styles.messageCard}><strong>Günlük araştırma · 09.00 TSİ</strong><p>Son kayıt {activity.day??"—"} · Günlük sınır {activity.limit?.toLocaleString("tr-TR")??"—"} ham kayıt. Benzersiz firma sayısı daha düşük olabilir.</p><p>{summary.enabled===null?"Durum okunamadı":summary.enabled?activity.cron===true?"Otomasyon açık · zamanlayıcı anahtarı tanımlı":"Otomasyon açık · zamanlayıcı doğrulanamadı":"Kapalı"}</p></div><div className={styles.actions}><button className="btn" onClick={()=>setTab("inbox")}>E-postaları aç</button><button className="btn secondary" onClick={()=>setTab("companies")}>Firmaları incele</button></div>
 <h3>İzinli e-posta</h3><p>Bugün kabul edilen {activity.accepted??"—"} · Engellenen {activity.blocked??"—"} · Hata {activity.errors??"—"} · Tüm günlerde bekleyen {activity.pending??"—"}</p>
 <button className="btn secondary" onClick={()=>setTab("settings")}>Kampanya ve takip raporunu aç</button></>}</section>}
 {tab==="overview"&&<section className={"card "+styles.panel}><h2>Business · 30 günlük satış dönüşümü</h2>
 {conversion?<><p>Gönderimi kabul edilen firma {conversion.contacted} · Ödeme yapan firma {conversion.converted} · Dönüşüm {conversion.contacted?(conversion.converted*100/conversion.contacted).toFixed(1)+"%":"—"}</p>
 <p>{conversion.receipts} ödeme · Ara toplam {(Number(conversion.gross_cents)/100).toLocaleString("tr-TR",{style:"currency",currency:"USD"})}</p>
 <small>Geçerli izinli adreslerde ilk Resend kabulünden sonraki 1–30. günlerin Business makbuzları. Aynı gün ve iadeler hesaba katılmaz. Eşleşme, satışın kampanya kaynaklı olduğunu kanıtlamaz.</small></>:<p>{loading?"Yükleniyor…":"Satış verisi alınamadı. Özeti yenileyin."}</p>}</section>}
 {tab==="inbox"&&<B2bInboxPanel/>}
 {tab==="companies"&&<><B2bSalesPanel mode="companies"/><details className={"card "+styles.panel}><summary>Araştırma geçmişi ve inceleme gereken kayıtlar</summary><B2bResearchPanel exceptionsOnly/></details></>}
 {tab==="offers"&&<B2bSalesPanel mode="offers"/>}
 {tab==="growth"&&<B2bGrowthPlanPanel/>}{tab==="growth"&&<B2bSpaceResearchPanel/>}{tab==="desk"&&<><CampaignDesk/><B2bSpaceCampaignPanel/></>}{tab==="settings"&&<><B2bAutomationPanel/><B2bMailPanel/><section className={"card "+styles.panel}><h2>Bağlantılar ve izinli pazarlama</h2><p>Mevcut e-posta bağlantısı ve doğrulanmış talep otomasyonu. Pazarlama yalnızca izinli alıcılara yapılır.</p><div className={styles.actions}><a className="btn secondary" href="https://resend.com/inboxes/59b9a205-6a62-4201-9d91-544e12876240" target="_blank" rel="noopener noreferrer">Resend gelen kutusu</a><a className="btn secondary" href="https://resend.com/automations/01a27206-2e53-7569-988d-ab082eb97052/editor" target="_blank" rel="noopener noreferrer">Talep otomasyonu</a></div></section></>}
 </div>;
}
