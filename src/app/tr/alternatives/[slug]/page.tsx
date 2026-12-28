import {LocalCategoryComparison,localComparisonMetadata} from "@/components/LocalCategoryComparison";
import {localizedAlternativeRouteSlugs} from "@/lib/localized-category-comparisons";
export function generateStaticParams(){return localizedAlternativeRouteSlugs("tr").map(slug=>({slug}));}
export const dynamicParams=false;
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){return localComparisonMetadata("tr",(await params).slug);}
export default async function Page({params}:{params:Promise<{slug:string}>}){return <LocalCategoryComparison locale="tr" slug={(await params).slug}/>;}
