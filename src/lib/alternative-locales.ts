import { turkishAlternativeDrafts } from "./alternative-pages-tr";
import { germanFrenchAlternativeDrafts } from "./alternative-pages-de-fr";
import { spanishChineseArabicAlternativeDrafts } from "./alternative-pages-es-zh-ar";

export const alternativeLocales = ["tr","de","fr","es","zh","ar"] as const;
export type AlternativeLocale = typeof alternativeLocales[number];
type Slug = keyof typeof turkishAlternativeDrafts;
export const alternativeLocalizedSlugs = Object.keys(turkishAlternativeDrafts) as Slug[];
export function getLocalizedAlternative(locale: string, slug: string) {
  if (!alternativeLocales.includes(locale as AlternativeLocale) || !Object.prototype.hasOwnProperty.call(turkishAlternativeDrafts, slug)) return undefined;
  const key = slug as Slug;
  const base = turkishAlternativeDrafts[key];
  const copy = locale === "tr" ? base : locale === "de" || locale === "fr" ? germanFrenchAlternativeDrafts[key][locale] : spanishChineseArabicAlternativeDrafts[key][locale as "es"|"zh"|"ar"];
  return { name: base.name, space: base.space, focus: copy.focus, guide: copy.guide };
}
export function localizedAlternativePath(locale: string, slug: string) {
  return locale === "en" ? "/alternatives/"+slug : "/"+locale+"/alternatives/"+slug;
}
// Only reviewed, complete translations may be indexed or advertised in hreflang.
const approvedTranslations: ReadonlySet<string> = new Set<string>();
export function localizedAlternativeApproved(locale: string, slug: string) {
  return approvedTranslations.has(locale+"/"+slug);
}
