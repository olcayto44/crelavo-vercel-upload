import {BusinessLanding, businessMetadata} from "@/components/BusinessLanding";

export const metadata = businessMetadata("tr");
export default function Page() {
  return <BusinessLanding locale="tr" />;
}
