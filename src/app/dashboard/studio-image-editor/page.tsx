import "../studio-tools.css";
import LocalImageEditor from "@/components/studio/LocalImageEditor";
export const metadata = { title: "Crelavo Studio — Image Editor", robots: { index: false, follow: false } };
export const dynamic="force-dynamic";
export default function ImageEditorPage() { const isolated=process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_STUDIO_IMAGE_CLOUD_TEST_ENABLED==="1";return <main className="studio-tool-page"><LocalImageEditor cloudEnabled={isolated} libraryEnabled={process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_STUDIO_IMAGE_LIBRARY_TEST_ENABLED==="1"} libraryQuoteEnabled={process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_STUDIO_IMAGE_LIBRARY_QUOTE_TEST_ENABLED==="1"}/></main>; }
