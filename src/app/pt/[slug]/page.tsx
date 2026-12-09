import {marketCategoryBySlug,marketCategoryProfiles} from "@/lib/market-category-profiles";
import {MarketCategoryPage,marketCategoryMeta} from "@/components/MarketCategoryPage";
import {additionalServiceProfiles} from "@/lib/additional-service-profiles";
import {additionalServiceMeta,AdditionalServicePage} from "@/components/AdditionalServicePage";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export function generateStaticParams(){return [...additionalServiceProfiles.filter(p=>p.locale==="pt").map(p=>({slug:p.slug})),...marketCategoryProfiles.filter(p=>p.locale==="pt").map(p=>({slug:p.slug}))];}
export async function generateMetadata({params}:Props){const slug=(await params).slug;return marketCategoryBySlug("pt",slug)?marketCategoryMeta("pt",slug):additionalServiceMeta("pt",slug);}
export default async function Page({params}:Props){const slug=(await params).slug;return marketCategoryBySlug("pt",slug)?<MarketCategoryPage locale="pt" slug={slug}/>:<AdditionalServicePage locale="pt" slug={slug}/>;}
