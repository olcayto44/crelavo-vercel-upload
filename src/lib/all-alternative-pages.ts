import { alternativePages as legacyPages, alternativeHubKeywords } from "./alternative-pages";
import type { AlternativePage } from "./alternative-pages";
import { categoryComparisonPages, categoryComparisonSources } from "./category-comparison-pages";

export { alternativeHubKeywords, categoryComparisonSources };
export const alternativePages = [...legacyPages,...categoryComparisonPages.filter(page=>!legacyPages.some(existing=>existing.slug===page.slug))];
export function getAlternativePage(slug:string){return alternativePages.find(page=>page.slug===slug);}
export function getRelatedAlternativePages(page:AlternativePage){return page.relatedSlugs.map(getAlternativePage).filter((item):item is AlternativePage=>Boolean(item));}
