import {marketGuideSlugForCompetitor,marketGuide} from "@/lib/market-comparison-guides";
import {getDecisionGuide,guideSlugs} from "@/lib/decision-guides";
import {DecisionGuide,decisionGuideMetadata} from "@/components/DecisionGuide";
import {workflowCopy,workflowPeers} from "@/lib/comparison-workflows";
import {workflowDestination} from "@/lib/comparison-workflow-routes";
import {priorityComparison} from "@/lib/priority-comparisons";
import {comparisonAlternates} from "@/lib/localized-category-comparisons";
import { ProductionSeoPage } from "@/components/ProductionSeoPage";
import { getProductionSeoPage, productionSeoPages } from "@/lib/production-seo-pages";
import { productionMetadata } from "@/lib/production-seo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { alternativePages, getAlternativePage, getRelatedAlternativePages, categoryComparisonSources } from "@/lib/all-alternative-pages";
import { getConfiguredSiteContentConfig } from "@/lib/site-content-loader";

const siteUrl = "https://www.crelavo.com";

// Alternative pages read configurable site content at request time. Keep them dynamic so a slow content source cannot block the entire Vercel production build.
export const dynamic = "force-dynamic";


function AlternativeStructuredData({ page }: { page: NonNullable<ReturnType<typeof getAlternativePage>> }) {
  const url = `${siteUrl}/alternatives/${page.slug}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumbs`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Alternatives", item: `${siteUrl}/alternatives` },
          { "@type": "ListItem", position: 3, name: page.title, item: url }
        ]
      },
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: page.metaTitle,
        description: page.metaDescription,
        about: { "@id": `${url}#software-comparison` },
        breadcrumb: { "@id": `${url}#breadcrumbs` },
        primaryImageOfPage: `${siteUrl}/showcase/ai-production-studio.webp`,
        inLanguage: "en-US"
      },
      {
        "@type": "Organization",
        "@id": `${url}#software-comparison`,
        name: "Crelavo",
        url: siteUrl,
        description: page.crelavoFit
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        mainEntity: page.faq.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer }
        }))
      }
    ]
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g,"\\u003c") }} />;
}

