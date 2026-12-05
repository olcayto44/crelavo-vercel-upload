import {AdminGoogleAnalytics} from "@/components/AdminGoogleAnalytics";
import {AdminTrafficReport} from "@/components/AdminTrafficReport";
import {AdminShell} from "@/components/AdminShell";
export const dynamic="force-dynamic";
export default function AdminLivePage(){return <AdminShell title="Canlı ziyaretçiler" description="Google Analytics gerçek zamanlı trafik; Crelavo oturum ölçümleri ayrı."><AdminTrafficReport mode="live"/><AdminGoogleAnalytics compact initialDays={1}/></AdminShell>}
