"use client";
import {useEffect,useState} from "react";
import {B2bSpaceConsentPanel} from "./B2bSpaceConsentPanel";
import {spaceResearchSegments} from "@/lib/b2b-growth-plan";
import styles from "./B2bResearchPanel.module.css";
type Run={research_day:string;market:string;segment:string;status:string;requested:number;received:number|null;qualified:number|null;added:number|null;provider_cost_usd:number|null};
type Company={company_key:string;name:string;domain:string;country:string;city:string;segment:string;suggested_service:string;research_day:string;permission:"not_established";businessStage:string|null};
type Result={enabled:boolean;runs:Run[];rows:Company[];total:number;businessLookupVerified:boolean};
const label=(id:string)=>spaceResearchSegments.find(s=>s.id===id)?.label??id;
export function B2bSpaceResearchPanel(){
 const [selected,setSelected]=useState<{company:string;name:string}|null>(null);
 const [page,setPage]=useState(1),[version,reload]=useState(0),[data,setData]=useState<Result|null>(null),[message,setMessage]=useState("Yükleniyor…");
 useEffect(()=>{const controller=new AbortController();setData(null);setMessage("Yükleniyor…");
  fetch("/api/admin/b2b-space-research?page="+page,{cache:"no-store",signal:controller.signal}).then(async r=>{const j=await r.json();if(!r.ok)throw Error(j.error??"Araştırma verisi alınamadı.");if(!controller.signal.aborted){setData(j);setMessage("");}}).catch(e=>{if(!controller.signal.aborted)setMessage(e instanceof Error?e.message:"Araştırma verisi alınamadı.");});
  return()=>controller.abort();
 },[page,version]);
 return <section className={"card "+styles.panel}>
  <div className={styles.header}><div><h2>Mekân Tasarımı · Firma araştırması</h2><p>Günlük ayrı araştırma kaydı ve CRM şirket adayları. Business kampanyalarına aktarılmaz; araştırma kaydı pazarlama izni oluşturmaz.</p></div><button className="btn secondary" onClick={()=>reload(v=>v+1)}>Yenile</button></div>
  {!data?<p role="status">{message}</p>:<>
   <p>Otomasyon ayarı: {data.enabled?"Açık (çalışma durumunu rapordan kontrol edin)":"Kapalı"} · Tekil firma adayı: {data.total.toLocaleString("tr-TR")}</p>
   <div className={styles.tableWrap}><table><thead><tr><th>Tarih</th><th>Pazar / sektör</th><th>Durum</th><th>Ham sonuç / hedef</th><th>Nitelikli / yeni aday</th><th>Maliyet USD</th></tr></thead><tbody>{data.runs.map(r=><tr key={r.research_day}><td>{r.research_day}</td><td>{r.market} · {label(r.segment)}</td><td>{r.status}</td><td>{r.received??"—"} / {r.requested}</td><td>{r.qualified??"—"} / {r.added??"—"}</td><td>{r.provider_cost_usd??"—"}</td></tr>)}</tbody></table>{!data.runs.length&&<p>Henüz araştırma kaydı yok.</p>}</div>
   <div className={styles.tableWrap}><table><thead><tr><th>Firma</th><th>Ülke / şehir</th><th>Sektör / hizmet</th><th>Business CRM eşleşmesi</th></tr></thead><tbody>{data.rows.map(c=><tr key={c.company_key}><td>{c.name}<small className={styles.note}>{c.domain}</small></td><td>{c.country} · {c.city}</td><td>{label(c.segment)}<small className={styles.note}>{c.suggested_service}</small></td><td>{!data.businessLookupVerified?"Doğrulanamadı":c.businessStage==="do_not_contact"?"İletişim engelli":c.businessStage?"Mevcut firma":"Eşleşme yok"}<small className={styles.note}>Araştırma kaydı izin değildir.</small><button type="button" className="btn secondary" onClick={()=>setSelected({company:c.company_key,name:c.name})}>İzinleri yönet</button></td></tr>)}</tbody></table>{!data.rows.length&&<p>Bu sayfada firma adayı yok.</p>}</div>
   {selected&&<B2bSpaceConsentPanel key={selected.company} company={selected.company} name={selected.name} onClose={()=>setSelected(null)}/>}
   <div className={styles.actions}><button className="btn secondary" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Önceki</button><span>{page} / {Math.max(1,Math.ceil(data.total/25))}</span><button className="btn secondary" disabled={page*25>=data.total} onClick={()=>setPage(p=>p+1)}>Sonraki</button></div>
  </>}
 </section>;
}
