import { alternativePages as legacyPages, alternativeHubKeywords } from "./alternative-pages";
import type { AlternativePage } from "./alternative-pages";
import { categoryComparisonPages, categoryComparisonSources as newCategorySources } from "./category-comparison-pages";

export { alternativeHubKeywords };
// Official competitor product links, including legacy comparisons.
export const categoryComparisonSources: Record<string,string> = {...newCategorySources,...{
  "creatify-alternative": "https://creatify.ai/",
  "arcads-alternative": "https://www.arcads.ai/",
  "topview-alternative": "https://www.topview.ai/guides/topview-official-guide",
  "adcreative-ai-alternative": "https://www.adcreative.ai/",
  "pippit-alternative": "https://www.pippit.ai/resource/help-center/about-pippit?lang=en",
  "photoroom-alternative": "https://www.photoroom.com/",
  "reimaginehome-alternative": "https://app.reimaginehome.ai/",
  "roomgpt-alternative": "https://www.roomgpt.io/",
  "interior-ai-alternative": "https://www.interiorai.com/?style=cottagecore",
  "virtual-staging-ai-alternative": "https://www.virtualstaging.ai/about",
  "collov-ai-alternative": "https://collov.ai/",
  "planner-5d-alternative": "https://planner5d.com/",
  "homestyler-alternative": "https://www.homestyler.com/en/about",
  "foyr-neo-alternative": "https://marketing.foyr.com/",
  "coohom-alternative": "https://www.e.coohom.com/",
  "decormatters-alternative": "https://decormatters.com/",
  "homedesigns-ai-alternative": "https://homedesigns.ai/about-us",
  "ai-room-planner-alternative": "https://airoomplanner.com/"
}};
export const alternativePages = [...legacyPages,...categoryComparisonPages.filter(page=>!legacyPages.some(existing=>existing.slug===page.slug))];
export function getAlternativePage(slug:string){return alternativePages.find(page=>page.slug===slug);}
export function getRelatedAlternativePages(page:AlternativePage){return page.relatedSlugs.map(getAlternativePage).filter((item):item is AlternativePage=>Boolean(item));}
