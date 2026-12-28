import {LocalCategoryComparison,localComparisonMetadata} from "@/components/LocalCategoryComparison";
import {localizedAlternativeRouteSlugs,type ComparisonLocale} from "@/lib/localized-category-comparisons";
const locale="nl" as ComparisonLocale;
export function generateStaticParams(){return localizedAlternativeRouteSlugs(locale).map(slug=>({slug}));}
export const dynamicParams=false;
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){return localComparisonMetadata(locale,(await params).slug);}
export default async function Page({params}:{params:Promise<{slug:string}>}){return <LocalCategoryComparison locale={locale} slug={(await params).slug}/>;}
