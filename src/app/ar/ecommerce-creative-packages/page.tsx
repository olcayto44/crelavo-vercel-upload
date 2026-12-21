import {BusinessLanding, businessMetadata} from "@/components/BusinessLanding";

export const metadata = businessMetadata("ar");
export default function Page() {
  return <BusinessLanding locale="ar" />;
}
