import Link from "next/link";
import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { InnerMobileNav } from "@/components/InnerMobileNav";
import { PricingPageBody } from "@/components/PricingPageBody";
import { getConfiguredSiteContentConfig } from "@/lib/site-content-loader";

export const metadata: Metadata = { title: "Crelavo Pricing", description: "Pricing for production, live sales and intelligence.", alternates: { canonical: "/pricing" } };

export default async function PricingPage() {
  const siteContent = await getConfiguredSiteContentConfig();
  return <><Header navLinks={siteContent.navLinks} />
      <InnerMobileNav /><main className="cr-public-page"><PricingPageBody /><section className="container section" style={{marginBlock:32}}><span className="badge">For Business</span><h2>Monthly and annual creative packages</h2><p>Compare proposed product image and video ad quantities, brand content and custom agency options. Request a quote without activating a subscription.</p><Link className="btn" href="/ecommerce-creative-packages#creative-pricing">Compare business packages</Link></section></main></>;
}