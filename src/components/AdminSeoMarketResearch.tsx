"use client";
import {useMemo,useRef,useState} from "react";
import {seoMarkets,seoSeeds,seoKeywordClusters,seoTarget,seoGeoGuardrails,seoCompetitors,seoMarketById} from "@/lib/seo-market-research";
import type {parseMarketDemand} from "@/lib/seo-market-demand";
import {seoDemandCsv} from "@/lib/seo-market-export";
type Report=ReturnType<typeof parseMarketDemand>&{market:string;keywordLanguage:string;fromCache?:boolean;cacheSaved?:boolean;legacy?:boolean};
export function AdminSeoMarketResearch(){
 const [market,setMarket]=useState("TR"),[language,setLanguage]=useState("tr"),[cluster,setCluster]=useState("all"),[report,setReport]=useState<Report|null>(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState(""),lock=useRef(false);
 const m=seoMarketById(market)!,seeds=useMemo(()=>seoSeeds(language,cluster),[language,cluster]),canMeasure=m.engine==="google"&&!m.locationNeedsVerification;
 function clear(){setReport(null);setMsg("");}
 async function measure(){if(lock.current||!canMeasure||!seeds.length)return;if(!window.confirm("Bu işlem mevcut DataForSEO hesabından tek bir ücretli arama hacmi isteği gönderebilir. Devam edilsin mi?"))return;lock.current=true;setBusy(true);clear();try{
 const r=await fetch("/api/admin/seo-market-demand",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({market,language,cluster,confirmProviderCost:true}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(90000)}),d=await r.json();
 if(!r.ok||d.ok!==true||d.market!==market||d.keywordLanguage!==language||!Array.isArray(d.rows)||d.requested!==seeds.length){setMsg(typeof d.error==="string"?d.error:"Veri doğrulanamadı.");return;}setReport(d);
 }catch{setMsg("İstek doğrulanamadı. Yeni ücretli istekten önce sağlayıcı hesabını kontrol edin.");}finally{lock.current=false;setBusy(false);}}
 async function loadSaved(legacy=false){if(lock.current||!canMeasure||!seeds.length)return;lock.current=true;setBusy(true);clear();try{
 const params=new URLSearchParams({market,language,cluster:legacy?"legacy":cluster});
 const r=await fetch("/api/admin/seo-market-demand?"+params.toString(),{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)}),d=await r.json();
 if(!r.ok||d.ok!==true){setMsg("Kayıtlı ölçüm okunamadı. Ücretli istek gönderilmedi.");return;}
 if(d.found===false){setMsg(legacy?"Bu pazar ve dil için eski ölçüm bulunamadı.":"Bu pazar, dil ve kategori için henüz kayıtlı ölçüm yok.");return;}
 if(d.found!==true||d.market!==market||d.keywordLanguage!==language||!Array.isArray(d.rows)||(legacy?(d.legacy!==true||d.requested!==d.rows.length||d.rows.length<1||d.rows.length>50):d.requested!==seeds.length)){setMsg("Kayıtlı ölçüm doğrulanamadı.");return;}
 setReport(d);
 }catch{setMsg("Kayıtlı ölçüm okunamadı. Ücretli istek gönderilmedi.");}finally{lock.current=false;setBusy(false);}}
 function download(){if(!report)return;const url=URL.createObjectURL(new Blob(["\uFEFF",seoDemandCsv(report)],{type:"text/csv;charset=utf-8"}));const link=document.createElement("a");link.href=url;link.download="crelavo-seo-"+report.market+"-"+report.keywordLanguage+"-"+report.checkedAt.slice(0,10)+".csv";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 const rows=report?.rows??seeds.map(keyword=>({keyword,target:seoTarget(keyword,language),monthlySearches:null,cpcUsd:null,adsCompetitionIndex:null,adsCompetition:null,history:[]}));
 return <section className="card admin-wide-card" style={{marginTop:20}}><h2>SEO + GEO — ülke ve dil bazlı anahtar kelime araştırması</h2>
 <p>150 Türkçe ve 150 İngilizce özgün aday; Arapça, Çince, Almanca, Fransızca, İspanyolca, Portekizce ve Hintçe yerel adaylar. Aranma hacimleri ölçülmeden en çok arananlar olarak gösterilmez.</p>
 <div className="brief-two-col"><label>Hedef pazar<select value={market} disabled={busy} onChange={e=>{const next=seoMarketById(e.target.value);if(!next)return;setMarket(next.id);setLanguage(next.languages[0]);setCluster("all");clear();}}>{seoMarkets.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label><label>Arama kelimesinin dili<select value={language} disabled={busy} onChange={e=>{setLanguage(e.target.value);setCluster("all");clear();}}>{m.languages.map(x=><option key={x} value={x}>{x}</option>)}</select></label></div>
 <label>Kategori<select value={cluster} disabled={busy||!["tr","en"].includes(language)} onChange={e=>{setCluster(e.target.value);clear();}}><option value="all">Tümü</option>{seoKeywordClusters.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
 <p>{m.engine==="baidu_bing"?"Çin ana karası: Baidu/Bing ve erişilebilirlik araştırması gerekli. Google talebi ile karıştırılmaz.":m.locationNeedsVerification?"Dubai: sağlayıcının şehir kodu doğrulanmadan ölçüm gönderilmez. Search Console ülke bazında BAE verisini gösterir.":"Google Ads tahmini aylık hacim ve TBM. Google Ads rekabeti organik SEO zorluğu değildir."}</p>
 <button type="button" className="btn secondary" disabled={busy||!canMeasure||!seeds.length} onClick={()=>void loadSaved()}>Kayıtlı ölçümü getir (ücretsiz)</button>
 <button type="button" className="btn secondary" disabled={busy||!((market==="TR"&&language==="tr")||(market==="US"&&language==="en"))} onClick={()=>void loadSaved(true)}>5 Aralık eski ölçümleri getir (ücretsiz)</button>
 <button className="btn" disabled={busy||!canMeasure||!seeds.length} onClick={()=>void measure()}>{busy?"Ölçülüyor…":"Gerçek hacimleri getir (DataForSEO ücretli istek)"}</button>
 {report&&<button type="button" className="btn" disabled={busy} onClick={download}>Ölçüm raporunu CSV indir</button>}
 <p>Hedefi eşleşen: {rows.filter(r=>r.target).length}/{rows.length} · Sayfa incelemesi gereken: {rows.filter(r=>!r.target).length}</p>
 {report?.legacy&&<p role="status">Eski ölçüm arşivi · yalnızca geçmişte ölçülen {report.requested} kelime. Seçili kategorinin veya 150 kelimelik listenin tamamını temsil etmez. Yeni API maliyeti yok.</p>}
 {report?.fromCache&&<p>Arşivlenmiş ölçüm · yeni API maliyeti yok. Ölçüm tarihi aşağıda gösterilmektedir.</p>}{report?.cacheSaved===false&&<p role="alert">Ölçüm alındı ancak arşivlenemedi. Tekrar ücretli istek göndermeden CSV indirin.</p>}
 <p role="status">{msg|| (report?report.measured+"/"+report.requested+" ölçülen kelime · "+report.source+" · "+report.checkedAt+(report.providerCostUsd===null?"":" · API maliyeti $"+report.providerCostUsd):seeds.length+" aday · henüz ölçülmedi")}</p>
 <div style={{overflowX:"auto"}}><table style={{width:"100%",minWidth:640,textAlign:"left"}}><thead><tr><th>Kelime</th><th>Mevcut hedef URL</th><th>Aylık arama</th><th>TBM USD</th><th>Reklam rekabeti</th></tr></thead><tbody>{rows.map(x=><tr key={x.keyword}><td>{x.keyword}</td><td>{x.target?<a href={x.target} target="_blank" rel="noreferrer">{x.target}</a>:"URL incelemesi gerekli"}</td><td>{x.monthlySearches?.toLocaleString("tr-TR")??"—"}</td><td>{x.cpcUsd?.toFixed(2)??"—"}</td><td>{x.adsCompetitionIndex??"—"}</td></tr>)}</tbody></table></div>
 <p>Rakip araştırması: {seoCompetitors.join(", ")}</p><details><summary>GEO ve teknik kalite kuralları</summary>{seoGeoGuardrails.map(x=><p key={x}>{x}</p>)}</details>
 </section>
}
