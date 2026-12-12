"use client";

import { useMemo, useState } from "react";
import {competitorContentEvidence} from "@/lib/seo-competitor-content-evidence";
import {seoMarkets,seoSeeds} from "@/lib/seo-market-research";
import type { SeoCompetitorAnalysisReport } from "@/lib/seo-competitor-agent";

type AgentMode = "idle" | "running" | "ready" | "error";

const defaultCompetitors = "higgsfield.ai\ntopview.ai\npollo.ai\nopenart.ai\nheygen.com\nrunwayml.com\ncreatify.ai";
const defaultKeywords = "ai video generator\nai product video generator\nai ad video generator\nai product photography\nai influencer generator";

export function AdminSeoCompetitorAgent() {
  const [ownDomain, setOwnDomain] = useState("crelavo.com");
  const [competitors, setCompetitors] = useState(defaultCompetitors);
  const [keywords, setKeywords] = useState(defaultKeywords);
  const [locationName, setLocationName] = useState("United States");
  const [languageCode, setLanguageCode] = useState("en");
  const [device,setDevice]=useState<"desktop"|"mobile"|"both">("both");
  const [mode, setMode] = useState<AgentMode>("idle");
  const [message, setMessage] = useState("");
  const [deviceReports,setDeviceReports]=useState<(SeoCompetitorAnalysisReport&{device:"desktop"|"mobile";depth:number})[]>([]);
  const [report, setReport] = useState<(SeoCompetitorAnalysisReport & {device?:"desktop"|"mobile";depth?:number}) | null>(null);


  const canRun = useMemo(() => Boolean(ownDomain.trim() && competitors.trim() && keywords.trim() && keywords.split(/[\n,]+/).filter(k=>k.trim()).length<=5), [ownDomain, competitors, keywords]);

  async function runAnalysis() {
    if(mode==="running"||!canRun||!window.confirm("Bu analiz "+(device==="both"?"en fazla 10":"en fazla 5")+" ücretli organik SERP isteği ve 1 hacim isteği gönderebilir. Liste tarifesi yaklaşık $"+(device==="both"?"0.11":"0.10")+"; hesap tarifesi değişebilir. Devam edilsin mi?"))return;
    setMode("running");
    setMessage("");
    setReport(null);setDeviceReports([]);
    try {

      const response = await fetch("/api/admin/seo-competitor-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          own_domain: ownDomain,
          competitors,
          keywords,
          location_name: locationName,
          language_code: languageCode,
          device,
          confirmProviderCost:true
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "SEO competitor analysis failed.");
      const reports=data.deviceReports;if(!Array.isArray(reports)||reports.length!==(device==="both"?2:1)||reports.some(r=>r?.depth!==10||!["desktop","mobile"].includes(r.device))||new Set(reports.map(r=>r.device)).size!==reports.length||(device!=="both"&&reports[0]?.device!==device))throw Error("Cihaz ölçümü doğrulanamadı.");
      setDeviceReports(reports);setReport(reports[0]);
      setMode("ready");
      setMessage("Rakip analiz raporu hazır. Sonuçları sayfa planına çevirirken guardrail’leri koru.");
    } catch (error) {
      setMode("error");
      setMessage(error instanceof Error ? error.message : "SEO competitor analysis failed.");
    }
  }

  return (
    <section className="card admin-wide-card" style={{ marginTop: 20 }}>
      <span className="badge">DataForSEO · Rakip analiz ajanı</span>
      <h2>Rakip keyword boşluklarını güvenli SEO aksiyonlarına çevir</h2>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>Bu araç yalnızca SERP/keyword sinyali toplar; ücretli medya üretimi, reklam başlatma veya sahte claim üretmez. Rakipleri kötülemeden landing page, comparison page ve içerik fırsatı çıkarır.</p>

      <details open><summary>7 rakip: kamuya açık içerik incelemesi · 10 Aralık 2026</summary><p>Bu kayıtlar rakiplerin yayınladığı hizmet sayfalarıdır. Google sıralaması, arama hacmi veya doğrulanmış üretim sonucu değildir. Mevcut Crelavo URL’lerini kullan; her kelimeye yeni sayfa açma.</p><div className="provider-job-list">{competitorContentEvidence.map(row=><div className="provider-job-chip" key={row.domain}><strong>{row.domain} · {row.topic}</strong><span>{row.keyword} · <a href={row.url} target="_blank" rel="noreferrer">Kaynak sayfa</a> · <a href={row.target}>Crelavo hedefi</a></span><small>{row.action}</small></div>)}</div></details>
      <div className="brief-two-col">
        <label>Hazır pazar ve dil<select value={locationName+"|"+languageCode} onChange={event=>{const [location,language]=event.target.value.split("|");setLocationName(location);setLanguageCode(language);const seeds=seoSeeds(language);setKeywords(seeds.slice(0,5).join("\n"));setReport(null);setMessage("Pazar seçildi. En fazla beş kelimeyi düzenleyip ücret onayı verin.");}}>{!seoMarkets.some(m=>m.engine==="google"&&!m.locationNeedsVerification&&m.locationName===locationName&&(m.languages as readonly string[]).includes(languageCode))&&<option value={locationName+"|"+languageCode}>Özel / doğrulanmamış seçim</option>}{seoMarkets.filter(m=>m.engine==="google"&&!m.locationNeedsVerification).flatMap(m=>m.languages.map(language=><option key={m.id+"|"+language} value={m.locationName+"|"+language}>{m.label} · {language}</option>))}</select></label>
        <p>Çin ana karası için Baidu/Bing araştırması gerekir; Dubai şehir kodu doğrulanmadan ücretli Google sorgusu gönderilmez.</p>
      </div>
      <div className="brief-two-col">
        <p>Yalnızca canlı yönetici oturumu. En fazla beş kelime; ücretli sorgu öncesi açık onay gerekir.</p>
        <label>Own domain<input value={ownDomain} onChange={(event) => setOwnDomain(event.target.value)} placeholder="crelavo.com" /></label>
        <label>Market<input value={locationName} onChange={(event) => setLocationName(event.target.value)} placeholder="United States" /></label>
        <label>Cihaz<select value={device} disabled={mode==="running"} onChange={e=>{setDevice(e.target.value==="mobile"?"mobile":e.target.value==="both"?"both":"desktop");setReport(null);setDeviceReports([]);}}><option value="both">Mobil + PC birlikte</option><option value="desktop">PC / masaüstü</option><option value="mobile">Mobil</option></select></label><label>Language code<input value={languageCode} onChange={(event) => setLanguageCode(event.target.value)} placeholder="en" /></label>
      </div>

      <div className="brief-two-col" style={{ marginTop: 12 }}>
        <label>Competitor domains<textarea value={competitors} onChange={(event) => setCompetitors(event.target.value)} placeholder="one domain per line" /></label>
        <label>Keywords<textarea value={keywords} onChange={(event) => setKeywords(event.target.value)} placeholder="one keyword per line" /></label>
      </div>

      <button className="btn" type="button" onClick={runAnalysis} disabled={!canRun || mode === "running"}>{mode === "running" ? "Analyzing..." : "Ücretli rakip ve organik sıra ölçümü"}</button>
      {message ? <p className={`workspace-action-note ${mode === "error" ? "error" : ""}`}>{message}</p> : null}

      {report&&deviceReports.length===2&&<div style={{overflowX:"auto",marginTop:16}}><h3>Mobil ve PC — ilk 10 organik sonuç karşılaştırması</h3><table style={{minWidth:640,textAlign:"left"}}><thead><tr><th>Kelime</th><th>PC Crelavo</th><th>Mobil Crelavo</th><th>PC rakipleri</th><th>Mobil rakipleri</th></tr></thead><tbody>{deviceReports[0].serpSnapshots.map(s=>{const m=deviceReports[1].serpSnapshots.find(x=>x.keyword===s.keyword);const format=(v:typeof s|undefined)=>v?.competitors.filter(r=>r.rank!==null).map(r=>r.domain+" #"+r.rank).join(" · ")||"—";return <tr key={s.keyword}><td>{s.keyword}</td><td>{s.ownRank??"İlk 10 dışında"}</td><td>{m?.ownRank??"İlk 10 dışında"}</td><td>{format(s)}</td><td>{format(m)}</td></tr>;})}</tbody></table></div>}
      {report ? (
        <div style={{ marginTop: 16 }}>
          <div className="admin-info-grid">
            <div><span>Checked keywords</span><strong>{report.summary.checkedKeywords}</strong><small>{report.locationName} · {report.languageCode} · {report.device==="mobile"?"Mobil":"PC"}</small></div>
            <div><span>Crelavo top 10</span><strong>{report.summary.ownTop10Count}</strong><small>{report.ownDomain}</small></div>
            <div><span>Competitor top 10 wins</span><strong>{report.summary.competitorTop10Wins}</strong><small>{report.competitors.join(", ")}</small></div>
            <div><span>Priority</span><strong>{report.summary.priority}</strong><small>Use Search Console before final publishing.</small></div>
          </div>

          <h3>Keyword fırsatları</h3>
          <div className="provider-job-list">
            {report.opportunities.map((item) => (
              <div className="provider-job-chip active" key={item.keyword}>
                <strong>{item.keyword} · {item.difficulty} · volume {item.searchVolume ?? "n/a"}</strong>
                <span>Crelavo rank: {item.ownRank ?? "ilk 10 organik sonuçta gözlenmedi"}</span>
                <small>{item.competitorRanks.map(r=>r.domain+" #"+r.rank).join(" · ")||"İlk 10 içinde izlenen rakip gözlenmedi."}</small><small>{item.contentGap}</small>
                <small>{item.action}</small>
              </div>
            ))}
          </div>

          <h3>SEO aksiyon planı</h3>
          <div className="provider-job-list">
            {report.actionPlan?.map((item) => (
              <div className="provider-job-chip active" key={`${item.keyword}-${item.pageType}`}>
                <strong>{item.priority} · {item.estimatedImpact} impact · {item.automationStatus}</strong>
                <span>{item.pageSlug} · {item.cluster} · {item.pageType}</span>
                <small>{item.brief}</small>
                <small>H1: {item.contentBrief.h1}</small>
                <small>Title: {item.contentBrief.titleTag}</small>
                <small>Meta: {item.contentBrief.metaDescription}</small>
                <small>Sections: {item.contentBrief.sections.join(" → ")}</small>
                <small>FAQ: {item.contentBrief.faqs.join(" | ")}</small>
                <small>Internal links: {item.internalLinks.join(", ")}</small>
              </div>
            ))}
          </div>

          <h3>Otomatik üretim kuyruğu</h3>
          <div className="provider-job-list">
            {report.automationQueue?.map((item) => (
              <div className="provider-job-chip active" key={`${item.keyword}-${item.pageSlug}`}>
                <strong>{item.status}</strong>
                <span>{item.pageSlug}</span>
                <small>{item.keyword}: {item.nextStep}</small>
              </div>
            ))}
          </div>

          <h3>Internal link kuyruğu</h3>
          <div className="provider-job-list">
            {report.internalLinkQueue?.slice(0, 16).map((item) => (
              <div className="provider-job-chip active" key={`${item.from}-${item.to}-${item.anchor}`}>
                <strong>{item.from} → {item.to}</strong>
                <span>{item.anchor}</span>
                <small>{item.reason}</small>
              </div>
            ))}
          </div>

          <h3>Önerilen sayfalar</h3>
          <div className="admin-category-grid">
            {report.recommendedPages.map((page) => (
              <div className="card admin-category-card" key={page.title}>
                <span className="badge">SEO action</span>
                <h3>{page.title}</h3>
                <small>{page.slug}</small>
                <p>{page.reason}</p>
                <small>{page.guardrail}</small>
              </div>
            ))}
          </div>

          <h3>Guardrails</h3>
          <ul>{report.guardrails.map((item) => <li key={item}>{item}</li>)}</ul>

          <details>
            <summary>Raw report JSON</summary>
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 11, maxHeight: 360, overflow: "auto" }}>{JSON.stringify(report, null, 2)}</pre>
          </details>
        </div>
      ) : null}
    </section>
  );
}
