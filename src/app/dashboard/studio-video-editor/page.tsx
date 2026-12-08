import "./video-workspace.css";
import { Suspense } from "react";
import LocalVideoEditor from "@/components/studio/LocalVideoEditor";
export const metadata = { title: "Crelavo Studio — Video Editor", robots: { index: false, follow: false }, other: { google: "notranslate" } };
export const dynamic="force-dynamic";
export default function StudioVideoEditorPage() {
 return <main className="studio-tool-page" translate="no">
  <Suspense fallback={<p>Loading editor…</p>}><LocalVideoEditor allowAnonymousLocalSave={false} cloudSyncEnabled={true} scopedCloud={true} mp4Enabled={process.env.VERCEL_ENV==="production"&&process.env.CRELAVO_TRACKED_MP4_ADMISSION_ENABLED==="1"} trackedMp4Pilot={true} /></Suspense>
 </main>;
}
