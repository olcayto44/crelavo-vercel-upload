import { DashboardText } from "@/components/DashboardLanguage";
import "../studio-tools.css";
import Link from "next/link";
import LocalAssetLibrary from "@/components/studio/LocalAssetLibrary";
export const dynamic="force-dynamic";
export const metadata = { title: "Crelavo Studio Elements", robots: { index: false, follow: false } };
export default function ElementsPage() {
 const cloudSyncEnabled=process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true";
 return <main className="studio-tool-page crelavo-media-library"><section className="production-hero-card clean-feed-section" style={{marginBottom:16}}><h2><DashboardText value={"Crelavo Exclusive Character Library"}/></h2><p><DashboardText value={"Browse trained fictional characters and their screened reference poses. Select a model in Studio without starting a paid production."}/></p><Link className="btn secondary" href="/dashboard/character-library"><DashboardText value={"Open Character Library / Karakter Kütüphanesi"}/></Link></section><LocalAssetLibrary allowAnonymousLocalSave={false} cloudSyncEnabled={cloudSyncEnabled} /></main>;
}
