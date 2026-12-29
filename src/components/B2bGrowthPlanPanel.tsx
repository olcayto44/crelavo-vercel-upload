"use client";
import {useState} from "react";
import {researchDay} from "@/lib/b2b-calendar";
import {dualGrowthPlan,spaceResearchSegments,totalEmailTarget,totalResearchTarget,capacityForDays} from "@/lib/b2b-growth-plan";
import styles from "./B2bResearchPanel.module.css";

const format=(n:number)=>n.toLocaleString("tr-TR");
export function B2bGrowthPlanPanel(){
 const [day,setDay]=useState(()=>researchDay());
 const plan=dualGrowthPlan(day);
 const monthly=capacityForDays(new Date(Number(day.slice(0,4)),Number(day.slice(5,7)),0).getDate());
 return <section className={"card "+styles.panel}>
  <div className={styles.header}><div><h2>Business ve AI Mekân Tasarımı</h2><p>İki ayrı hedef kitle, ortak CRM ve izinli pazarlama kapasite planı.</p></div><span className={styles.status}>Plan · etkin değil</span></div>
  <div className={styles.metrics}>
   <div><small>Günlük ham araştırma hedefi</small><strong>{format(totalResearchTarget)}</strong></div>
   <div><small>Günlük izinli e-posta hedefi</small><strong>{format(totalEmailTarget)}</strong></div>
   <div><small>Seçili ayın e-posta hedefi</small><strong>{format(monthly.email)}</strong></div>
  </div>
  <label>Plan tarihi (İstanbul)<input type="date" value={day} onChange={e=>{try{dualGrowthPlan(e.target.value);setDay(e.target.value)}catch{/* Keep the valid date. */}}}/></label>
  <div className={styles.tableWrap}><table><thead><tr><th>Kategori</th><th>Pazar / hedef sektör</th><th>Araştırma hedefi</th><th>İzinli gönderim hedefi</th></tr></thead><tbody>
   <tr><td>Business</td><td>{plan.business.market.label} · {plan.business.sector.label}</td><td>{format(plan.business.research)}</td><td>{format(plan.business.email)}</td></tr>
   <tr><td>AI Mekân Tasarımı</td><td>{plan.space.market.label} · {plan.space.segment.label}</td><td>{format(plan.space.research)}</td><td>{format(plan.space.email)}</td></tr>
  </tbody></table></div>
  <p className={styles.note}>Araştırma hedefi ham kayıt sayısıdır; tekil firma veya izinli alıcı garantisi değildir. Gönderim hedefi, ilk ve takip iletilerinin toplamıdır.</p>
  <details><summary>Mekân Tasarımı hedef sektörleri</summary><ul>{spaceResearchSegments.map(s=><li key={s.id}><strong>{s.label}</strong> — {s.useCase}</li>)}</ul></details>
  <div className={styles.messageCard}><strong>Etkinleştirme ön koşulları</strong><p>Yeni araştırma hattının sağlayıcı kategorileri, ayrı günlük veritabanı rezervasyonu ve CRM ilgi alanları doğrulanmalı. İzinler kategori bazında kaydedilmeli. Gönderim kapasitesi sağlayıcı planı ve güvenlik sınırı doğrulanana kadar artırılmaz. Şifre sıfırlama ve diğer işlem e-postaları için kapasite ayrılmalıdır.</p></div>
  <p>Bu ekran planlamadır; ücretli sorgu, gönderim, sağlayıcı planı değişikliği veya mevcut Business otomasyonu üzerinde işlem yapmaz. Gerçek çalışma durumu Ayarlar bölümündedir.</p>
 </section>;
}
