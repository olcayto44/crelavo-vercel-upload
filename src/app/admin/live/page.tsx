import {AdminGoogleAnalytics} from "@/components/AdminGoogleAnalytics";
import {AdminTrafficReport} from "@/components/AdminTrafficReport";
import {AdminShell} from "@/components/AdminShell";
export const dynamic="force-dynamic";
export default function AdminLivePage(){return <AdminShell title="Canlı ziyaretçiler" description="Google Analytics gerçek zamanlı trafik; Crelavo oturum ölçümleri ayrı."><AdminGoogleAnalytics compact/><details className="card admin-wide-card"><summary style={{cursor:"pointer",fontWeight:600}}>Crelavo iç oturum ve üye / misafir takibi</summary><AdminTrafficReport mode="live"/></details></AdminShell>}
