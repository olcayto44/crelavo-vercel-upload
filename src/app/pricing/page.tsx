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
      <InnerMobileNav /><main className="cr-public-page"><PricingPageBody /><section className="container section"><h2>Managed creative services for businesses</h2><p>Our creative team prepares product images and advertising videos. Separate from Studio credit packages; request a quote.</p><Link className="btn" href="/ecommerce-creative-packages">Compare Business packages</Link></section></main></>;
}