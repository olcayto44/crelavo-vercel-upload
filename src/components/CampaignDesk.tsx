"use client";
import {useState} from "react";
import {dailySelection,researchDay} from "@/lib/b2b-calendar";
import {parseBusinessResearch,qualifyBusinessResearch} from "@/lib/b2b-research";
import {priority,draft} from "@/lib/b2b-desk";
import styles from "./B2bResearchPanel.module.css";

function analyze(raw:unknown,day:string){
 const {market,sector}=dailySelection(day);
 const report=parseBusinessResearch(raw,market.id,sector.id,1000);
 const q=qualifyBusinessResearch(report.rows,sector.id);
 return {...q,received:report.received,companies:q.companies.map(c=>({...c,score:priority("research",c.domain,c.branches)})).sort((a,b)=>b.score-a.score)};
}
export function CampaignDesk(){
 const [day,setDay]=useState(()=>researchDay()),[kind,setKind]=useState("offer");
 const [report,setReport]=useState<ReturnType<typeof analyze>>(),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [ideas,setIdeas]=useState<{idea:string;question:string}[]>([]),[page,setPage]=useState(0);
 const {market,sector}=dailySelection(day),mail=draft(market.id,kind);
 const batch=report?.companies.slice(page*10,page*10+10)??[];
 async function preview(){
 if(busy||!batch.length||!window.confirm("Bu sayfadaki "+batch.length+" firmanın adı, alan adı, ülkesi ve sektörü ücretli analiz için OpenAI’a iletilecek. Devam edilsin mi?"))return;
 setBusy(true);setError("");setIdeas([]);
 try{
 const r=await fetch("/api/admin/b2b-preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(batch.map(({name,domain,country})=>({name,domain,country,sector:sector.id})))});
 if(r.status===429)throw Error("Bir dakika sonra tekrar deneyin.");
 const j=await r.json();
 if(!r.ok)throw Error(j.error||"Analiz alınamadı.");
 setIdeas(j.rows);
 }catch(e){setError(e instanceof Error?e.message:"Analiz alınamadı.")}finally{setBusy(false)}
 }
 return <section className={"card "+styles.panel}>
 <h2>48 günlük araştırma takvimi</h2>
 <label>İstanbul tarihi<input type="date" disabled={busy} value={day} onChange={e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)){setDay(e.target.value);setReport(undefined);setPage(0);setIdeas([]);setError("")}}}/></label>
 <strong>{market.label} · {sector.label} · 1.000 kayıt hedefi</strong>
 <p>{sector.service} · Bu ekran araştırma başlatmaz. Dosya ve taslaklar sekmeden çıkınca temizlenir.</p>
 <label>DataForSEO Business Listings JSON (en fazla 10 MB)<input key={day} disabled={busy} type="file" accept=".json" onChange={async e=>{
 const f=e.target.files?.[0];if(!f)return;
 setBusy(true);setReport(undefined);setError("");setPage(0);setIdeas([]);
 try{if(f.size>10000000)throw Error();setReport(analyze(JSON.parse(await f.text()),day))}
 catch{setError("Dosya boyutunu, ülkeyi, sektörü ve 1.000 kayıt sorgu limitini kontrol edin.")}finally{setBusy(false)}
 }}/></label>
 {error&&<p role="alert">{error}</p>}
 {report&&<><p>Gelen {report.received} · Doğrulanan kayıt {report.rawCount} · Tekil firma {report.companies.length} · Tekrarlanan şube {report.duplicateBranches} · İnceleme {report.review.length} · Kategori dışı {report.excluded.length}</p>
 <p>Öncelik puanı CRM aşaması, alan adı ve şube sayısına dayanır. Satış olasılığı veya iletişim izni göstermez.</p>
 {batch.map((c,i)=><article key={c.key}><strong>{c.name} · {c.score}/100</strong><p>{c.domain} · {c.branches} konum</p>{ideas[i]&&<p>{ideas[i].idea} {ideas[i].question}</p>}</article>)}
 <div className={styles.actions}><button disabled={busy||!page} onClick={()=>{setIdeas([]);setPage(page-1)}}>Önceki</button>
 <button className="btn" disabled={busy||!batch.length} onClick={preview}>{busy?"İşleniyor…":"Sayfayı yapay zekâ ile incele (ücretli)"}</button>
 <button disabled={busy||(page+1)*10>=report.companies.length} onClick={()=>{setIdeas([]);setPage(page+1)}}>Sonraki</button></div></>}
 <h3>Kampanya önizlemesi</h3><select aria-label="Şablon" value={kind} onChange={e=>setKind(e.target.value)}><option value="offer">Paketler</option><option value="follow">Takip</option></select>
 <strong>{mail.subject}</strong><textarea aria-label="Taslak" readOnly dir="auto" rows={10} value={mail.body}/><p>Gönderim için Ayarlar bölümündeki belgeli izin ve onay kontrolleri geçerlidir.</p>
 </section>;
}