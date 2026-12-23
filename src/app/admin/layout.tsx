import {supabaseAdmin} from "@/lib/supabase";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AdminLoginPanel } from "@/components/AdminLoginPanel";
import { ADMIN_SESSION_COOKIE, getAdminSessionPayload, getExpectedAdminEmail } from "@/lib/admin-session";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true
    }
  }
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? "";
  const session = getAdminSessionPayload(sessionToken);
  if (!session) return <AdminLoginPanel />;
  if(!getExpectedAdminEmail() || session.email!==getExpectedAdminEmail())return <main className="container section"><h1>Yönetim paneli erişimi</h1><p>Bu sürümde finansal ve müşteri verileri içeren panel yalnızca site sahibi hesabına açıktır. Departman bazlı sayfa izinleri doğrulanana kadar diğer yönetici hesapları kapalıdır.</p><a href="/">Siteye dön</a></main>;

  let blocked=false, offline=false;
  try {
    const probe=await supabaseAdmin().from("profiles").select("id",{head:true,count:"estimated"}).limit(1).abortSignal(AbortSignal.timeout(4000));
    blocked=probe.status===402;
    offline=Boolean(probe.error);
  } catch {offline=true}
  return <>{offline&&<aside role="alert" style={{padding:"14px 5%",background:"#fff2cf",color:"#502c00",lineHeight:1.6}}>
    <strong>{blocked?"Supabase hizmet kısıtlaması (402)":"Canlı veri bağlantısı doğrulanamadı"}</strong>
    <div>Üye, abonelik, üretim, finans ve CRM bilgileri eksik olabilir. Boş listeleri ve sıfır değerlerini doğrulanmış sonuç olarak kullanmayın.</div>
    {blocked&&<a style={{color:"inherit",textDecoration:"underline"}} href="https://supabase.com/dashboard/org/wqntexckfsvdltgwnhlx/usage" target="_blank" rel="noreferrer">Kota durumunu incele</a>}
  </aside>}{children}</>;
}
