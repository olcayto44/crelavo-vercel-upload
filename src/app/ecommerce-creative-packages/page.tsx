import {BusinessLanding, businessMetadata} from "@/components/BusinessLanding";

export const metadata = businessMetadata("en");
export default function Page() {
  return <BusinessLanding locale="en" />;
}
