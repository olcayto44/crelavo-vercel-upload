import {BusinessLanding, businessMetadata} from "@/components/BusinessLanding";
import {isSupportedLanguage} from "@/lib/i18n";

type Props = {searchParams: Promise<{lang?: string}>};
async function language({searchParams}: Props) {
  const {lang} = await searchParams;
  return typeof lang === "string" && isSupportedLanguage(lang) ? lang : "en";
}
export async function generateMetadata(props: Props) {
  return businessMetadata(await language(props));
}
export default async function BusinessPage(props: Props) {
  return <BusinessLanding locale={await language(props)} />;
}
