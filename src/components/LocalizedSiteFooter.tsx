import { SiteFooter } from "@/components/SiteFooter";

type FooterLocale = "de" | "fr" | "tr";

export function LocalizedSiteFooter({ locale }: { locale: FooterLocale }) {
  return <SiteFooter locale={locale==="tr"?"tr":"en"} />;
}
