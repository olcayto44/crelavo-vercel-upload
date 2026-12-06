import { ManualAdsRoas } from "@/components/ManualAdsRoas";
import { supabaseAdmin } from "@/lib/supabase";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { AdminLoginPanel } from "@/components/AdminLoginPanel";
import { ADMIN_SESSION_COOKIE, getAdminSessionPayload, getExpectedAdminEmail } from "@/lib/admin-session";
import { isOwnerMonitorAllowed } from "@/lib/studio-agent/reconciliation-monitor";
import { validateGoogleAdsPurchase } from "@/lib/google-ads-data-manager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function ownerAllowed() {
  const session = getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
  return !!session && isOwnerMonitorAllowed(session.email, getExpectedAdminEmail());
}

async function validateConnection() {
  "use server";
  if (!(await ownerAllowed())) redirect("/admin/google-ads-validation?result=forbidden");
  const credential = process.env.GA4_SERVICE_ACCOUNT_JSON;
  if (!credential) redirect("/admin/google-ads-validation?result=missing");
  let result = "failed";
  try {
    const response = await validateGoogleAdsPurchase({
      transactionId: "pay_validation_only_" + Date.now(),
      eventTimestamp: new Date(Date.now() - 60000).toISOString(),
      valueUsd: 1,
      adUserDataConsent: true, // synthetic, no actual customer or click
      adPersonalizationConsent: false,
      gclid: "validation_only_not_a_real_click",
    }, { serviceAccountJson: credential, customerId: "7752226156", conversionActionId: "7748579258" });
    result = response.warningCount ? "warnings" : "accepted";
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/^google_(oauth|datamanager)_http_\d{3}(?::[A-Z][A-Z0-9_]{0,79}){0,3}$/.test(message)) result = message;
  }
  redirect("/admin/google-ads-validation?result=" + encodeURIComponent(result));
}

export default async function GoogleAdsValidationPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const session = getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
  if (!session) return <AdminLoginPanel />;
  if (!(await ownerAllowed())) return <AdminShell title="Google Ads bağlantısı"><p>Bu işlem yalnızca site sahibine açıktır.</p></AdminShell>;
  // Only aggregated validation information is shown; it is NOT attributed revenue.
  let validationCount: number | null = null;
  try {
    const {count,error} = await supabaseAdmin().from("payment_provider_events").select("event_id",{count:"exact",head:true}).eq("provider","google_ads_validation").eq("event_type","validated_only");
    if (!error && typeof count === "number") validationCount = count;
  } catch { /* Show unavailable, not a fabricated zero. */ }
  const result = (await searchParams).result;
  const messages: Record<string, string> = {
    accepted: "Doğrulama isteği kabul edildi (validateOnly). Gerçek satış gönderilmedi.",
    warnings: "İstek kabul edildi; alan uyarıları ayrıca incelenmeli.",
    missing: "Sunucu servis hesabı yapılandırması bulunamadı.",
    forbidden: "Yetki gerekli.",
    failed: "Yapılandırma veya bağlantı doğrulanamadı.",
  };
  const status = result ? (messages[result] ?? (/^google_(oauth|datamanager)_http_\d{3}(?::[A-Z][A-Z0-9_]{0,79}){0,3}$/.test(result) ? result : "Bilinmeyen sonuç")) : null;
  return <AdminShell title="Google Ads bağlantı testi" description="Türkiye kampanyaları için güvenli API doğrulaması">
    <section className="card admin-wide-card">
      <h2>Data Manager doğrulama testi</h2>
      <p>Hesap: 775-222-6156 · Satın alma hedefi: 7748579258</p>
      <p>Mevcut servis hesabı ile yalnızca validateOnly isteği gönderilir. Ödeme, reklam veya müşteri kaydı oluşturulmaz. Sentetik tıklama kimliği reddedilebilir; bu sonuç gerçek müşteri dönüşüm testi değildir.</p>
      {status && <p role="status">{status}</p>}
      <form action={validateConnection}><button className="btn" type="submit">API bağlantısını doğrula</button></form>
    </section>
    <section className="card admin-wide-card">
      <h2>Reklam dönüşüm ve ROAS hazırlığı</h2>
      <p>ValidateOnly kontrolü kabul edilen benzersiz ödeme: {validationCount === null ? "Veri alınamadı" : validationCount.toLocaleString("tr-TR")}</p>
      <p>Yalnızca validateOnly kontrolünü geçen benzersiz ödeme sayısıdır; reklam tıklamasıyla gerçek ilişkilendirme, satış veya Google Ads dönüşüm adedi değildir.</p>
      <p>Sunucu tarafında Data Manager ile gerçek satış aktarımı: etkin değil. Mevcut tarayıcı dönüşüm etiketi ayrı çalışır.</p>
      <p>Reklam harcaması ve Google tarafından ilişkilendirilen satış değeri: henüz doğrulanmış veri yok.</p>
      <p>ROAS: — (aynı tarih aralığı, kampanya, para birimi ve ilişkilendirme kapsamındaki gerçekleşen reklam harcaması ile satış değeri gerekli).</p>
    </section>
    <ManualAdsRoas/>
    <p><a href="/admin/turkey-traffic">Türkiye şehir, kaynak ve UTM raporu</a> · <a href="/admin/production-tariffs">Üretim ve maliyet tarifeleri</a></p>
  </AdminShell>;
}
