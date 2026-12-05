import "./video-workspace.css";
import { Suspense } from "react";
import LocalVideoEditor from "@/components/studio/LocalVideoEditor";
export const metadata = { title: "Crelavo Studio — Video Editor", robots: { index: false, follow: false }, other: { google: "notranslate" } };
export default function StudioVideoEditorPage() {
 const isolatedEdit=process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_STUDIO_VIDEO_EDIT_UI_TEST_ENABLED==="1";
 return <main className="studio-tool-page" translate="no">
  <Suspense fallback={<p>Loading editor…</p>}><LocalVideoEditor isolateAccount allowAnonymousLocalSave={false} cloudSyncEnabled={isolatedEdit} videoEditTestEnabled={isolatedEdit} mp4Enabled={false} /></Suspense>
 </main>;
}
