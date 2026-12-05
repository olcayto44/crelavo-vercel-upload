import {AdminSearchCountryDetail} from "@/components/AdminSearchCountryDetail";
import {AdminKeywordResearch} from "@/components/AdminKeywordResearch";
import {AdminShell} from "@/components/AdminShell";
import {AdminSearchPerformance} from "@/components/AdminSearchPerformance";
export const dynamic="force-dynamic";
export default function AdminSearchPerformancePage(){return <AdminShell title="Anahtar kelimeler ve SEO" description="Google Search Console organik arama verisi ve Google Ads arama terimleri."><AdminSearchCountryDetail/><AdminSearchPerformance/><AdminKeywordResearch/></AdminShell>}
