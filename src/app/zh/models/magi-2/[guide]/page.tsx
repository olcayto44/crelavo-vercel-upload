import {notFound} from "next/navigation";
import {magiGuideIds,isMagiGuideId} from "@/lib/magi-guides";
import {MagiGuidePage,guideMetadata} from "@/components/models/MagiGuidePages";
export const dynamicParams=false;
export function generateStaticParams(){return magiGuideIds.map(guide=>({guide}))}
export async function generateMetadata({params}:{params:Promise<{guide:string}>}){const {guide}=await params;if(!isMagiGuideId(guide))notFound();return guideMetadata("zh",guide)}
export default async function Page({params}:{params:Promise<{guide:string}>}){const {guide}=await params;if(!isMagiGuideId(guide))notFound();return <MagiGuidePage locale="zh" id={guide}/>}
