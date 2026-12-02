import Link from "next/link";
import {releaseWorkstreamInventory} from "@/lib/release-workstream-inventory";
import {categoryConnectionInventory,categoryVideoSettingsInventory} from "@/lib/category-connection-inventory";
import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/admin-session";
import { AdminLoginPanel } from "@/components/AdminLoginPanel";
import { AdminShell } from "@/components/AdminShell";
import { listProductionCapabilities } from "@/lib/studio-agent/capability-registry";

export const dynamic="force-dynamic";
export default async function StudioCapabilitiesPage(){
 const session=(await cookies()).get(ADMIN_SESSION_COOKIE)?.value??"";
 if(!verifyAdminSessionToken(session))return <AdminLoginPanel/>;
 const inventory=categoryConnectionInventory();
 const all=listProductionCapabilities();
 const categories=inventory.map(item=>all.find(c=>c.id===item.id)!);
 const models=categoryVideoSettingsInventory();
 const evidenceLabels={catalog_only:"Katalog / doğrulanmadı",existing_api_unbound:"Mevcut API / merkezi bağlantı yok",local_editor_implemented:"Yerel editör kodu mevcut",provider_adapter_coded:"Sağlayıcı adaptörü kodlandı / canlı test bekliyor",planned:"Planlanan"};
 return <AdminShell title="Studio Production Engine" description="28 kategorinin kaynak sözleşmeleri, yerel araçları ve merkezi üretim engelleri.">
  <section className="card admin-wide-card">
   <div className="admin-info-grid"><div><span>Kategori kapsamı</span><strong>{categories.length}/28</strong></div><div><span>Merkezi üretim hazır</span><strong>0/28</strong></div><div><span>Mod</span><strong>Salt okunur</strong></div></div>
   <p>Bu ekran kaynak kodu sözleşmelerini gösterir; sağlayıcı testi, gerçek ücret, hesap bakiyesi veya başarılı üretim kanıtı değildir. Buradan üretim başlatılamaz.</p>
  </section>
  <section className="card admin-wide-card"><h2>8 ortak geliştirme paketi</h2><p>28 kategorinin tamamı tek iş paketine atanmıştır. Kod kayıtları canlı hizmet veya müşteri kabulü anlamına gelmez.</p><div style={{overflowX:"auto"}}><table><thead><tr><th>İş paketi</th><th>Kategori</th><th>Yerel araç kaydı</th><th>Adaptör / rota kaydı</th><th>Kapanış koşulu</th></tr></thead><tbody>{releaseWorkstreamInventory().map(g=><tr key={g.id}><td>{g.label}</td><td>{g.categoryCount||"Ortak"}</td><td>{g.rows.reduce((n,c)=>n+c.localOperations,0)}</td><td>{g.rows.reduce((n,c)=>n+c.adapterOperations+c.codedRoutes,0)}</td><td>{g.next}</td></tr>)}</tbody></table></div><p>Test ve üretim aktivasyonu ayrı onaylanır. Ödeme, tarife veya müşteri verisi bu rapordan değiştirilemez.</p></section>
  <section className="card admin-wide-card"><h2>Öncelik 1 — AI Video bağlantıları</h2><p><Link className="btn secondary" href="/admin/studio-video-report">Studio video üretim ve maliyet takibi (test)</Link></p><p>Merkezi teklif sınırı 4–30 saniye ve 3 format; sağlayıcıya özgü gerçek limitler ayrı doğrulanmalıdır. Tahmini maliyet, satış kredisi değildir.</p><div style={{overflowX:"auto"}}><table><thead><tr><th>Model</th><th>Sağlayıcı</th><th>Tahmini USD/s</th><th>Üretim</th></tr></thead><tbody>{models.map(m=><tr key={m.id}><td>{m.label}</td><td>{m.provider}</td><td>{m.providerCostMicroUSDPerSecond===null?"Doğrulanmadı":(m.providerCostMicroUSDPerSecond/1000000).toFixed(2)}</td><td>Kapalı</td></tr>)}</tbody></table></div></section>
  {categories.map((category,index)=><details className="card admin-wide-card" key={category.id}>
   <summary><strong>{String(index+1).padStart(2,"0")} — {category.label}</strong> · {category.fields.length} alan · {category.packs.length} paket · Merkezi üretim kapalı</summary>
   <p>Kimlik: {category.id} · Faturalama: {category.billing} · Adaptör: {category.specialistAdapterStatus}</p>
   <div style={{display:"flex",gap:10,flexWrap:"wrap"}}><Link className="btn secondary" href={inventory[index].publicPath}>Kategori sayfası</Link><Link className="btn secondary" href={inventory[index].workspace}>Studio</Link><Link className="btn secondary" href={inventory[index].adminJobsPath}>Üretim kayıtları</Link><Link className="btn secondary" href="/admin/packages">Paket yönetimi</Link></div>
   <p>Beş dil: {Object.entries(inventory[index].languagePaths).filter(([lang])=>lang!=="x-default").map(([lang,path])=><span key={lang} style={{marginRight:12}}><Link href={path}>{lang}</Link></span>)}</p>
   <h3>Studio ve eski üretim paketi karşılaştırması</h3><p>Aynı isimli paketlerin kredi farkı gösterilir. Eşleşmeyen isimler otomatik birleştirilmez veya yeniden fiyatlandırılmaz.</p><div style={{overflowX:"auto"}}><table><thead><tr><th>Studio paketi</th><th>Kredi/fiyat</th><th>Eski paket eşleşmesi</th><th>Durum</th></tr></thead><tbody>{inventory[index].studioPacks.map(p=><tr key={p.id}><td>{p.label}</td><td>{p.priceLabel??p.credits}</td><td>{p.legacyMatches.map(m=>m.id+" · "+m.credits).join(", ")||"—"}</td><td>{({subscription_review:"Abonelik incelemesi",unmapped:"Eşleştirme gerekli",same_label_and_credits:"İsim ve kredi aynı",credit_difference:"Kredi farkı"})[p.comparison]}</td></tr>)}</tbody></table></div>
   <details><summary>Eski üretim paketleri ({inventory[index].legacyPacks.length})</summary><ul>{inventory[index].legacyPacks.map(p=><li key={p.id}>{p.label} — {p.credits} kredi · {p.id}</li>)}</ul></details>
   <h3>Brief alanları</h3><ul>{category.fields.map(field=><li key={field.id}>{field.label} ({field.required?"Zorunlu":"İsteğe bağlı"}; {field.kind}){field.serverOnly?" — yalnız sunucu":""}{field.options.length?" — "+field.options.join(", "):""}{field.mediaKinds?.length?" — "+field.mediaKinds.join(", "):""}</li>)}</ul>
   <h3>Katalog paketleri (tarife doğrulaması değildir)</h3><ul>{category.packs.map(pack=><li key={pack.id}>{pack.id}: {pack.priceLabel??(pack.credits===undefined?"Doğrulanmadı":pack.credits+" kredi")}</li>)}</ul>
   <h3>Model ve sağlayıcı seçenekleri</h3>{category.modelOptions.length?<ul>{category.modelOptions.map(model=><li key={model.id}>{model.label} — {model.provider} · {model.mode==="quote_only"?"Maliyet teklifi":"Adaptör kodlandı"} · Üretim doğrulaması bekliyor</li>)}</ul>:<p>Merkezi model bağlantısı henüz tanımlanmadı.</p>}
   <h3>Referans kütüphanesi</h3>{category.libraryPolicy.fields.length?<ul>{category.libraryPolicy.fields.map(field=><li key={field.id}>{field.id} — {field.mediaKinds.join(", ")} · {field.required?"Zorunlu":"İsteğe bağlı"}</li>)}</ul>:<p>Tanımlı referans alanı yok.</p>}
   <p>Dosya sahipliği doğrulaması zorunlu. {category.libraryPolicy.requiresPermission?"Kullanım izni doğrulaması zorunlu. ":""}Otomatik sağlayıcı aktarımı kapalı.</p>
   <h3>Yetenek durumu</h3><ul>{category.operations.map(op=><li key={op.id}>{op.label??op.id} — {evidenceLabels[op.evidence]}</li>)}</ul>
   <h3>Planlanan teslimatlar</h3><ul>{category.proposedOutputs.map(output=><li key={output}>{output}</li>)}</ul>
   <h3>Kalite kontrolleri</h3><ul>{category.qualityChecks.map(check=><li key={check}>{check}</li>)}</ul>
   <h3>Aşamalı üretim</h3><p>{category.stagedProduction.implementation} · Kredi duraklatma ve kontrol noktası sözleşmesi mevcut. Canlı aktivasyon ayrı doğrulanır.</p><h3>Üretim önkoşulları</h3><ul>{category.releaseGates.map(gate=><li key={gate}>{gate}</li>)}</ul>
  </details>)}
 </AdminShell>;
}
