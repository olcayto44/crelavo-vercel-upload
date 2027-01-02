import {hubLocales,hubPath,hubLanguages} from "@/lib/comparison-hub";
import {guideRoutes,guideSlugs,guideAlternates} from "@/lib/decision-guides";
import {sectorLocales,slugs,sectorPath,sectorLanguages} from "@/lib/space-sector-locales";
import {comparisonAlternates,publishedComparisonRoutes,publishedComparisonSlugs} from "@/lib/localized-category-comparisons";
import {expansionLocales,expansionPath} from "@/lib/category-expansion-copy";
import {roomExampleIds,roomExample} from "@/lib/space-design-room-examples";
import {spaceExampleIds,spaceExample} from "@/lib/space-design-examples";
import {stagingLocales,stagingLanguages,stagingPath} from "@/lib/staging-public";
import {businessLocales,businessPath,businessLanguageLinks} from "@/lib/business-locales";
import {etsySellerAlternates,etsySellerPaths} from "@/lib/etsy-seller-campaign";
import {marketCategoryProfiles} from "@/lib/market-category-profiles";
import {localizedServiceProfiles,localizedServiceAlternates} from "@/lib/localized-service-profiles";
import {modelLocales,publicModels,modelPath,modelAlternates} from "@/lib/public-model-routes";
import {localizedCategoryArt,localizedWebsiteConcepts} from "@/lib/category-localized-art";
import { studioSurfaces } from "@/lib/studio-surfaces";
import {publicVideoMetadata} from "@/lib/video-public-metadata";
import { getPublishedBlogPosts } from "@/lib/blog-posts-loader";
export const dynamic = "force-dynamic";
import type { MetadataRoute } from "next";
import { productionPagePath, productionSeoPages } from "@/lib/production-seo-pages";
import { footerInfoPages } from "@/lib/footer-info-pages";
import { alternativePages, comparisonAliases } from "@/lib/all-alternative-pages";
import { ecommerceIntegrationGuides } from "@/lib/ecommerce-integration-guides";
import { phaseOneFeaturePages } from "@/lib/feature-phase-one";
import { freeTools } from "@/lib/free-tools";
import { localizedEuropePages } from "@/lib/localized-europe-pages";
import { getConfiguredServicePages } from "@/lib/service-pages-loader";
import { getConfiguredShowcaseVideos } from "@/lib/showcase-video-config";

import {categoryPublicPaths,retiredCategoryIds} from "@/lib/category-public-routes";
import {globalCategoryProfiles,globalCategoryLocales,globalCategoryPath,categoryLanguagePaths} from "@/lib/category-global-content";
import {turkishCategoryProfiles,turkishCategoryPath} from "@/lib/category-tr-content";
import {publicOrigin} from "@/lib/category-detail-meta";
const privateRoutePrefixes = ["/admin", "/api", "/auth", "/dashboard", "/wp-admin"];

function canonicalSiteUrl() {
  const configured = (process.env.NEXT_PUBLIC_APP_URL ?? "https://www.crelavo.com").trim().replace(/\/$/, "");
  return configured.replace(/^https:\/\/crelavo\.com$/i, "https://www.crelavo.com");
}

