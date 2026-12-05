import {AdminGoogleAnalytics} from "@/components/AdminGoogleAnalytics";
import {AdminTrafficReport} from "@/components/AdminTrafficReport";
import {AdminShell} from "@/components/AdminShell";
export const dynamic="force-dynamic";
export default function AdminLivePage(){return <AdminShell title="Canlı ziyaretçiler" description="Son 60 saniye, 5 dakika ve 30 dakika; üye ve misafir ayrı, yönetici müşteri trafiği dışında."><AdminGoogleAnalytics compact/><AdminTrafficReport mode="live"/></AdminShell>}
