"use client";
import {useEffect,useState,type FormEvent} from "react";
import {b2bMarkets} from "@/lib/b2b-research";
import {growthCapacity,totalEmailTarget} from "@/lib/b2b-growth-plan";
import {draft as makeDraft} from "@/lib/b2b-desk";
import styles from "./B2bResearchPanel.module.css";

type Stats={campaigns?:{campaign_name:string;approved:number;accepted:number;followed:number;blocked:number;failed:number}[]|null;enabled:boolean;cron:boolean;resend:boolean;used:number;accepted:number;failed:number;reserved:number;blocked:number;pending:number;consented:number;dailyLimit:number};
const endpoint="/api/admin/b2b-mail";

export function B2bMailPanel({company,blocked}:{company?:string;blocked?:boolean}){
  const [stats,setStats]=useState<Stats>(),[error,setError]=useState(""),[message,setMessage]=useState("");
  const [busy,setBusy]=useState(false),[revoke,setRevoke]=useState(false);
  async function refresh(){
    try{
      const response=await fetch(endpoint,{cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      setStats(data);setError("");
    }catch(e){setStats(undefined);setError(e instanceof Error?e.message:"Durum alınamadı.")}
  }
  useEffect(()=>{if(!company)void refresh()},[company]);
  async function loadRecipients(form:HTMLFormElement){
    const fields=new FormData(form);
    const params=new URLSearchParams({recipients:"1",market:String(fields.get("country")),day:String(fields.get("day"))});
    const list=form.elements.namedItem("emails") as HTMLTextAreaElement;
    if(list.value.trim()&&!window.confirm("Mevcut alıcı listesini değiştirmek istiyor musunuz?"))return;
    (form.elements.namedItem("confirm") as HTMLInputElement).checked=false;
    (form.elements.namedItem("reminder") as HTMLInputElement).checked=false;
    list.value="";
    setBusy(true);setMessage("");
    try{
      const response=await fetch(endpoint+"?"+params,{cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      list.value=data.emails.join("\n");
      setMessage(data.more?"İlk 500 adres listelendi. Araştırma günü seçerek daraltabilirsiniz.":data.emails.length+" izinli adres bulundu. Henüz sıraya alınmadı.");
    }catch(e){setMessage(e instanceof Error?e.message:"Liste alınamadı.")}
    finally{setBusy(false)}
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    const form=event.currentTarget;
    const fields=Object.fromEntries(new FormData(form));
    if(fields.confirm!=="on")return;
    const time=fields.time?new Date(String(fields.time)).toISOString():undefined;
    setBusy(true);setMessage("");
    try{
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...fields,time,company,confirmed:true,action:company?(revoke?"revoke":"consent"):"queue"})});
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      setMessage(data.message);form.reset();
      if(!company)await refresh();
    }catch(e){setMessage(e instanceof Error?e.message:"İşlem tamamlanamadı.")}
    finally{setBusy(false)}
  }
  const action=company?(revoke?"İzni iptal et":"İzni kaydet"):"Kampanyayı sıraya al";
  return <section className={styles.panel}>
    {!company&&<>
      <h2>İzinli e-posta gönderimi</h2>
      <p>Seçilen şehrin saatiyle 09.00’da başlar.  Gruplar 17.00’ye kadar işlenir. · İstanbul takvim gününde tüm ülkeler için toplam 500 hak</p>
      {stats&&<>
        <p>Gönderim ayarı {stats.enabled?"açık":"kapalı"} · Resend anahtarı {stats.resend?"tanımlı":"eksik"} · Cron anahtarı {stats.cron?"tanımlı":"eksik"}</p>
        <p>Kalan günlük kapasite {Math.max(0,stats.dailyLimit-stats.used)} · Sonuçlanan işlemlerde Resend kabul oranı {stats.accepted+stats.failed?Math.round(100*stats.accepted/(stats.accepted+stats.failed))+"%":"—"} (teslimat ölçümü değildir)</p><p>Bugün {stats.used}/{stats.dailyLimit} hak ayrıldı. Resend kabulü {stats.accepted} · Hata {stats.failed} · Sonuç bekleniyor {stats.reserved} · Engellendi {stats.blocked}</p>
        <p>Geçerli ve iptal edilmemiş belgeli izin sayısı: {stats.consented} · Tüm günlerde bekleyen kayıt: {stats.pending}</p>
        <details><summary>Son 30 kampanyanın sonuçları</summary>
        {!stats.campaigns?<p>Rapor alınamadı.</p>:!stats.campaigns.length?<p>Henüz kampanya yok.</p>:<div style={{overflowX:"auto"}}><table><thead><tr><th>Kampanya</th><th>Kuyruğa alınan</th><th>İlk kabul</th><th>Takip kabulü</th><th>Engellenen</th><th>Hata</th></tr></thead><tbody>{stats.campaigns.map(c=><tr key={c.campaign_name}><td>{c.campaign_name}</td><td>{c.approved}</td><td>{c.accepted}</td><td>{c.followed}</td><td>{c.blocked}</td><td>{c.failed}</td></tr>)}</tbody></table></div>}</details>
        {stats.consented===0&&<p role="status">Henüz belgeli pazarlama izni yok. Firma araştırma kayıtları pazarlama izni değildir.</p>}
        {!stats.enabled&&<p role="status">Otomatik gönderim devre dışı. Onaylı kayıtlar gönderilmez.</p>}
        <p>Planlanan hedef: Business {growthCapacity.business.email.toLocaleString("tr-TR")} + Mekân Tasarımı {growthCapacity.space.email.toLocaleString("tr-TR")} = {totalEmailTarget.toLocaleString("tr-TR")}/gün. Bu hedef etkin değildir. Mevcut uygulama sınırı {stats.dailyLimit.toLocaleString("tr-TR")}/gün; sağlayıcı sınırı daha düşük olabilir.</p>
      </>}
      {error&&<p role="alert">{error}</p>}
      <button className="btn secondary" type="button" onClick={refresh}>Durumu yenile</button>
    </>}
    {(company||stats)&&<details>
      <summary>{company?"E-posta pazarlama izni":"Kampanya oluştur"}</summary>
      {company&&<label>İşlem<select value={revoke?"revoke":"consent"} onChange={e=>{setRevoke(e.target.value==="revoke");setMessage("")}}>
        <option value="consent">Belgeli izin kaydı</option><option value="revoke">İzin iptali</option>
      </select></label>}
      <form key={action} className={styles.panel} onSubmit={submit} onChange={e=>{
        const form=e.currentTarget;
        const confirm=form.elements.namedItem("confirm") as HTMLInputElement;
        if(e.nativeEvent.target!==confirm){
          confirm.checked=false;
          const follow=form.elements.namedItem("reminder") as HTMLInputElement|null;
          if(follow&&e.nativeEvent.target!==follow)follow.checked=false;
        }
        if(e.nativeEvent.target===form.elements.namedItem("country")||e.nativeEvent.target===form.elements.namedItem("day")){
          (form.elements.namedItem("emails") as HTMLTextAreaElement).value="";
          setMessage(e.nativeEvent.target===form.elements.namedItem("country")?"Pazar değişti. Mesajların dilini ve alıcı listesini tekrar kontrol edin.":"");
        }
      }}>
        {company?<><label>E-posta<input required type="email" name="email" maxLength={254}/></label>
          {!revoke&&<>
            <label>İzin zamanı (cihaz saati)<input type="datetime-local" name="time" required/></label>
            <label>İzin kanıtı referansı<input name="evidence" required maxLength={500}/></label>
            {blocked&&<p>Firma iletişime kapalı.</p>}
          </>}
        </>:<>
          <label>Kampanya kimliği<input name="campaign" required maxLength={100}/></label>
          <label>Pazar<select name="country" disabled={busy}>{b2bMarkets.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
          <label>Araştırma günü (boşsa tüm günler)<input type="date" name="day" disabled={busy}/></label>
          <button type="button" className="btn secondary" disabled={busy} onClick={e=>void loadRecipients(e.currentTarget.form!)}>CRM’den izinli alıcıları getir</button>
          <p>Yalnızca belgeli izinli adresler listelenir. Pazar veya tarih değişirse liste temizlenir.</p>
          <label>İzinli alıcılar (her satıra bir adres, en fazla 500)<textarea name="emails" readOnly={busy} rows={5} required/></label>
          <label>Şablon<select name="draftKind"><option value="offer">Paket teklifi</option><option value="follow">Takip</option></select></label>{<button className="btn secondary" type="button" disabled={busy} onClick={e=>{
            const form=e.currentTarget.form!;
            const subject=form.elements.namedItem("subject") as HTMLInputElement;
            const body=form.elements.namedItem("body") as HTMLTextAreaElement;
            if((subject.value||body.value)&&!window.confirm("Mevcut konu ve metin paket taslağıyla değiştirilsin mi?"))return;
            const draft=makeDraft(String(new FormData(form).get("country")),String(new FormData(form).get("draftKind")));
            subject.value=draft.subject;
            body.value=draft.body;
            (form.elements.namedItem("reminder") as HTMLInputElement).checked=false;
            (form.elements.namedItem("confirm") as HTMLInputElement).checked=false;
            setMessage("Paket taslağı hazır. Dili, paketleri ve alıcıları kontrol edin.");
          }}>Taslağı seçilen pazarın dilinde hazırla</button>}
          <label>Konu<input name="subject" maxLength={200} required/></label>
          <label>Düz metin mesaj<textarea name="body" rows={6} maxLength={20000} required/></label>
          <details><summary>İsteğe bağlı tek takip mesajı</summary>
          <p>İlk kabulden 72 saat sonra, en geç 7 gün içinde kontrol edilir. Takip için ayrıca izinli alıcıları seçin. Gönderimden önce teslimat, gelen kutusu, satış ve izin kontrolleri yapılır.</p>
          <button type="button" className="btn secondary" disabled={busy} onClick={e=>{
            const form=e.currentTarget.form!,d=makeDraft(String(new FormData(form).get("country")),"follow");
            const body=form.elements.namedItem("reminderBody") as HTMLTextAreaElement;
            if((body.value||(form.elements.namedItem("reminderSubject") as HTMLInputElement).value)&&!window.confirm("Takip taslağı değiştirilsin mi?"))return;
            body.value=d.body;
            (form.elements.namedItem("reminderSubject") as HTMLInputElement).value=d.subject;
            (form.elements.namedItem("reminder") as HTMLInputElement).checked=false;
            (form.elements.namedItem("confirm") as HTMLInputElement).checked=false;
          }}>Takip taslağı hazırla</button>
          <label>Takip konusu<input name="reminderSubject" maxLength={200}/></label>
          <label>Takip mesajı<textarea name="reminderBody" maxLength={3000}/></label>
          <label><input type="checkbox" name="reminder"/> Seçili alıcılara yukarıdaki tek otomatik takip mesajını da onaylıyorum.</label></details>
          <p>Abonelikten çıkış bağlantısı otomatik eklenir. Aynı kampanyada bir adrese ikinci kez gönderim yapılmaz.</p>
        </>}
        <label className={styles.confirm}><input type="checkbox" required disabled={busy} name="confirm"/>
          {company?(revoke?"Bu adresin iznini iptal ediyorum.":"Bu adres için belgeli pazarlama iznini doğruladım."):"Seçilen pazarı, alıcıları ve mesajı kontrol ettim. Gönderimi onaylıyorum."}</label>
        <button className="btn" disabled={busy||Boolean(blocked&&!revoke)}>{action}</button>
      </form>
      {message&&<p role="status">{message}</p>}
    </details>}
  </section>
}
