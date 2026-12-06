import searchPlan from "@/lib/search-ad-campaign-plan.json";
import { AdminAdSlotManager } from "@/components/AdminAdSlotManager";
import { AdminShell } from "@/components/AdminShell";
import { defaultAdSlots } from "@/lib/ad-config";

export default function AdminAdsPage() {
  return (
    <AdminShell title="Ad slots" description="Manage ad code, size, preview, active/passive/paused states, campaign promo copy and visible site placements.">
      <section className="card admin-wide-card">
        <span className="badge">Ad management</span>
        <h3>Ad slot code, campaign promo and sizes</h3>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>Each ad slot can use safe static sponsor HTML or campaign promo JSON. Script, iframe, javascript URLs and hacklink patterns are blocked server-side before public rendering.</p>
        <AdminAdSlotManager initialSlots={defaultAdSlots} />
      </section>
    <section className="card admin-wide-card"><h2>Crelavo Google Search kampanya taslağı</h2><p>Google Ads Keyword Planner · {searchPlan.retrievedDate} · TRY. Gerçek harcama başlatılmaz. Hacimler yakın yazımlarda örtüşebilir; teklif aralığı gerçekleşen TBM değildir.</p><div style={{overflowX:"auto"}}><table style={{width:"100%"}}><thead><tr><th>Kelime</th><th>TR aylık</th><th>ABD aylık</th><th>TR teklif TL</th><th>ABD teklif TL</th></tr></thead><tbody>{searchPlan.rows.map(r=><tr key={r.keyword}><td>{r.keyword}</td><td>{r.tr.toLocaleString("tr-TR")}</td><td>{r.us.toLocaleString("tr-TR")}</td><td>{r.trLow}–{r.trHigh}</td><td>{r.usLow}–{r.usHigh}</td></tr>)}</tbody></table></div><h3>Reklam grubu hazırlığı</h3><p>Rakip marka ve hizmet aramaları ayrı gruplar. Satın alma doğrulaması, bütçe onayı ve kategori uygunluğu öncesinde etkinleştirilmez.</p>{searchPlan.groups.map(g=><details key={g.name}><summary>{g.name} · {g.type==="competitor"?"Rakip":"Hizmet"} · Taslak</summary><p>{g.keywords.join(" · ")}</p><p><a href={g.landing}>Hedef sayfa</a> · <a href={"/admin/ad-images?category="+g.category}>Görsel adayları</a> · Tam ve sıralı eşleme</p><p>{g.launchGate}</p></details>)}<p><strong>Ödeme dönüşümü:</strong> {searchPlan.conversionGate.state==="unverified"?"Doğrulama gerekli":"Doğrulandı"}. YouTube ve deneme CTA tıklamaları satış optimizasyonuna dahil edilmemeli.</p></section></AdminShell>
  );
}