const publicRoutes = [
  {path:"/samples/localization-ad-pack",priority:0.65,changeFrequency:"monthly" as const},
  ...Object.values(etsySellerPaths).map(path=>({path,priority:.8,changeFrequency:"monthly" as const})),
  ...studioSurfaces.map(surface => ({ path: surface.path, priority: 0.85, changeFrequency: "monthly" as const })),
  { path: "", priority: 1, changeFrequency: "weekly" as const },
  { path: "/categories", priority: 0.9, changeFrequency: "weekly" as const },
  ...hubLocales.map(locale=>({path:hubPath(locale),priority:.88,changeFrequency:"weekly" as const})),
  { path: "/tools", priority: 0.88, changeFrequency: "weekly" as const },
  { path: "/tools/brand-files", priority: 0.7, changeFrequency: "monthly" as const },
  { path: "/free-tools", priority: 0.86, changeFrequency: "weekly" as const },
  { path: "/pricing", priority: 0.9, changeFrequency: "monthly" as const },
  { path: "/tr/pricing", priority: 0.9, changeFrequency: "monthly" as const },
  { path: "/live-sales-credits", priority: 0.84, changeFrequency: "monthly" as const },
  { path: "/growth-intelligence", priority: 0.84, changeFrequency: "monthly" as const },
  { path: "/drone-credits", priority: 0.82, changeFrequency: "monthly" as const },
  { path: "/blog", priority: 0.82, changeFrequency: "monthly" as const },
  { path: "/chrome-extension", priority: 0.82, changeFrequency: "monthly" as const },
  { path: "/ai-ugc-creator-program", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/ai-tool-launch-distribution-plan", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/ai-social-media-launch-plan", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/pinterest-youtube-visual-distribution-plan", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/shopify-ai-product-video-app", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/woocommerce-ai-product-video-plugin", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/affiliate", priority: 0.78, changeFrequency: "monthly" as const },
  { path: "/contact", priority: 0.72, changeFrequency: "monthly" as const },
  { path: "/styles", priority: 0.7, changeFrequency: "monthly" as const },
  { path: "/terms", priority: 0.5, changeFrequency: "yearly" as const },
  { path: "/terms-of-service", priority: 0.5, changeFrequency: "yearly" as const },
  { path: "/privacy", priority: 0.5, changeFrequency: "yearly" as const },
  { path: "/privacy-policy", priority: 0.5, changeFrequency: "yearly" as const },
  { path: "/refund-policy", priority: 0.5, changeFrequency: "yearly" as const },
  { path: "/refund", priority: 0.45, changeFrequency: "yearly" as const },
  { path: "/cookie-policy", priority: 0.45, changeFrequency: "yearly" as const }
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = publicOrigin;
  const now = new Date();

  if (publicRoutes.some((route) => privateRoutePrefixes.some((prefix) => route.path.startsWith(prefix)))) {
    throw new Error("Sitemap can only include public marketing routes.");
  }

  const infoRoutes = footerInfoPages.map((page) => ({
    path: `/products/${page.slug}`,
    priority: 0.74,
    changeFrequency: "monthly" as const
  }));

  const configuredServicePages = await getConfiguredServicePages();
  // Apply editorial visibility to all route sources, not just serviceRoutes.
  const excludedServicePaths = new Set(configuredServicePages
    .filter(page => (page.status ?? "published") !== "published" || page.includeInSitemap === false)
    .map(page => `/${page.slug}`));
  const serviceRoutes = configuredServicePages
    .filter((page) => (page.status ?? "published") === "published" && page.includeInSitemap !== false)
    .map((page) => ({
      path: `/${page.slug}`,
      priority: page.seoPriority === "high" ? 0.88 : page.seoPriority === "low" ? 0.64 : 0.76,
      changeFrequency: page.seoPriority === "high" ? "weekly" as const : "monthly" as const
    }));

  const freeToolRoutes = freeTools.map((tool) => ({
    path: `/free-tools/${tool.slug}`,
    priority: 0.7,
    changeFrequency: "monthly" as const
  }));

  const alternativeRoutes = alternativePages.map((page) => ({
    path: `/alternatives/${page.slug}`,
    priority: 0.76,
    changeFrequency: "monthly" as const
  }));

  alternativeRoutes.push(...guideRoutes().map(({path})=>({path,priority:.72,changeFrequency:"monthly" as const})));
  alternativeRoutes.push(...publishedComparisonRoutes().map(({path})=>({path,priority:.74,changeFrequency:"monthly" as const})));
  const blogGuideRoutes = ecommerceIntegrationGuides.map((guide) => ({
    path: `/blog/${guide.slug}`,
    priority: 0.78,
    changeFrequency: "monthly" as const
  }));

  const phaseOneFeatureRoutes = phaseOneFeaturePages.map((page) => ({
    path: `/${page.slug}`,
    priority: 0.8,
    changeFrequency: "monthly" as const
  }));

  const localizedEuropeRoutes = localizedEuropePages.map((page) => ({
    path: page.path,
    priority: 0.78,
    changeFrequency: "monthly" as const
  }));

  const configuredShowcaseVideos = await getConfiguredShowcaseVideos();
  const videoEntries=new Map(configuredShowcaseVideos.filter(v=>v.publishStatus==="published").map(v=>["/showcase/videos/"+v.id,publicVideoMetadata(v,baseUrl)]));
  const showcaseVideoRoutes = configuredShowcaseVideos
    .filter((video) => video.publishStatus === "published")
    .map((video) => ({
      path: `/showcase/videos/${video.id}`,
      priority: 0.82,
      changeFrequency: "weekly" as const,
      lastModified: new Date(video.uploadDate || now)
    }));

  const productionRoutes = productionSeoPages.map(page => ({ path: productionPagePath(page), priority: 0.8, changeFrequency: "monthly" as const }));

  const managedBlogRoutes = (await getPublishedBlogPosts()).map(post => ({ path: "/blog/" + post.slug, priority: 0.78, changeFrequency: "monthly" as const, lastModified: post.updatedAt || post.publishedAt! }));
  const configuredPaths = new Set(configuredServicePages.map(page=>`/${page.slug}`));
  const infoPaths = new Set(infoRoutes.map(route=>route.path));
  const categoryRoutes=Object.values(categoryPublicPaths).filter(path=>!path.startsWith("/products/")?(!configuredPaths.has(path)||!excludedServicePaths.has(path)):infoPaths.has(path)).map(path=>({path,priority:0.85,changeFrequency:"monthly" as const}));
  const trCategoryRoutes=Object.keys(turkishCategoryProfiles).filter(id=>categoryRoutes.some(route=>route.path===categoryPublicPaths[id])).map(id=>({path:turkishCategoryPath(id)!,priority:0.78,changeFrequency:"monthly" as const}));
  const globalRoutes=Object.keys(globalCategoryProfiles).filter(id=>categoryRoutes.some(route=>route.path===categoryPublicPaths[id])).flatMap(id=>globalCategoryLocales.map(locale=>({path:globalCategoryPath(id,locale)!,priority:0.78,changeFrequency:"monthly" as const}))); 
  const routes = [...marketCategoryProfiles.filter(p=>categoryRoutes.some(route=>route.path===categoryPublicPaths[p.id])).map(p=>({path:"/"+p.locale+"/"+p.slug,priority:0.78,changeFrequency:"monthly" as const})),...localizedServiceProfiles.filter(p=>!("enPath" in p)||configuredServicePages.some(page=>page.slug===p.enSlug&&(page.status??"published")==="published"&&page.includeInSitemap!==false)).flatMap(p=>{return Object.entries(localizedServiceAlternates(p)).filter(([tag])=>tag!=="en-US").map(([,path])=>({path,priority:0.8,changeFrequency:"monthly" as const}));}),...categoryRoutes, ...trCategoryRoutes, ...globalRoutes, ...managedBlogRoutes, ...productionRoutes, ...publicRoutes, ...localizedEuropeRoutes, ...serviceRoutes, ...phaseOneFeatureRoutes, ...showcaseVideoRoutes, ...alternativeRoutes, ...blogGuideRoutes, ...freeToolRoutes, ...infoRoutes] as Array<{ path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly"; lastModified?: string | Date }>;

  const retiredPaths = new Set(retiredCategoryIds.flatMap(id=>Object.values(categoryLanguagePaths(id))));
  // Keep legacy/legal aliases and redirect-only entry points reachable, but index only canonical destinations.
  const nonCanonicalPaths = new Set(["/terms-of-service","/privacy-policy","/refund","/ai-ecommerce-builder",...Object.keys(comparisonAliases).map(slug=>"/alternatives/"+slug)]);
  const eligible = routes.filter((route, index, all) => !nonCanonicalPaths.has(route.path) && !retiredPaths.has(route.path) && !excludedServicePaths.has(route.path) && !privateRoutePrefixes.some((prefix) => route.path.startsWith(prefix)) && all.findIndex(item => item.path === route.path) === index);
  const eligiblePaths = new Set(eligible.map(route => route.path));
  const languageAlternates = new Map<string, Record<string, string>>();
  for(const locale of hubLocales)languageAlternates.set(hubPath(locale),hubLanguages);
  if(eligiblePaths.has("/pricing")&&eligiblePaths.has("/tr/pricing")){const prices={"en-US":baseUrl+"/pricing","tr-TR":baseUrl+"/tr/pricing","x-default":baseUrl+"/pricing"};languageAlternates.set("/pricing",prices);languageAlternates.set("/tr/pricing",prices);}
  for(const slug of publishedComparisonSlugs()){const paths=comparisonAlternates(slug);if(!paths||!Object.values(paths).every(path=>eligiblePaths.has(path)))continue;const alternates=Object.fromEntries(Object.entries(paths).map(([tag,path])=>[tag,baseUrl+path]));for(const path of Object.values(paths))languageAlternates.set(path,alternates);}
  for(const slug of guideSlugs){const paths=guideAlternates(slug)!;if(!Object.values(paths).every(path=>eligiblePaths.has(path)))continue;const alternates=Object.fromEntries(Object.entries(paths).map(([tag,path])=>[tag,baseUrl+path]));for(const path of Object.values(paths))languageAlternates.set(path,alternates);}
  if(Object.values(etsySellerPaths).every(path=>eligiblePaths.has(path))){const languages=Object.fromEntries(Object.entries(etsySellerAlternates).map(([tag,path])=>[tag,baseUrl+path]));for(const path of Object.values(etsySellerPaths))languageAlternates.set(path,languages);}
  // Publish only existing first-party artwork on eligible canonical category pages.
  const categoryImages = new Map<string,string[]>();
  const imageLocales = {"en-US":"en","tr-TR":"tr","de-DE":"de","fr-FR":"fr","zh-Hans":"zh"} as const;
  for (const id of Object.keys(categoryPublicPaths)) {
    const paths = categoryLanguagePaths(id);
    for (const [tag, locale] of Object.entries(imageLocales)) {
      const path = paths[tag];
      if (!path || !eligiblePaths.has(path)) continue;
      const hero = localizedCategoryArt(id,locale);
      const gallery = id==="website" ? localizedWebsiteConcepts(locale) : [];
      const images = [...new Set([...(hero?[hero.src]:[]),...gallery.map(x=>x.src)])];
      if (images.length) categoryImages.set(path,images.map(src=>baseUrl+src));
    }
  }
  for (const id of Object.keys(categoryPublicPaths)) {
    const paths = categoryLanguagePaths(id);
    if (!Object.values(paths).every(path => eligiblePaths.has(path))) continue;
    const languages = Object.fromEntries(Object.entries(paths).map(([tag, path]) => [tag, baseUrl + path]));
    for (const path of Object.values(paths)) languageAlternates.set(path, languages);
  }
  for(const profile of localizedServiceProfiles){const paths=localizedServiceAlternates(profile);if(!Object.values(paths).every(path=>eligiblePaths.has(path)))continue;const languages=Object.fromEntries(Object.entries(paths).map(([tag,path])=>[tag,baseUrl+path]));for(const path of Object.values(paths))languageAlternates.set(path,languages);}
  const modelRoutes:MetadataRoute.Sitemap=modelLocales.flatMap(locale=>[undefined,...publicModels.map(m=>m.id)].map(id=>({url:baseUrl+modelPath(locale,id),changeFrequency:"monthly" as const,priority:.75,alternates:{languages:Object.fromEntries(Object.entries(modelAlternates(id)).map(([tag,path])=>[tag,baseUrl+path]))}})));
  const languages = Object.fromEntries(Object.entries(businessLanguageLinks).map(([key,path])=>[key,baseUrl+path]));
  const businessRoutes = businessLocales.map(locale=>({url:baseUrl+businessPath(locale),alternates:{languages},priority:0.85}));
  return [...sectorLocales.flatMap(locale=>slugs.map(sector=>({url:baseUrl+sectorPath(locale,sector),alternates:{languages:sectorLanguages(sector)},priority:.7,changeFrequency:"monthly" as const}))),...stagingLocales.map(l=>({url:baseUrl+stagingPath(l),alternates:{languages:stagingLanguages},images:[...spaceExampleIds.map(id=>spaceExample(l,id)),...roomExampleIds.map(id=>roomExample(l,id))].flatMap(example=>[baseUrl+example.before,baseUrl+example.after]),priority:.8})),...businessRoutes,...expansionLocales.flatMap(locale=>(["business","space"] as const).map(category=>({url:baseUrl+expansionPath(locale,category),alternates:{languages:category==="business"?languages:stagingLanguages},priority:.75,changeFrequency:"monthly" as const}))),...eligible.map((route) => ({
      url: `${baseUrl}${route.path}`,
      ...(route.lastModified?{lastModified:route.lastModified}:{}),
      changeFrequency: route.changeFrequency,
      priority: route.priority,
      ...(categoryImages.has(route.path)?{images:categoryImages.get(route.path)!}:{}),
      ...(languageAlternates.has(route.path) ? {alternates: {languages: languageAlternates.get(route.path)!}} : {}),
      ...(videoEntries.get(route.path)?{videos:[{title:videoEntries.get(route.path)!.name,description:videoEntries.get(route.path)!.description,thumbnail_loc:videoEntries.get(route.path)!.thumbnailUrl,content_loc:videoEntries.get(route.path)!.contentUrl,publication_date:videoEntries.get(route.path)!.uploadDate}]}:{})
    })),...modelRoutes];
}

