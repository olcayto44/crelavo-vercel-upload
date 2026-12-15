"use client";
import {useEffect,useMemo,useState} from "react";
import {b2bMarkets,b2bSectors,qualifyBusinessResearch,type BusinessResearchRow} from "@/lib/b2b-research";
import {categoryLabel} from "@/lib/b2b-display";
import styles from "./B2bResearchPanel.module.css";
type Run={research_day:string;market:string;sector:string;requested:number;status:string;result?:{rows:BusinessResearchRow[];providerCostUsd:number|null;received:number}};
function WebsiteLink({value,label}:{value:string|null;label?:string}) {
 if(!value)return <span className={styles.muted}>Bulunamadı</span>;
 try{const url=new URL(value);if(!["http:","https:"].includes(url.protocol)||url.username||url.password||url.port||!url.hostname.includes(".")||/^\d+(?:\.\d+){3}$/.test(url.hostname)||url.hostname.endsWith(".local"))return <span className={styles.muted}>İncelenmeli</span>;
 return <a className={styles.siteLink} href={url.href} target="_blank" rel="noopener noreferrer" title={url.hostname+" — yeni sekmede aç"}><span>{label??url.hostname.replace(/^www\./,"")}</span><span aria-hidden="true">↗</span></a>;
 }catch{return <span className={styles.muted}>İncelenmeli</span>;}
}
const PAGE_SIZE=20;
export function B2bResearchPanel({exceptionsOnly=false}:{exceptionsOnly?:boolean}={}){
 const [market,setMarket]=useState("TR"),[sector,setSector]=useState("cosmetics_store"),[limit,setLimit]=useState(25),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[runs,setRuns]=useState<Run[]>([]),[day,setDay]=useState(""),[selected,setSelected]=useState(""),[query,setQuery]=useState(""),[tab,setTab]=useState<"qualified"|"review"|"excluded">(exceptionsOnly?"review":"qualified"),[ready,setReady]=useState(false),[page,setPage]=useState(1);
 const [historical,setHistorical]=useState(new Set<string>());
 async function refresh(date=""){setReady(false);try{const r=await fetch("/api/admin/b2b-research?history=1&day="+encodeURIComponent(date),{cache:"no-store"}),j=await r.json();if(!r.ok)throw Error(j.error);setSelected(date);setHistorical(new Set<string>(j.previous));setRuns(j.runs??[]);setDay(j.day??"");setReady(true);setError("");}catch(e){setReady(false);setError(e instanceof Error?e.message:"Veri alınamadı.");}}
 useEffect(()=>{void refresh()},[]);
 const usedToday=Boolean(day&&runs.some(r=>r.research_day===day));
 async function research(){if(!confirmed||busy||usedToday||!ready)return;setBusy(true);setError("");try{const r=await fetch("/api/admin/b2b-research",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({market,sector,limit,confirmProviderCost:true})});const j=await r.json();if(!r.ok)throw Error(j.error);setSelected("");setTab(exceptionsOnly?"review":"qualified");await refresh();if(j.result?.requested<limit)setError("Veritabanı güncellemesi bekleniyor. Araştırma 250 kayıtla sınırlandı.");if(!j.crmImported)setError("Rapor kaydedildi. CRM aktarımını firmalar sekmesinden tekrar deneyin.");}catch(e){setError(e instanceof Error?e.message:"Araştırma başarısız.");setReady(false);}finally{setBusy(false);setConfirmed(false);}}
 const latest=runs.find(r=>r.research_day===selected)??runs[0];
 const report=useMemo(()=>qualifyBusinessResearch(latest?.result?.rows??[],latest?.sector??""),[latest]);
 const newCount=report.companies.filter(c=>!historical.has(c.key)).length;
 const match=(r:BusinessResearchRow)=>[r.name,r.category,r.city,r.website??""].join(" ").toLocaleLowerCase("tr-TR").includes(query.trim().toLocaleLowerCase("tr-TR"));
 const costs=latest?.result?.providerCostUsd;
 const filteredCompanies=report.companies.filter(match),filteredOther=(tab==="review"?report.review:report.excluded).filter(match);
 const total=tab==="qualified"?filteredCompanies.length:filteredOther.length;
 const pages=Math.max(1,Math.ceil(total/PAGE_SIZE)),currentPage=Math.min(page,pages),start=(currentPage-1)*PAGE_SIZE;
 const visibleCompanies=filteredCompanies.slice(start,start+PAGE_SIZE),visibleOther=filteredOther.slice(start,start+PAGE_SIZE);
 useEffect(()=>{setPage(1)},[selected,tab,query]);
 return <>
 <section className={"card admin-wide-card "+styles.panel}><div className={styles.header}><div><h2>Firma araştırması</h2><p>DataForSEO · Günde tek sorgu, en fazla 1.000 işletme kaydı.</p></div><span className={styles.status}>{!ready?"Bağlantı kontrolü":usedToday?"Bugünkü sorgu kullanıldı":"Araştırmaya hazır"}</span></div>
 <div className={styles.controls}>
 <label>Hedef pazar<select value={market} onChange={e=>{setMarket(e.target.value);setConfirmed(false)}}>{b2bMarkets.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
 <label>Sektör<select value={sector} onChange={e=>{setSector(e.target.value);setConfirmed(false)}}>{b2bSectors.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
 <label>Kayıt sınırı<select value={limit} onChange={e=>{setLimit(Number(e.target.value));setConfirmed(false)}}><option value={25}>25 (pilot)</option><option value={250}>250 işletme kaydı</option><option value={1000}>1.000 işletme kaydı</option></select></label>
 </div><p className={styles.note}>Sorgu ücreti sağlayıcı bakiyesinden düşebilir. Sonuçlar seçilen şehrin çevresini kapsar; 1.000 kayıt, 1.000 benzersiz firma anlamına gelmez.</p>
 <label className={styles.confirm}><input type="checkbox" checked={confirmed} disabled={usedToday||!ready||busy} onChange={e=>setConfirmed(e.target.checked)}/> Ücretli sağlayıcı sorgusunu onaylıyorum.</label>
 <div className={styles.actions}><button className="btn" disabled={!confirmed||busy||usedToday||!ready} onClick={research}>{busy?"Araştırılıyor…":"Araştır"}</button><button className="btn secondary" onClick={()=>void refresh(selected)} disabled={busy}>Yenile</button></div>{error&&<p role="alert">{error}</p>}</section>
 <section className={"card admin-wide-card "+styles.panel}><div className={styles.header}><div><h2>Araştırma kalitesi ve geçmiş</h2><p>Aynı ülkedeki ortak alan adları birleştirilir.</p></div>{runs.length>0&&<label>Rapor tarihi<select disabled={!ready} value={latest?.research_day??""} onChange={e=>{void refresh(e.target.value);setQuery("")}}>{runs.map(r=><option key={r.research_day} value={r.research_day}>{r.research_day} · {r.market}</option>)}</select></label>}</div>
 {latest?<><div className={styles.metrics}>{[["Ham firma kaydı",report.rawCount],["Firma adayı",report.companies.length],["Yeni aday (30 rapor)",newCount],["Tekrar / şube",report.duplicateBranches+report.duplicatePlaces],["Web sitesi incelemesi",report.review.length],["Sektör dışı",report.excluded.length]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div><p className={styles.note}>Sağlayıcı maliyeti: {costs==null?"Veri yok":costs+" USD"} · Durum: {latest.status==="completed"?"Tamamlandı":latest.status==="failed"?"Başarısız":"Ayrıldı"} · Gönderim izni: doğrulanmadı.</p>
 <div className={styles.toolbar}><div className={styles.tabs} aria-label="Sonuç filtreleri">{([["qualified","Firma adayları"],["review","Web sitesi incelemesi"],["excluded","Sektör dışı"]] as const).filter(([k])=>!exceptionsOnly||k!=="qualified").map(([k,l])=><button key={k} className={styles.tabButton+" "+(tab===k?styles.activeTab:"")} aria-pressed={tab===k} onClick={()=>setTab(k)}>{l}</button>)}</div><input aria-label="Firma veya şehir ara" placeholder="Firma / şehir / alan adı ara" value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <div className={styles.tableWrap}><table><colgroup><col className={styles.companyCol}/><col className={styles.cityCol}/><col className={styles.categoryCol}/><col className={styles.siteCol}/><col className={styles.serviceCol}/></colgroup><thead><tr><th>Firma</th><th>Şehir / şubeler</th><th>Ana kategori</th><th>Web adresi</th><th>Önerilen hizmet / durum</th></tr></thead><tbody>
 {tab==="qualified"?visibleCompanies.map(r=><tr key={r.key}><td><strong>{r.name}</strong>{historical.has(r.key)&&<small className={styles.note}>Önceki raporda var</small>}</td><td>{r.locations.join(", ")}{r.branches>1&&<small className={styles.note}>{r.branches} konum birleştirildi</small>}</td><td>{categoryLabel(r.category)}</td><td><WebsiteLink value={r.website} label={r.domain}/></td><td>{r.service}<small className={styles.note}>İzin doğrulanmadı</small></td></tr>):visibleOther.map(r=><tr key={r.placeId}><td>{r.name}</td><td>{r.city}</td><td>{r.category}</td><td><WebsiteLink value={r.website}/></td><td>{tab==="review"?"Bağımsız web sitesi doğrulanmalı":"Ana kategori eşleşmiyor"}</td></tr>)}
 </tbody></table>{!total&&<p className={styles.empty}>Bu filtrede kayıt bulunamadı.</p>}</div><div className={styles.pagination}><span>{total?start+1:0}–{Math.min(start+PAGE_SIZE,total)} / {total} kayıt</span><div><button type="button" className={styles.pageButton} disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)} aria-label="Önceki sayfa">‹</button><span>{currentPage} / {pages}</span><button type="button" className={styles.pageButton} disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)} aria-label="Sonraki sayfa">›</button></div></div></>:<p>Henüz araştırma kaydı yok.</p>}
 </section>
 {!exceptionsOnly&&<section className={"card admin-wide-card "+styles.panel}><h2>İzinli kampanyalar ve yanıtlar</h2><p>Firma adayının bulunması, web sitesinin sahipliğini veya pazarlama iznini kanıtlamaz. Bu ekrandan otomatik e-posta gönderilmez.</p><div className={styles.actions}><a className="btn secondary" href="https://resend.com/inboxes/59b9a205-6a62-4201-9d91-544e12876240" target="_blank" rel="noreferrer">Crelavo Business gelen kutusu</a><a className="btn secondary" href="https://resend.com/templates" target="_blank" rel="noreferrer">E-posta şablonları</a></div></section>}
 </>;
}
