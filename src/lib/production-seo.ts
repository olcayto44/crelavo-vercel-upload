import {localizedCategoryArt} from "./category-localized-art";
import type { Metadata } from "next";
import { productionOfferTerms, productionPagePath, type ProductionSeoPage } from "./production-seo-pages";

export function productionSiteUrl() {
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_APP_URL || "https://www.crelavo.com").origin;
    return origin === "https://crelavo.com" ? "https://www.crelavo.com" : origin;
  } catch { return "https://www.crelavo.com"; }
}

export function productionMetadata(page: ProductionSeoPage): Metadata {
  const url = productionSiteUrl() + productionPagePath(page);
  const art=localizedCategoryArt(page.category,"en");
  return {
    title: { absolute: page.title }, description: page.description,
    alternates: { canonical: url }, robots: { index: true, follow: true, googleBot:{index:true,follow:true,"max-image-preview":"large"} },
    openGraph: { title: page.title, description: page.description, url,
      type: page.section === "blog" ? "article" : "website", locale: "en_US", siteName: "Crelavo",
      ...(art?{images:[{url:productionSiteUrl()+art.src,alt:art.alt}]}:{}) },
    twitter: { card: "summary_large_image", title: page.title, description: page.description,
      ...(art?{images:[productionSiteUrl()+art.src]}:{}) }
  };
}

export function productionStructuredData(page: ProductionSeoPage) {
  const site = productionSiteUrl();
  const url = site + productionPagePath(page);
  const applicationId = site + "/#production-software";
  const art=localizedCategoryArt(page.category,"en");
  const sectionName = page.section === "blog" ? "Guides" : page.section === "tools" ? "Tools" : "Alternatives";
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "SoftwareApplication", "@id": applicationId, name: "Crelavo", url: site,
        operatingSystem: "Web", applicationCategory: "BusinessApplication",
        description: "Enterprise-grade AI video generator for e-commerce, AI movies, episodic AI series, AI music videos, and specialized talking avatars that automates URL-to-video creative workflows.",
        offers: { "@type": "Offer", price: "9.99", priceCurrency: "USD", url: site + "/pricing", description: productionOfferTerms,
          priceSpecification: { "@type": "UnitPriceSpecification", price: "9.99", priceCurrency: "USD", unitText: "month" } }
      },
      { "@type": "BreadcrumbList", "@id": url + "#breadcrumbs", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: site },
        { "@type": "ListItem", position: 2, name: sectionName, item: site + "/" + page.section },
        { "@type": "ListItem", position: 3, name: page.label, item: url }
      ] },
      { "@type": "WebPage", "@id": url + "#webpage", url, name: page.title, description: page.description,
        inLanguage: "en", about: { "@id": applicationId }, breadcrumb: { "@id": url + "#breadcrumbs" }, ...(art?{primaryImageOfPage:{"@id":url+"#primaryimage"}}:{}) },
      ...(art?[{"@type":"ImageObject","@id":url+"#primaryimage",contentUrl:site+art.src,description:art.alt}]:[]),
      ...(page.section === "blog" ? [{ "@type": "Article", "@id": url + "#article", headline: page.h1,
        description: page.description, mainEntityOfPage: { "@id": url + "#webpage" },
        author: { "@type": "Organization", name: "Crelavo", url: site }, publisher: { "@type": "Organization", name: "Crelavo", url: site },
        ...(art?{image:site+art.src}:{}), inLanguage: "en" }] : []),
      { "@type": "FAQPage", "@id": url + "#faq", mainEntity: page.faq.map(item => ({
        "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer }
      })) }
    ]
  };
}

// Escape the HTML parser boundary, not just JSON string boundaries.
export function serializeProductionJsonLd(value: unknown) { return JSON.stringify(value).replace(/</g, "\\u003c"); }
