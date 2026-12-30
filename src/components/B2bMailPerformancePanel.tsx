"use client";
import {useEffect,useState} from "react";
import {mailMetrics,sumCounts,type MailReport,type MailPeriod} from "@/lib/b2b-mail-performance";
import styles from "./B2bResearchPanel.module.css";
const ranges=[["today","Bugün"],["7d","Son 7 gün"],["30d","Son 30 gün"]] as const;
const fmt=(n:number|null)=>n===null?"—":n.toLocaleString("tr-TR");
export function B2bMailPerformancePanel(){
 const [period,setPeriod]=useState<MailPeriod>("today"),[report,setReport]=useState<MailReport|null>(null),[version,refresh]=useState(0),[message,setMessage]=useState("Yükleniyor…");
 useEffect(()=>{const c=new AbortController();setReport(null);setMessage("Yükleniyor…");
  fetch("/api/admin/b2b-mail-performance?period="+period,{cache:"no-store",signal:c.signal}).then(async r=>{if(!r.ok)throw Error("Unavailable");return r.json() as Promise<MailReport>}).then(r=>{if(!c.signal.aborted&&r.period===period){setReport(r);setMessage("")}}).catch(()=>{if(!c.signal.aborted)setMessage("Rapor alınamadı. Tekrar deneyin.");});return()=>c.abort();
 },[period,version]);
 const current=report?.period===period?report:null;
 function exportCsv(){
  if(!current)return;
  const rows=[["Başlangıç","Bitiş","Ölçüt","Business","AI Mekân Tasarımı","Toplam"],...mailMetrics.map(([key,label])=>[current.start,current.end,label,current.business[key]??"",current.space[key]??"",sumCounts(current.business[key],current.space[key])??""])];
  const blob=new Blob(["\ufeff"+rows.map(r=>r.join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="crelavo-eposta-"+current.start+"-"+current.end+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className={"card "+styles.panel}>
  <div className={styles.header}><div><h2>E-posta performansı</h2><p>Business ve AI Mekân Tasarımı · İstanbul rezervasyon takvimi</p></div><div className={styles.actions}><button type="button" className="btn secondary" onClick={()=>refresh(v=>v+1)}>Yenile</button><button type="button" className="btn secondary" disabled={!current} onClick={exportCsv}>CSV indir</button></div></div>
  <div className={styles.tabs} aria-label="Rapor dönemi">{ranges.map(([id,label])=><button type="button" key={id} aria-pressed={period===id} className={styles.tabButton+" "+(period===id?styles.activeTab:"")} onClick={()=>setPeriod(id)}>{label}</button>)}</div>
  {!current?<p role="status">{message}</p>:<>
  <p>{current.start} – {current.end} (bugün dahil, {current.days} gün)</p>
  <div className={styles.tableWrap}><table><thead><tr><th scope="col">Ölçüt</th><th scope="col">Business</th><th scope="col">AI Mekân Tasarımı</th><th scope="col">Toplam</th></tr></thead><tbody>
  {mailMetrics.map(([key,label])=><tr key={key}><th scope="row">{label}</th><td>{fmt(current.business[key])}</td><td>{fmt(current.space[key])}</td><td>{fmt(sumCounts(current.business[key],current.space[key]))}</td></tr>)}
  </tbody></table></div>
  </>}
  <p className={styles.note}>Rapor, seçili tarihlerde ayrılmış kuyruk kayıtlarının güncel durumudur. Sağlayıcı kabulü teslimat değildir; teslimat durumları kabulün alt kümesidir. Teslimat olayları yalnızca imzalı olay kaydı bulunan kabul edilmiş e-postaları kapsar; geçmiş veya henüz bildirilmeyen teslimatlar bilinmeyen olarak kalır. — bilinmeyen veya okunamayan veridir, sıfır değildir. Toplam yalnızca iki kategori de biliniyorsa hesaplanır.</p>
 </section>;
}
