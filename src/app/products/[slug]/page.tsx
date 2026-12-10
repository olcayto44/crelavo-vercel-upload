import {SeoIntentGuide} from "@/components/SeoIntentGuide";
import type { Metadata } from "next";
import {localizedServiceByEnSlug,localizedServiceAlternates} from "@/lib/localized-service-profiles";
import Link from "next/link";
import {CategoryDetailPage} from "@/components/CategoryDetailPage";
import {categoryDetailMeta} from "@/lib/category-detail-meta";
import { notFound } from "next/navigation";
import { footerInfoPageMap, footerInfoPages } from "@/lib/footer-info-pages";
import { CampaignWorkspaceBody } from "@/components/CampaignWorkspaceBody";
import { InnerMobileNav } from "@/components/InnerMobileNav";
import {categoryForPublicPath,categoryWorkspace} from "@/lib/category-public-routes";

// Distinguish the project-brief pages from the principal category landing pages.
const productBriefTitles:Record<string,string>={"ai-video-generator":"AI Video Production Brief","campaign-calendar":"Campaign Calendar Project Brief","community-showcase":"Community Showcase Project Guide"};

export function generateStaticParams() {
  return footerInfoPages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = footerInfoPageMap.get(slug);
  if (!page) return {};
  const canonical = `/products/${page.slug}`;
  const categoryId=categoryForPublicPath(canonical);if(categoryId)return categoryDetailMeta(categoryId);
  const seoTitle = `${productBriefTitles[slug] ?? page.title} | Crelavo`;
  return {
    title: seoTitle,
    description: page.summary,
    alternates: { canonical, ...(localizedServiceByEnSlug(slug)?{languages:localizedServiceAlternates(localizedServiceByEnSlug(slug)!)}:{}) },
    openGraph: {
      title: seoTitle,
      description: page.summary,
      url: canonical,
      type: "website"
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: page.summary
    },
    robots: { index: true, follow: true }
  };
}

export default async function FooterInfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = footerInfoPageMap.get(slug);
  if (!page) notFound();

  const categoryId=categoryForPublicPath("/products/"+slug);
  if(categoryId)return <CategoryDetailPage id={categoryId}/>;
  if (slug === "text-to-campaign") return <><InnerMobileNav /><CampaignWorkspaceBody /></>;

  return (
    <>
      <InnerMobileNav />
      <main className="container section product-detail-page">
      <section className="production-hero-card admin-overview-hero">
        <nav aria-label="Breadcrumb" style={{fontSize:12,marginBottom:12}}><Link href="/">Home</Link> / <Link href="/categories">Categories</Link> / {page.title}</nav>
        {localizedServiceByEnSlug(slug)&&<><Link href={"/tr/"+localizedServiceByEnSlug(slug)!.slug} hrefLang="tr-TR" lang="tr">Türkçe</Link>{localizedServiceAlternates(localizedServiceByEnSlug(slug)!).ar&&<Link href={localizedServiceAlternates(localizedServiceByEnSlug(slug)!).ar!} hrefLang="ar" lang="ar">العربية</Link>}{localizedServiceAlternates(localizedServiceByEnSlug(slug)!)["zh-Hans"]&&<Link href={localizedServiceAlternates(localizedServiceByEnSlug(slug)!)["zh-Hans"]!} hrefLang="zh-Hans" lang="zh-Hans">简体中文</Link>}</>}
        <span className="badge">{page.badge}</span>
        <h1>{page.title}</h1>
        <p>{page.summary}</p>
        {categoryId&&<p>Start with a category-specific brief and plan. Automated production and final delivery depend on the supported tools, confirmed scope and approval.</p>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
          <Link className="btn" href={categoryId?categoryWorkspace(categoryId):page.primaryCtaHref}>{categoryId?"Start category project":page.primaryCtaLabel}</Link>
          {page.secondaryCtaHref && page.secondaryCtaLabel ? <Link className="btn secondary" href={page.secondaryCtaHref}>{page.secondaryCtaLabel}</Link> : null}
          <Link className="btn secondary" href="/tools">All tools</Link>
        </div>
      </section>

      <section className="admin-info-grid" style={{ marginTop: 18 }}>
        <div><span>Group</span><strong>{page.group}</strong><small>Crelavo production area</small></div>
        <div><span>Best for</span><strong>{page.bestFor}</strong><small>Recommended use case</small></div>
        <div><span>Input</span><strong>{page.input}</strong><small>What the user should provide</small></div>
        <div><span>Output</span><strong>{page.output}</strong><small>What Crelavo prepares</small></div>
      </section>

      <section className="card admin-wide-card" style={{ marginTop: 18 }}>
        <span className="badge">How it works</span>
        <h2>From selection to production</h2>
        <div className="plan-feature-groups">
          {page.steps.map((step, index) => (
            <div key={step}>
              <b>{index + 1}. {step}</b>
              <small>Continue when ready and Crelavo will route the request to the right workspace flow.</small>
            </div>
          ))}
        </div>
      </section>

      <SeoIntentGuide path={"/products/"+slug}/>
      {slug==="ai-product-photography"&&<section className="card admin-wide-card" style={{marginTop:18}}><h2>Keep product visuals accurate</h2><p>Catalog images need clear product shape and color; lifestyle ads need a credible setting. Specify details that must be preserved and compare each result with the real product before publication. Do not imply features or included accessories that are not present.</p><h2>Product photography questions</h2><h3>Can AI replace the background?</h3><p>Describe the desired background and lighting in the image brief. Reference handling and available editing options depend on the selected model.</p><h3>Can I use AI product photos in a marketplace?</h3><p>Check the current listing requirements, image rights and product accuracy. Crelavo does not guarantee marketplace approval or perfect product identity.</p><h3>How are production costs determined?</h3><p>Review the model, supported output and credits in Studio before authorizing production.</p><p><Link href="/products/image">AI image generator</Link> · <Link href="/ai-virtual-model-studio">Virtual model studio</Link> · <Link href="/ai-product-video-generator">Product video planning</Link></p></section>}
      <section className="card admin-wide-card" style={{ marginTop: 18 }}>
        <span className="badge">Example uses</span>
        <h2>What users can do here</h2>
          <div className="admin-category-grid">
            {page.examples.map((item) => (
              <Link className="card admin-category-card" href={categoryId?categoryWorkspace(categoryId):`/dashboard/assistant-workspace?idea=${encodeURIComponent(item)}&mode=project`} key={item}>
                <span className="badge">{page.label}</span>
                <h3>{item}</h3>
                <p>Use this example as the starting brief.</p>
              </Link>
            ))}
          </div>
      </section>
      </main>
    </>
  );
}
