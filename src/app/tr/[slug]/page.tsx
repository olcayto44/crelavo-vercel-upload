import type { Metadata } from "next";
import {localizedServiceProfiles,localizedServiceByTrSlug,localizedServiceAlternates} from "@/lib/localized-service-profiles";
import {TurkishServicePage} from "@/components/TurkishServicePage";
import {localizedCategoryArt} from "@/lib/category-localized-art";
import { notFound } from "next/navigation";
import { getLocalizedEuropePage, localizedEuropePages, localizedLanguageAlternates } from "@/lib/localized-europe-pages";

import {categoryLanguagePaths} from "@/lib/category-global-content";
import {turkishCategoryProfiles,turkishCategoryId,turkishCategoryPath} from "@/lib/category-tr-content";
import {categoryPublicPaths,isRetiredCategory} from "@/lib/category-public-routes";
import {publicOrigin} from "@/lib/category-detail-meta";
import {getConfiguredServicePage} from "@/lib/service-pages-loader";
import {TurkishCategoryPage} from "@/components/TurkishCategoryPage";
export const dynamic="force-dynamic";
async function categoryVisibility(id:string){const path=categoryPublicPaths[id];const config=path.startsWith("/products/")?null:await getConfiguredServicePage(path.slice(1));return {draft:config?.status==="draft",index:!isRetiredCategory(id)&&config?.status!=="noindex"&&config?.includeInSitemap!==false};}
async function serviceVisibility(service:NonNullable<ReturnType<typeof localizedServiceByTrSlug>>){if(!("enPath" in service))return {draft:false,index:true};const config=await getConfiguredServicePage(service.enSlug);return {draft:!config||config.status==="draft",index:!!config&&config.status!=="draft"&&config.status!=="noindex"&&config.includeInSitemap!==false};}
type LocalizedPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return [...localizedServiceProfiles.map(p=>({slug:p.slug})),...localizedEuropePages.filter(page=>page.locale==="tr").map(page=>({slug:page.slug})),...Object.values(turkishCategoryProfiles).map(page=>({slug:page.slug}))];
}

export async function generateMetadata({ params }: LocalizedPageProps): Promise<Metadata> {
  const { slug } = await params;
  const service=localizedServiceByTrSlug(slug);if(service){const visibility=await serviceVisibility(service);if(visibility.draft)return {};const canonical=publicOrigin+"/tr/"+slug;return {title:{absolute:service.title+" | Crelavo"},description:service.description,keywords:[],alternates:{canonical,...(visibility.index?{languages:localizedServiceAlternates(service)}:{})},openGraph:{title:service.title+" | Crelavo",description:service.description,url:canonical,type:"website",locale:"tr_TR"},twitter:{card:"summary",title:service.title,description:service.description},robots:{index:visibility.index,follow:true}};}
  const categoryId=turkishCategoryId(slug);
  if(categoryId){const p=turkishCategoryProfiles[categoryId],visibility=await categoryVisibility(categoryId),canonical=publicOrigin+turkishCategoryPath(categoryId)!;if(visibility.draft)return {};const art=localizedCategoryArt(categoryId,"tr");return {title:{absolute:p.title+" | Crelavo"},description:p.description,keywords:[],alternates:{canonical,...(visibility.index?{languages:Object.fromEntries(Object.entries(categoryLanguagePaths(categoryId)).map(([tag,path])=>[tag,publicOrigin+path]))}:{})},openGraph:{title:p.title+" | Crelavo",description:p.description,url:canonical,type:"website",locale:"tr_TR",...(art?{images:[{url:publicOrigin+art.src,alt:art.alt}]}:{})},twitter:{card:art?"summary_large_image":"summary",title:p.title,description:p.description,...(art?{images:[publicOrigin+art.src]}:{})},robots:{index:visibility.index,follow:true}};}
  const locale = "tr";
  const page = getLocalizedEuropePage(locale, slug);
  if (!page) return { title: "Localized Crelavo page" };
  const art=localizedCategoryArt("video",locale);

  return {
    title: {absolute:page.title},
    description: page.description,
    keywords: page.keywords,
    alternates: {
      canonical: page.path,
      languages: {
        "en-US": "/ai-video-generator",
        ...localizedLanguageAlternates(),
        "x-default": "/ai-video-generator"
      }
    },
    openGraph: {
      title: page.title,
      description: page.description,
      url: page.path,
      type: "website",
      ...(art?{images:[{url:"https://www.crelavo.com"+art.src,alt:art.alt}]}:{})
    },
    twitter:{card:art?"summary_large_image":"summary",title:page.title,description:page.description,...(art?{images:["https://www.crelavo.com"+art.src]}:{})},
    robots: { index: true, follow: true }
  };
}

export default async function LocalizedEuropePage({ params }: LocalizedPageProps) {
  const { slug } = await params;
  const service=localizedServiceByTrSlug(slug);if(service){if((await serviceVisibility(service)).draft)notFound();return <TurkishServicePage profile={service}/>;}
  const categoryId=turkishCategoryId(slug);
  if(categoryId){if((await categoryVisibility(categoryId)).draft)notFound();return <TurkishCategoryPage id={categoryId}/>;}
  const locale = "tr";
  const page = getLocalizedEuropePage(locale, slug);
  if (!page) notFound();

  return <TurkishCategoryPage id="video"/>;
}
