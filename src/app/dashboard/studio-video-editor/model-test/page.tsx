import "../video-workspace.css";
import {notFound} from "next/navigation";
import {ModelDeliveryEditor} from "@/components/models/ModelDeliveryEditor";
export const dynamic="force-dynamic";
export const metadata={title:"Private model delivery test",robots:{index:false,follow:false}};
export default async function ModelTestPage({searchParams}:{searchParams:Promise<{job?:string}>}){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128"||process.env.MODEL_REHEARSAL_ENABLED!=="true")notFound();
 const {job}=await searchParams;
 if(typeof job!=="string"||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).test(job))notFound();
 return <main className="studio-tool-page" translate="no"><ModelDeliveryEditor jobId={job}/></main>;
}
