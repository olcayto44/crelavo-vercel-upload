import "../studio-tools.css";
import LocalAssetLibrary from "@/components/studio/LocalAssetLibrary";
export const dynamic="force-dynamic";
export const metadata = { title: "Crelavo Studio Elements", robots: { index: false, follow: false } };
export default function ElementsPage() {
 const cloudSyncEnabled=process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true";
 return <main className="studio-tool-page"><LocalAssetLibrary allowAnonymousLocalSave={false} cloudSyncEnabled={cloudSyncEnabled} /></main>;
}
