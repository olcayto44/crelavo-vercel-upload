import {cookies} from "next/headers";
import Link from "next/link";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {AdminLoginPanel} from "@/components/AdminLoginPanel";
import {AdminShell} from "@/components/AdminShell";
import {supabaseAdmin} from "@/lib/supabase";
import {isOwnerMonitorAllowed,readReconciliationMetrics,reconciliationLanes,parseProviderCostRows} from "@/lib/studio-agent/reconciliation-monitor";

export const dynamic="force-dynamic";
export default async function StudioReconciliationPage(){
 const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
 if(!session)return <AdminLoginPanel/>;
 if(!isOwnerMonitorAllowed(session.email,getExpectedAdminEmail()))return <AdminShell title="Studio mutabakat"><section className="card admin-wide-card"><p>Bu finansal izleme ekranı yalnızca site sahibi içindir.</p></section></AdminShell>;
 const metrics=await readReconciliationMetrics(async metric=>{
  const {count,error}=await supabaseAdmin().from(metric.table).select("*",{count:"exact",head:true}).in(metric.column,[...metric.values]).abortSignal(AbortSignal.timeout(5000));
  return {count,error};
 });
 const costReport=await (async()=>{
  try{
   const {data,error}=await supabaseAdmin().from("studio_provider_cost_overview").select("lane,provider,operation,recorded_attempts,cost_evidence_count,unconfirmed_cost_count,verified_settlement_count,usage_micro_usd,invoice_micro_usd,estimated_micro_usd").order("lane").order("provider").order("operation").limit(201).abortSignal(AbortSignal.timeout(5000));
   if(!error)return parseProviderCostRows(data);
  }catch{/* database unavailable */}
  return parseProviderCostRows(null);
 })();
 const number=(value:number|null|undefined)=>value===null||value===undefined?"Veri alınamadı":value.toLocaleString("tr-TR");
 const dollars=(value:number|null)=>value===null?"Kanıt yok":new Intl.NumberFormat("tr-TR",{style:"currency",currency:"USD",minimumFractionDigits:2,maximumFractionDigits:6}).format(value/1_000_000);
 const observedAt=new Date().toLocaleString("tr-TR",{timeZone:"Europe/Istanbul"});
 return <AdminShell title="Studio ödeme ve üretim mutabakatı" description="Salt okunur, site sahibine özel işlem durumları.">
  <section className="card admin-wide-card">
   <div className="admin-info-grid"><div><span>Aktif ödeme altyapısı</span><strong>Whop</strong></div><div><span>Stripe</span><strong>Pasif / mevcut altyapı</strong></div><div><span>İzleme zamanı (TR)</span><strong>{observedAt}</strong></div><div><span>Yetki</span><strong>Salt okunur</strong></div></div>
   <p>Bu sayfa ödeme başlatmaz, kredi yüklemez, iade yapmaz ve üretim tetiklemez. Kayıt sayıları ayrı sorgulardan gelir; tek bir tutarlı finansal anlık görüntü veya sağlayıcı doğrulaması değildir.</p>
  </section>
  <section className="card admin-wide-card">
   <h2>Mevcut veritabanı kayıtları</h2>
   <div className="admin-info-grid">{metrics.filter(metric=>metric.group==="payment").map(metric=><div key={metric.id}><span>{metric.label}</span><strong>{metric.state==="observed"?metric.count.toLocaleString("tr-TR"):"Veri alınamadı"}</strong><small>{metric.state==="observed"?"Kayıt sayısı (tüm dönemler)":"Sorgu doğrulanamadı; sıfır kabul edilmez"}</small></div>)}</div>
   <p>Whop fulfillment kayıtları muhasebe denetim görünümüdür; tek başına tahsilat veya doğru kredi yükleme kanıtı değildir. Website kayıtları mevcut rezervasyon defterinin durumudur.</p>
   <Link href="/admin/finance">Finans ekranına git</Link>
  </section>
  <section className="card admin-wide-card">
   <h2>Studio üretim ve kredi durumları</h2>
   <p>Her satır ayrı bir iş defterini gösterir. Çok aşamalı bir iş başka defterlerde de bulunabilir; satırlar toplanarak müşteri sayısı hesaplanmaz. Hazır veya iptal edilmiş kayıt, tek başına tahsilat veya iade kanıtı değildir.</p>
   <div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Üretim hattı</th><th>Açık / bekleyen</th><th>İnceleme gerekli</th><th>Tamamlandı / hazır</th><th>İptal / serbest</th></tr></thead><tbody>
   {reconciliationLanes.map(lane=><tr key={lane.id}><th scope="row">{lane.label}</th>{["open","review","settled","closed"].map(kind=>{const item=metrics.find(m=>m.group===lane.id&&m.kind===kind);return <td key={kind}>{item?number(item.count):"Uygulanmaz"}</td>})}</tr>)}
   </tbody></table></div>
  </section>
  <section className="card admin-wide-card">
   <h2>Sağlayıcı maliyet kanıtları</h2>
   <p>Kullanım, fatura ve tahmin ayrı sütunlardır. Bunlar birbirine eklenmez; eksik tutar sıfır kabul edilmez. Bu tablo net kâr veya ödeme mutabakatı değildir.</p>
   {costReport.state==="unavailable"?<p role="alert">Veri alınamadı — maliyet kanıtı doğrulanamadı.</p>:costReport.rows.length===0?<p>Henüz maliyet kaydı bulunmuyor.</p>:<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Hat / sağlayıcı / işlem</th><th>Deneme</th><th>Maliyet kanıtı</th><th>Belirsiz maliyet</th><th>Doğrulanmış kapanış</th><th>Kullanım</th><th>Fatura</th><th>Tahmin</th></tr></thead><tbody>
   {costReport.rows.map(r=><tr key={JSON.stringify([r.lane,r.provider,r.operation])}><th scope="row">{r.lane} / {r.provider} / {r.operation}</th><td>{number(r.recorded_attempts)}</td><td>{number(r.cost_evidence_count)}</td><td>{number(r.unconfirmed_cost_count)}</td><td>{number(r.verified_settlement_count)}</td><td>{dollars(r.usage_micro_usd)}</td><td>{dollars(r.invoice_micro_usd)}</td><td>{dollars(r.estimated_micro_usd)}</td></tr>)}
   </tbody></table></div>}

  </section>
  <section className="card admin-wide-card">
   <h2>Merkezi üretim altyapısı — yayına hazır olmayan bölümler</h2>
   <div className="admin-info-grid"><div><span>Whop bekleyen ödeme kurtarma</span><strong>İzole test aşaması</strong><small>Canlı kayıt takibi bağlı değil</small></div><div><span>Image üretim maliyeti / kredi defteri</span><strong>Canlı kayıt izleniyor</strong><small>Gerçek müşteri üretim testi gerekli</small></div><div><span>Gerçek sağlayıcı maliyeti</span><strong>{costReport.state==="observed"?"Kayıtlar okunabildi":"Veri alınamadı"}</strong><small>Eksik maliyet kanıtları ayrıca gösterilir</small></div></div>
   <p>Burada test sonuçları canlı işlem sayısı olarak gösterilmez. Gerçek Whop doğrulaması, eski kredi yazma yollarının uyumu, yetkili proje/onay bağlantısı ve kontrollü üretim testi tamamlanmadan yeni ücretli üretim açılmayacaktır.</p>
   <Link href="/admin/studio-capabilities">37 kategori yetenek ve önkoşulları</Link>
  </section>
 </AdminShell>;
}
