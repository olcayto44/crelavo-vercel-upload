"use client";
import {useEffect,useState} from "react";
import styles from "./B2bResearchPanel.module.css";
type Settings={enabled:boolean;cronConfigured:boolean;schedule:string;next:{market:string;sector:string}};
export function B2bAutomationPanel(){
 const [settings,setSettings]=useState<Settings|null>(null),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function refresh(){try{const r=await fetch("/api/admin/b2b-automation",{cache:"no-store"}),j=await r.json();if(!r.ok)throw Error(j.error);setSettings(j);setError("");}catch(e){setError(e instanceof Error?e.message:"Ayar okunamadı");setSettings(null);}}
 useEffect(()=>{void refresh()},[]);
 async function change(enabled:boolean){if(busy||!settings||enabled&&!confirm)return;setBusy(true);try{const r=await fetch("/api/admin/b2b-automation",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled,confirmDailyProviderCost:confirm})}),j=await r.json();if(!r.ok)throw Error(j.error);setConfirm(false);await refresh();}catch(e){setError(e instanceof Error?e.message:"Ayar kaydedilemedi");}finally{setBusy(false);}}
 return <section className={"card admin-wide-card "+styles.panel}><div className={styles.header}><div><h2>Günlük otomatik araştırma</h2><p>09.00 Türkiye saati · 1.000 ham kayıt sınırı · 8 pazar, 6 sektör sırayla.</p></div><span className={styles.status}>{settings?settings.enabled?"Açık":"Kapalı":"Kontrol ediliyor"}</span></div>
 {settings&&<><p>Yarın için plan: {settings.next.market} · {settings.next.sector}. Manuel araştırma aynı günlük hakkı kullanır. Bu işlem e-posta göndermez.</p>{!settings.enabled&&<label className={styles.confirm}><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> Her gün bir ücretli DataForSEO sorgusunu, en fazla 1.000 ham kayıt için onaylıyorum.</label>}<div className={styles.actions}><button className="btn" disabled={busy||(!settings.enabled&&(!confirm||!settings.cronConfigured))} onClick={()=>change(!settings.enabled)}>{settings.enabled?"Otomasyonu durdur":"Otomasyonu etkinleştir"}</button><button className="btn secondary" disabled={busy} onClick={refresh}>Yenile</button></div>{!settings.cronConfigured&&<p>Sunucu cron anahtarı doğrulanmadı.</p>}</>}{error&&<p role="alert">{error}</p>}</section>;
}
