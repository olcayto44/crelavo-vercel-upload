import {additionalServiceProfiles} from "@/lib/additional-service-profiles";
import {additionalServiceMeta,AdditionalServicePage} from "@/components/AdditionalServicePage";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export function generateStaticParams(){return additionalServiceProfiles.filter(p=>p.locale==="es").map(p=>({slug:p.slug}));}
export async function generateMetadata({params}:Props){return additionalServiceMeta("es",(await params).slug);}
export default async function Page({params}:Props){return <AdditionalServicePage locale="es" slug={(await params).slug}/>;}
