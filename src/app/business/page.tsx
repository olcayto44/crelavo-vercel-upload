import { Header } from "@/components/Header";
import { BusinessPlans } from "@/components/BusinessPlans";
import { businessCheckoutLinks } from "@/lib/business-checkout";
import { businessTitle } from "@/lib/b2b-package-mail";
import { isSupportedLanguage } from "@/lib/i18n";

export const metadata = { title: businessTitle, alternates: { canonical: "/business" } };

export default async function BusinessPage({ searchParams }: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang } = await searchParams;
  const locale = typeof lang === "string" && isSupportedLanguage(lang) ? lang : "en";
  return <>
    <Header languageOverride={locale === "tr" ? "tr" : undefined} />
    <main><BusinessPlans locale={locale} checkoutLinks={businessCheckoutLinks()} /></main>
  </>;
}
