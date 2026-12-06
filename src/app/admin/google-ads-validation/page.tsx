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
  </AdminShell>;
}
