import {BusinessLanding, businessMetadata} from "@/components/BusinessLanding";

export const metadata = businessMetadata("fr");
export default function Page() {
  return <BusinessLanding locale="fr" />;
}
