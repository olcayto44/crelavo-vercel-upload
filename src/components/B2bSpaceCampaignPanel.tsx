"use client";
import {useEffect,useState,type FormEvent} from "react";
import {b2bMarkets} from "@/lib/b2b-research";
import styles from "./B2bResearchPanel.module.css";
type Delivery={accepted:number;awaiting:number;delayed:number;delivered:number;failed:number;blocked:number;bounced:number;complained:number;suppressed:number;reserved:number;databaseReady:boolean;windows:{market:string;zone:string;local:string;open:boolean}[]};
type Result={delivery?:Delivery|null;staged:number;cancelled:number;capacity:{day:string;business_used:number;space_used:number;business_limit:number;space_limit:number;verified_at:string|null};writable:boolean};
export function B2bSpaceCampaignPanel(){
 const [data,setData]=useState<Result|null>(null),[message,setMessage]=useState("Yükleniyor…"),[result,setResult]=useState(""),[busy,setBusy]=useState(false),[version,refresh]=useState(0);
 useEffect(()=>{const c=new AbortController();setData(null);setMessage("Yükleniyor…");fetch("/api/admin/b2b-space-campaign",{cache:"no-store",signal:c.signal}).then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error);return j}).then(j=>{if(!c.signal.aborted){setData(j);setMessage("")}}).catch(()=>{if(!c.signal.aborted)setMessage("Kampanya ve ortak kapasite tabloları henüz doğrulanamadı.")});return()=>c.abort()},[version]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!data?.writable||busy)return;
  const form=e.currentTarget,f=new FormData(form),action=String(f.get("action"));
  setBusy(true);setResult("");
  try{const r=await fetch("/api/admin/b2b-space-campaign",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...Object.fromEntries(f),confirmed:f.get("confirmed")==="on"})});const j=await r.json();setResult(j.message??j.error??"İşlem tamamlanamadı.");if(r.ok){form.reset();refresh(v=>v+1);}}catch{setResult("İstek sonucu doğrulanamadı. Tekrar denemeden önce yenileyin.");refresh(v=>v+1)}finally{setBusy(false)}
 }
 return <section className={"card "+styles.panel}><div className={styles.header}><div><h2>Mekân Tasarımı · Kampanya hazırlığı</h2><p>Belgeli kategori izinli alıcıları ve içeriği ayrı bir hazırlık kuyruğuna kaydedin. Bu ekrandan gönderim başlatılmaz.</p></div><button type="button" className="btn secondary" onClick={()=>refresh(v=>v+1)}>Yenile</button></div>
 <p role="status">{message||result}</p>
 {data&&<><div className={styles.metrics}><div><small>Hazırlanan</small><strong>{data.staged}</strong></div><div><small>İptal edilen</small><strong>{data.cancelled}</strong></div><div><small>Bugün Business rezervasyonu</small><strong>{data.capacity.business_used}</strong></div><div><small>Bugün Mekân rezervasyonu</small><strong>{data.capacity.space_used}</strong></div></div>
 <p>{data.capacity.day} · Yapılandırılmış rezervasyon üst sınırları: Business {data.capacity.business_limit} + Mekân {data.capacity.space_limit}. Bu değerler sağlayıcı kotası veya aktif gönderim değildir.</p>
 {data.delivery?<><h3>Teslimat durumu (tüm kayıtlar)</h3><div className={styles.metrics}>
 {([["Sağlayıcı kabulü","accepted"],["Teslimat bekliyor","awaiting"],["Teslim edildi","delivered"],["Gecikme","delayed"],["Gönderim hatası","failed"],["Yerel engel","blocked"],["Geri dönen","bounced"],["Spam şikâyeti","complained"],["Sağlayıcı engeli","suppressed"],["Sonucu belirsiz rezervasyon","reserved"]] as const).map(([label,key])=><div key={key}><small>{label}</small><strong>{data.delivery![key]}</strong></div>)}
 </div><p>Sağlayıcı kabulü teslimat değildir. Veritabanı gönderim kilidi: {data.delivery.databaseReady?"hazır (tek başına gönderimi açmaz)":"kapalı"}. Zamanlama önizlemesi · 09:00–17:00 yerel saat, önceki gün onaylı kayıtlar.</p>
 <div className={styles.metrics}>{data.delivery.windows.map(w=><div key={w.market}><small>{w.market} · {w.zone}</small><strong>{w.local}</strong><small>{w.open?"Saat aralığı açık":"Saat aralığı kapalı"}</small></div>)}</div></>:<p role="status">Teslimat takibi SQL kurulumu henüz doğrulanmadı.</p>}
 <form onSubmit={submit} className={styles.panel}><input type="hidden" name="action" value="stage"/><div className={styles.controls}><label>Kampanya kimliği<input name="campaign" required maxLength={100}/></label><label>Pazar<select name="market" required>{b2bMarkets.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label><label>Konu<input name="subject" required maxLength={200}/></label></div>
 <label>Belgeli Mekân alıcıları (en fazla 100, satır başına bir adres)<textarea name="addresses" rows={5} required maxLength={25500}/></label>
 <label>Onaylanacak mesaj<textarea name="body" rows={6} required maxLength={20000}/></label>
 <label className={styles.confirm}><input type="checkbox" required name="confirmed"/>Alıcı listesini ve metni inceledim; araştırma sonuçları yerine ayrı belgeli izinleri olan adresleri seçtim.</label>
 <button type="submit" className="btn" disabled={!data.writable||busy}>Hazırlık kuyruğuna kaydet</button></form>
 <form onSubmit={submit} className={styles.messageCard}><input type="hidden" name="action" value="cancel"/><label>Kampanya kimliği<input name="campaign" required maxLength={100}/></label><label className={styles.confirm}><input type="checkbox" name="confirmed" required/>Bu kampanyanın henüz ayrılmamış kayıtlarını iptal et.</label><button type="submit" className="btn secondary" disabled={!data.writable||busy}>İptal et</button></form></>}
 <p className={styles.note}>Gönderim ve otomatik takip bu ekrandan başlatılamaz. Resend kotası, işlem e-postası rezervi, sağlayıcı engel listesi ve abonelikten çıkma altyapısı doğrulanmadan etkinleştirilmez.</p>
 </section>;
}
