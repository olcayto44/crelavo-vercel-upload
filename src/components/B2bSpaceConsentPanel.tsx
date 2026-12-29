"use client";
import {useEffect,useState,type FormEvent} from "react";
import styles from "./B2bResearchPanel.module.css";
type Row={email:string;evidence_ref:string;confirmed_at:string;revoked_at:string|null;status:"recorded"|"blocked"|"revoked"};
type Result={rows:Row[];total:number;writable:boolean};
export function B2bSpaceConsentPanel({company,name,onClose}:{company:string;name:string;onClose:()=>void}){
 const [data,setData]=useState<Result|null>(null),[page,setPage]=useState(1),[revision,refresh]=useState(0),[message,setMessage]=useState("Yükleniyor…"),[result,setResult]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{const c=new AbortController();setData(null);setMessage("Yükleniyor…");
 fetch("/api/admin/b2b-space-consent?"+new URLSearchParams({company,page:String(page)}),{cache:"no-store",signal:c.signal}).then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error);return j}).then(j=>{if(!c.signal.aborted){setData(j);setMessage("")}}).catch(()=>{if(!c.signal.aborted)setMessage("İzin tablosu hazır değil veya okunamadı.")});
 return()=>c.abort()},[company,page,revision]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget,f=new FormData(form),time=new Date(String(f.get("confirmedAt")));
  if(!Number.isFinite(time.getTime())){setResult("Onay zamanı geçersiz.");return;}
  await mutate({action:"record",email:f.get("email"),evidence:f.get("evidence"),confirmedAt:time.toISOString(),doubleOptInAttested:f.get("attested")==="on"},()=>form.reset());
 }
 async function mutate(body:Record<string,unknown>,done?:()=>void){
  if(!data?.writable||busy)return;setBusy(true);setResult("");
  try{const r=await fetch("/api/admin/b2b-space-consent",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,confirmed:true,company})});const j=await r.json();setResult(j.message??j.error??"İşlem tamamlanamadı.");if(r.ok){done?.();refresh(v=>v+1)}}catch{setResult("İstek sonucu doğrulanamadı. Tekrar işlem yapmadan listeyi yenileyin.");refresh(v=>v+1)}finally{setBusy(false)}
 }
 return <section className={styles.messageCard} aria-label="Mekân Tasarımı izin yönetimi">
  <div className={styles.header}><div><h2>{name} · Belgeli izinler</h2><p>Yalnızca daha önce açıkça Mekân Tasarımı pazarlamasını kabul etmiş ve e-posta adresini doğrulamış alıcıların kanıt referansını kaydedin. Araştırma verisi veya Business izni yeterli değildir.</p></div><button type="button" className="btn secondary" onClick={onClose}>Kapat</button></div>
  <p role="status">{message||result}</p>
  {data&&<><p>Toplam izin kaydı: {data.total}. Gönderim hattı kapalı; sağlayıcı engelleri henüz kontrol edilmiyor.</p>
  <div className={styles.tableWrap}><table><thead><tr><th>E-posta</th><th>Onay zamanı</th><th>Kanıt referansı</th><th>Durum / işlem</th></tr></thead><tbody>{data.rows.map(r=><tr key={r.email}><td>{r.email}</td><td>{new Date(r.confirmed_at).toLocaleString("tr-TR")}</td><td>{r.evidence_ref}</td><td>{r.status==="recorded"?"Belgeli":r.status==="blocked"?"Business engeli":"İptal edildi"}{r.status!=="revoked"&&<button type="button" className="btn secondary" disabled={!data.writable||busy} onClick={()=>{if(window.confirm("Bu adresin Mekân Tasarımı izni iptal edilsin mi?"))void mutate({action:"revoke",email:r.email})}}>İptal et</button>}</td></tr>)}</tbody></table></div>
  {!data.rows.length&&<p>Kayıt yok.</p>}
  <div className={styles.actions}><button type="button" className="btn secondary" disabled={page<=1||busy} onClick={()=>setPage(p=>p-1)}>Önceki</button><span>{page} / {Math.max(1,Math.ceil(data.total/25))}</span><button type="button" className="btn secondary" disabled={page*25>=data.total||busy} onClick={()=>setPage(p=>p+1)}>Sonraki</button></div>
  <form onSubmit={submit} className={styles.panel}>
   <div className={styles.controls}><label>E-posta<input name="email" type="email" required maxLength={254}/></label><label>Çift onay zamanı (yerel saat)<input name="confirmedAt" type="datetime-local" required/></label><label>Kanıt referansı (yalnız kayıt kimliği)<input name="evidence" required maxLength={500}/></label></div>
   <label className={styles.confirm}><input name="attested" type="checkbox" required/>Bu alıcının Mekân Tasarımı pazarlamasını ayrı olarak kabul ettiğini ve adresini doğruladığını gösteren kanıtı kontrol ettim.</label>
   <button className="btn" disabled={!data.writable||busy} type="submit">Belgeli izni kaydet</button>
   {!data.writable&&<p>Yazma işlemleri yalnız canlı yönetici oturumunda yapılabilir.</p>}
  </form></>}
 </section>;
}
