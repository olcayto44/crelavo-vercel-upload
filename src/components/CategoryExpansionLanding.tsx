import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { creativePackages, creativeBudget } from "@/lib/ecommerce-creative-packages";
import { expansionCopy, expansionLocales, expansionPath, type ExpansionLocale, type ExpansionCategory } from "@/lib/category-expansion-copy";
import { supportedLanguages } from "@/lib/i18n";
import {CategoryResearchGuide} from "./CategoryResearchGuide";
import { businessLanguageLinks,businessPath } from "@/lib/business-locales";
import { stagingPath,stagingLanguages } from "@/lib/staging-public";
import { resolveSpaceConfiguration, spaceStudioPreviewHref } from "@/lib/space-design-public-config";

export function expansionMetadata(locale: ExpansionLocale, category: ExpansionCategory): Metadata {
 const c = expansionCopy[locale];
 const title = (category === "business" ? c.business : c.space) + " | Crelavo";
 const description = category === "business" ? c.businessDesc : c.spaceDesc;
 const canonical = "https://www.crelavo.com" + expansionPath(locale, category);
 return { title, description, alternates: { canonical, languages: category==="business"?Object.fromEntries(Object.entries(businessLanguageLinks).map(([tag,path])=>[tag,"https://www.crelavo.com"+path])):stagingLanguages }, openGraph: { title, description, url: canonical, type: "website" } };
}
export function CategoryExpansionLanding({locale,category}:{locale:ExpansionLocale;category:ExpansionCategory}) {
 const c=expansionCopy[locale], business=category==="business";
 const sections=business?c.businessSections:c.spaceSections;
 const qa=business?c.bq:c.sq;
 const launch=business?businessPath("en"):spaceStudioPreviewHref("en",resolveSpaceConfiguration());
 const title=business?c.business:c.space;
 return <><Header languageOverride="en" hideLanguageLinks />
 <main lang={locale} className="container" style={{maxWidth:1050,paddingBlock:32}}>
 <nav aria-label={c.language} style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:24}}>{supportedLanguages.map(l=><a key={l.code} href={business?businessPath(l.code):stagingPath(l.code)} hrefLang={l.code} lang={l.code}>{l.label}</a>)}{expansionLocales.map(l=><a key={l} href={expansionPath(l,category)} hrefLang={l} lang={l} aria-current={locale===l?"page":undefined}>{expansionCopy[l].name}</a>)}</nav>
 <section className="card" style={{padding:24}}><h1>{title}</h1><p>{business?c.businessDesc:c.spaceDesc}</p><p>{business?c.businessIntro:c.spaceIntro}</p>{!business&&<p>{c.spaceStatus}</p>}<a className="btn" href={launch} hrefLang="en">{business?c.openBusiness:c.openSpace}</a></section>
 <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(235px,1fr))",gap:16,marginBlock:24}}>{sections.map(([heading,body])=><article key={heading} className="card" style={{padding:20}}><h2>{heading}</h2><p>{body}</p></article>)}</section>
 {business&&<section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(205px,1fr))",gap:16,marginBlock:24}}>{creativePackages.map(p=><article key={p.id} className="card" style={{padding:20}}><h2>{p.name}</h2><p><strong>USD {creativeBudget(p,"monthly").totalUSD.toFixed(2)}</strong> · {c.labels[0]}</p><p>USD {creativeBudget(p,"annual").totalUSD.toFixed(2)} · {c.labels[1]}</p><ul><li>{p.images} · {c.labels[2]}</li><li>{p.videos} · {c.labels[3]}</li><li>{p.brands} · {c.labels[4]}</li><li>{p.revisions} · {c.labels[5]}</li></ul></article>)}</section>}
 <section className="card" style={{padding:24,marginBlock:24}}><h2>{c.faq}</h2>{qa.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
 <CategoryResearchGuide locale={locale} category={category}/>
 <a className="btn secondary" href={launch} hrefLang="en">{business?c.openBusiness:c.openSpace}</a></main></>;
}
