import {BusinessLanding, businessMetadata} from "@/components/BusinessLanding";

export const metadata = businessMetadata("de");
export default function Page() {
  return <BusinessLanding locale="de" />;
}
