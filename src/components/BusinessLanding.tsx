import {businessCheckoutLinks} from "@/lib/business-checkout";
import type { Metadata } from "next";
import { Header } from "./Header";
import { BusinessPlans } from "./BusinessPlans";
import { BusinessServiceOverview } from "./BusinessServiceOverview";
import { businessCopy, businessLanguageLinks, businessPath, type BusinessLocale } from "@/lib/business-locales";
import { manualServiceEnabled } from "@/lib/business-manual-service";

export function businessMetadata(locale: BusinessLocale): Metadata {
  const {title, description} = businessCopy[locale];
  const url = businessPath(locale);
  return {
    title, description,
    alternates: {canonical: url, languages: businessLanguageLinks},
    openGraph: {title, description, url, type: "website"}
  };
}

export function BusinessLanding({locale}: {locale: BusinessLocale}) {
  return <>
    <Header languageOverride={locale} />
    <main lang={locale} dir={locale==="ar" ? "rtl" : "ltr"}>
      <BusinessPlans locale={locale} checkoutLinks={businessCheckoutLinks()} />
      <div className="container">
        <BusinessServiceOverview locale={locale}/>
        {manualServiceEnabled() && <a className="btn" href="/dashboard/business">Crelavo Business · {businessCopy[locale].title}</a>}
      </div>
    </main>
  </>;
}
