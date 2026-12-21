import {BusinessLanding, businessMetadata} from "@/components/BusinessLanding";

export const metadata = businessMetadata("zh");
export default function Page() {
  return <BusinessLanding locale="zh" />;
}