export function generateStaticParams() {
  return [...new Set([...guideSlugs,...alternativePages.map(page => page.slug), ...productionSeoPages.filter(page => page.section === "alternatives").map(page => page.slug)])].map(slug => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if(getDecisionGuide("en",slug))return decisionGuideMetadata("en",slug);
  const productionPage = getProductionSeoPage("alternatives", slug);
  if (productionPage) {
    const metadata=productionMetadata(productionPage),languages=comparisonAlternates(slug);
    return languages?{...metadata,alternates:{...metadata.alternates,languages}}:metadata;
  }
  const page = getAlternativePage(slug);
  if (!page) return {};

  const localAlternates=comparisonAlternates(page.slug);
  return {
    title: page.metaTitle,
    description: page.metaDescription,
    keywords: [page.primaryKeyword, ...page.secondaryKeywords],
    alternates: { canonical: `${siteUrl}/alternatives/${page.slug}`, ...(localAlternates?{languages:localAlternates}:{}) },
    openGraph: {
      title: page.metaTitle,
      description: page.metaDescription,
      url: `${siteUrl}/alternatives/${page.slug}`,
      type: "website"
    },
    twitter: {
      card: "summary_large_image",
      title: page.metaTitle,
      description: page.metaDescription
    },
    robots: { index: true, follow: true }
  };
}

function ProductGeneratorsListicle({ page, navLinks }: { page: NonNullable<ReturnType<typeof getAlternativePage>>; navLinks: Awaited<ReturnType<typeof getConfiguredSiteContentConfig>>["navLinks"] }) {
  return <><AlternativeStructuredData page={page} /><Header navLinks={navLinks} /><main className="container section service-page-detail"><section className="production-hero-card admin-overview-hero service-hero-card"><span className="badge">Best AI product video generators</span><h1>{page.h1}</h1><p>{page.summary}</p><p>Short answer: pick the tool for the job, then stop collecting subscriptions.</p><div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}><Link className="btn" href="/pricing">Review Crelavo pricing</Link><Link className="btn secondary" href="/dashboard/create">Start a focused brief</Link><Link className="btn secondary" href="/alternatives">All alternatives</Link></div></section><article className="card admin-wide-card service-seo-article" style={{ marginTop: 18 }}>{page.h2Sections.map((section) => <section key={section.title} style={{ marginBottom: 24 }}><h2>{section.title}</h2>{section.body.split("\\n\\n").map((paragraph, index) => <p key={index} style={{ whiteSpace: "pre-line", marginBottom: 12 }}>{paragraph}</p>)}</section>)}<section><h2>Quick comparison</h2><div style={{ overflowX: "auto" }}><table className="admin-table"><thead><tr><th>Tool</th><th>Best for</th><th>Workflow / plan to check</th></tr></thead><tbody>{page.comparison.map((row) => <tr key={row.feature}><td>{row.feature}</td><td>{row.crelavo}</td><td>{row.competitor}</td></tr>)}</tbody></table></div></section></article><section className="card admin-wide-card" style={{ marginTop: 18 }}><span className="badge">FAQ</span><h2>FAQ</h2><div className="admin-category-grid">{page.faq.map((item) => <div className="card admin-category-card" key={item.question}><h3>{item.question}</h3><p>{item.answer}</p></div>)}</div></section><section className="card admin-wide-card" style={{ marginTop: 18 }}><span className="badge">Related pages</span><div className="plan-feature-groups"><Link href="/alternatives/creatify-alternative"><b>Crelavo vs Creatify</b></Link><Link href="/alternatives/runway-alternative"><b>Crelavo vs Runway</b></Link><Link href="/alternatives/heygen-alternative"><b>Crelavo vs HeyGen</b></Link><Link href="/alternatives/synthesia-alternative"><b>Crelavo vs Synthesia</b></Link><Link href="/pricing"><b>Crelavo pricing</b></Link></div></section></main></>;
}
export default async function AlternativeDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if(getDecisionGuide("en",slug))return <DecisionGuide locale="en" slug={slug}/>;
  const productionPage = getProductionSeoPage("alternatives", slug);
  if (productionPage) return <ProductionSeoPage page={productionPage} languageLinks={comparisonAlternates(slug)} />;
  const [siteContent, page] = await Promise.all([getConfiguredSiteContentConfig(), Promise.resolve(getAlternativePage(slug))]);
  if (!page) notFound();
  const workflow=workflowCopy("en",page.slug),destination=workflowDestination("en",page.slug);
  const peers=workflowPeers(page.slug);
  const related = peers.length?peers.map(getAlternativePage).filter((item):item is NonNullable<typeof item>=>Boolean(item)).slice(0,5):getRelatedAlternativePages(page);
  const isSpace = page.category === "AI space design";
  const isBusiness = page.category === "Business creative services";
  const priority = priorityComparison(page.slug);
  const marketSlug=marketGuideSlugForCompetitor(page.slug),market=marketSlug?marketGuide("en",marketSlug):undefined;
  const officialSource = priority?.source ?? categoryComparisonSources[page.slug];
  if (page.slug === "best-ai-product-video-generators") return <ProductGeneratorsListicle page={page} navLinks={siteContent.navLinks} />;

  return (
    <>
      <AlternativeStructuredData page={page} />
      <Header navLinks={siteContent.navLinks} />
      <main className="container section service-page-detail">
        <section className="production-hero-card admin-overview-hero service-hero-card">
          <span className="badge">{page.category}</span>
          <h1>{page.h1}</h1>
          <p>{page.summary}</p>
          <p className="section-lead">
            Compare the source material, target audience, production workflow, available credits and export needs before choosing a tool.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
            <Link className="btn" href={destination?.path??(isSpace ? "/ai-space-design" : isBusiness ? "/business" : "/dashboard/assistant-workspace")}>{workflow?.label??(isSpace ? "Explore space design preview" : isBusiness ? "Compare Business packages" : "Start a Crelavo request")}</Link>
            <Link className="btn secondary" href="/alternatives">All alternatives</Link>
            {Object.entries(comparisonAlternates(page.slug)??{}).filter(([locale])=>locale!=="en"&&locale!=="x-default").map(([locale,path])=><Link key={locale} className="btn secondary" href={path} hrefLang={locale} lang={locale}>{({tr:"Türkçe",de:"Deutsch",fr:"Français",es:"Español",zh:"中文",ar:"العربية",nl:"Nederlands",it:"Italiano",el:"Ελληνικά",ro:"Română",az:"Azərbaycanca"} as Record<string,string>)[locale]??locale}</Link>)}
            {!workflow&&<Link className="btn secondary" href={isSpace ? "/ai-space-design/preview" : "/categories/campaign"}>{isSpace ? "Open preview" : "Campaign category"}</Link>}
          </div>
        </section>

        <section className="card admin-wide-card" style={{ marginTop: 18 }}>
          <h2>{priority?"Who should choose which?":"Key differences at a glance"}</h2>
          {priority&&<p><strong>{page.competitor}:</strong> {page.competitorFit}</p>}
          <p>{priority&&<strong>Crelavo: </strong>}{page.crelavoFit}</p>{workflow&&<p>{workflow.fit} {workflow.cost}</p>}
          <p style={{ color: "var(--muted)" }}>Review the current product and pricing pages before making a purchase. Models, credits and delivery scope may change.</p>
        </section>

        <section className="admin-info-grid service-info-grid" style={{ marginTop: 18 }}>
          <div><span>Compared with</span><strong>{page.competitor}</strong><small>{page.competitorFit}</small></div>
          <div><span>Crelavo fit</span><strong>{isSpace ? "Design preview" : "Creative workflows"}</strong><small>{page.crelavoFit}</small></div>
          <div><span>Best for</span><strong>{page.bestFor}</strong></div>
        </section>

        <article className="card admin-wide-card service-seo-article" style={{ marginTop: 18 }}>
          {officialSource && <p>Product scope reviewed on 27 December 2026: <a href={officialSource} rel="noopener noreferrer">{page.competitor} official product information</a>. Terms and availability may change.</p>}
          {page.h2Sections.filter(section=>!/SEO|programmatic SEO|high-intent keywords/i.test(section.title+" "+section.body)).map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
              <div className="admin-category-grid">
                {section.bullets.map((item) => (
                  <div className="card admin-category-card" key={item}>
                    <h3>{item}</h3>
                    
                  </div>
                ))}
              </div>
            </section>
          ))}
        </article>

        <section className="card admin-wide-card" style={{ marginTop: 18 }}>
          <span className="badge">Comparison table</span>
          <h2>Crelavo vs {page.competitor}: feature comparison</h2>
          <p style={{ color: "var(--muted)" }}>This is a neutral workflow comparison, not a claim that one tool is best for every use case. Choose based on whether you need a self-serve tool or a managed production path with delivery context.</p>
          <div style={{ overflowX: "auto" }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th>Crelavo</th>
                  <th>{page.competitor}</th>
                </tr>
              </thead>
              <tbody>
                {priority&&<tr><th scope="row">Example plan price (USD)</th><td>{workflow?workflow.cost:isSpace?"Proposed Starter · $19/month; checkout not available":"Business Starter · $99/month (managed content package; check availability)"}</td><td>{priority.price?priority.plan+" · "+priority.price+"/month":"Current price not shown — check provider"} · <a href={priority.source} rel="noopener noreferrer">Official pricing</a></td></tr>}
                {page.comparison.map((row) => (
                  <tr key={row.feature}>
                    <td>{row.feature}</td>
                    <td>{row.crelavo}</td>
                    <td>{row.competitor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card admin-wide-card" style={{ marginTop: 18 }}>
          <span className="badge">Decision guide</span>
          <h2>When to choose Crelavo or {page.competitor}</h2>
          <div className="admin-info-grid">
            <div>
              <span>Choose Crelavo when</span>
              <strong>{isSpace ? "You want to explore furnishing concepts" : "You need creative planning"}</strong>
              <small>{page.crelavoFit}</small>
            </div>
            <div>
              <span>Choose {page.competitor} when</span>
              <strong>You need its core tool workflow</strong>
              <small>{page.competitorFit}</small>
            </div>
            <div>
              <span>Before deciding</span>
              <strong>Start with scope</strong>
              <small>List the output type, channel, deadline, assets, review needs and whether a self-serve editor is enough.</small>
            </div>
            <div>
              <span>Next action</span>
              <strong>Compare cost and delivery</strong>
              <small>Review credits, production scope and whether the output needs revisions, source files or launch-ready packaging.</small>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
            <Link className="btn" href={isSpace ? "/ai-space-design" : isBusiness ? "/business" : "/dashboard/create"}>{isSpace ? "Explore space design" : isBusiness ? "Review Business packages" : "Start a focused brief"}</Link>
            <Link className="btn secondary" href="/pricing">Review pricing and credits</Link>
            <Link className="btn secondary" href="/free-tools">Try free tools</Link>
            <Link className="btn secondary" href="/business">Business packages</Link>
            <Link className="btn secondary" href="/tools">Browse Crelavo tools</Link>
          </div>
        </section>

        <section className="card admin-wide-card service-category-links" style={{ marginTop: 18 }}>
          <span className="badge">Related tools</span>
          <h2>Continue from {page.title} into Crelavo production paths</h2>
          
          <div className="plan-feature-groups">
            <Link href="/alternatives"><b>All AI tool alternatives</b><small>Browse the full alternatives hub</small></Link>
            {isSpace && <Link href="/ai-space-design"><b>AI Space Design</b><small>Residential and commercial preview</small></Link>}
            {isBusiness && !workflow && <Link href="/business"><b>Business creative packages</b><small>Compare product imagery and video allowances</small></Link>}
            {workflow&&destination&&<Link href={destination.path}><b>{workflow.label}</b><small>{workflow.fit}</small></Link>}
            <Link href="/tools"><b>AI tools catalog</b><small>Video, website, ecommerce and brand production tools</small></Link>
            <Link href="/categories"><b>Production categories</b><small>All Crelavo category paths</small></Link>
            <Link href="/categories/campaign"><b>Ecommerce campaign category</b><small>Product videos, ad hooks and campaign assets</small></Link>
            <Link href="/ai-product-video-generator"><b>AI product video generator</b><small>Product video and social ad workflow</small></Link>
            <Link href="/shopify-product-link-to-ad-video"><b>Shopify product link to ad video</b><small>Shopify ecommerce campaign path</small></Link>
            <Link href="/amazon-product-ad-video"><b>Amazon product ad video</b><small>Marketplace product video path</small></Link>
            <Link href="/trendyol-product-video"><b>Trendyol product video</b><small>Regional ecommerce video path</small></Link>
            <Link href="/ai-website-builder"><b>AI website builder</b><small>Website and landing page production</small></Link>
            <Link href="/pricing"><b>Pricing and credits</b><small>Review package and delivery options</small></Link>
          </div>
        </section>

        <section className="card admin-wide-card" style={{ marginTop: 18 }}>
          <span className="badge">FAQ</span>
          <h2>{page.title} questions</h2>
          <div className="admin-category-grid">
            {page.faq.map((item) => (
              <div className="card admin-category-card" key={item.question}>
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </div>
            ))}
          </div>
        </section>

        {market&&<section className="card admin-wide-card" style={{marginTop:18}}><h2><Link href={"/alternatives/"+market.slug}>{market.title}</Link></h2><p>{market.body}</p></section>}
        {related.length ? (
          <section className="card admin-wide-card" style={{ marginTop: 18 }}>
            <span className="badge">Related alternatives</span>
            <h2>Compare more Crelavo alternatives</h2>
            <div className="plan-feature-groups">
              {related.map((item) => (
                <Link href={`/alternatives/${item.slug}`} key={item.slug}>
                  <b>{item.title}</b>
                  <small>{item.primaryKeyword}</small>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </>
  );
}

