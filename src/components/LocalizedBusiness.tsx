import Link from "next/link";
import {BusinessVideoGallery} from "@/components/BusinessVideoGallery";
import {selectBusinessExamples} from "@/lib/business-gallery";
import {getConfiguredShowcaseVideos} from "@/lib/showcase-video-config";
import {InnerMobileNav} from "@/components/InnerMobileNav";
import {Header} from "@/components/Header";
import {getConfiguredSiteContentConfig} from "@/lib/site-content-loader";
import {publicBusinessConfig,businessBudget} from "@/lib/business-sales-config";
import {businessCopy,businessPath,businessLanguageLinks,businessLocales,type BusinessLocale} from "@/lib/business-locales";
type Locale=Exclude<BusinessLocale,"en">;
const annualUnavailable={tr:"Premium yıllık ödeme planı henüz kullanılamıyor.",de:"Der Premium-Jahreszahlungsplan ist noch nicht verfügbar.",fr:"Le paiement annuel Premium n’est pas encore disponible.",zh:"Premium 年度付款方案暂不可用。"} as const;

export function localizedBusinessMetadata(locale:Locale){const t=businessCopy[locale];return {title:t.title,description:t.description,alternates:{canonical:businessPath(locale),languages:businessLanguageLinks},robots:{index:false,follow:true},openGraph:{title:t.title,description:t.description,url:businessPath(locale),type:"website" as const}}}
export async function LocalizedBusiness({locale,searchParams}:{locale:Locale;searchParams:Promise<{billing?:string|string[]}>}){
 const t=businessCopy[locale],billing=(await searchParams).billing==="annual"?"annual":"monthly";
 const [site,config,videos]=await Promise.all([getConfiguredSiteContentConfig(),publicBusinessConfig(),getConfiguredShowcaseVideos()]);
 const examples=selectBusinessExamples(videos,config);
 return <><Header navLinks={site.navLinks} languageOverride={locale}/><InnerMobileNav/><main className="container section cr-public-page" lang={locale==="zh"?"zh-Hans":locale} style={{maxWidth:1380}}>
 <nav className="button-nav" aria-label="Languages">{businessLocales.map(l=><Link className="btn secondary" key={l} href={businessPath(l)} hrefLang={l==="zh"?"zh-Hans":l} aria-current={l===locale?"page":undefined}>{l.toUpperCase()}</Link>)}</nav>
 <section style={{paddingBlock:"clamp(32px,5vw,64px)"}}><span className="badge">Crelavo AI Marketing Studio</span><h1>{t.headline}</h1><p>{t.lead}</p><p>{t.audience}</p><div className="button-nav"><Link className="btn" href="/contact?business=1">{t.quote}</Link>{examples.length>0&&<a className="btn secondary" href="#business-gallery">{t.portfolio}</a>}</div></section>
 <BusinessVideoGallery examples={examples} locale={locale}/>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:24}}>{t.sections.map(([h,p])=><section key={h} style={{borderTop:"1px solid var(--cr-line)",paddingBlock:16}}><h2>{h}</h2><p>{p}</p></section>)}</div>
 <section id="creative-pricing" style={{marginBlock:40,scrollMarginTop:90}}><h2>{t.pricing}</h2><nav className="button-nav"><Link className={billing==="monthly"?"btn":"btn secondary"} href="?billing=monthly#creative-pricing">{t.monthly}</Link><Link className={billing==="annual"?"btn":"btn secondary"} href="?billing=annual#creative-pricing">{t.annual} · {config.annualDiscount}% {t.discount}</Link></nav><div className="grid" style={{marginBlock:20}}>{config.packages.map(p=>{const budget=businessBudget(p.price,billing,config.annualDiscount);return <article className="card" key={p.id}><h3>{p.name}</h3><p style={{fontSize:28,fontWeight:700}}>${budget.monthlyUSD.toFixed(2)} / {t.month}</p><p>{t.total}: USD {budget.totalUSD.toFixed(2)}</p>{billing==="annual"&&p.id==="premium"&&<p>{annualUnavailable[locale]}</p>}<ul><li>{t.images}: {p.images}</li><li>{t.videos}: {p.videos}</li><li>{t.seconds}: {p.minSeconds}–{p.maxSeconds}</li><li>{t.brands}: {p.brands}</li><li>{t.avatars}: {p.ambassadors}</li><li>{t.revisions}: {p.revisions}</li></ul><Link className="btn" href={"/contact?business=1&creativePackage="+p.id+"&billing="+billing}>{t.quote}</Link></article>})}</div><p>{t.note}</p></section>
 <section><h2>{t.faq}</h2>{t.questions.map(([q,a])=><details key={q} style={{paddingBlock:14,borderBottom:"1px solid var(--cr-line)"}}><summary>{q}</summary><p>{a}</p></details>)}</section></main></>
}
