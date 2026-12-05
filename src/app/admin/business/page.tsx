import Link from "next/link";
import {cookies} from "next/headers";
import {AdminShell} from "@/components/AdminShell";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {BusinessWhopVerify} from "@/components/BusinessWhopVerify";
import {BusinessBillingReconcile} from "@/components/BusinessBillingReconcile";
import {BusinessManagedAdmin} from "@/components/BusinessManagedAdmin";
import {BusinessRevisionAdmin} from "@/components/BusinessRevisionAdmin";
import {BusinessFinanceNotices} from "@/components/BusinessFinanceNotices";
export const dynamic="force-dynamic";
export default async function Page(){const s=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);const owner=getExpectedAdminEmail();if(!owner||s?.email!==owner)return null;return <AdminShell title="Business hizmet yönetimi" description="Yönetilen kreatif siparişler, ödemeler, dosya teslimatı ve finans. Studio kredilerinden ayrıdır."><div className="button-nav"><Link className="btn secondary" href="/ecommerce-creative-packages">Satış sayfası</Link><Link className="btn secondary" href="/admin/inbox">Teklif talepleri</Link></div><BusinessWhopVerify/><BusinessBillingReconcile/><BusinessManagedAdmin/><BusinessRevisionAdmin/><BusinessFinanceNotices/></AdminShell>}
