import {BusinessLanding, businessMetadata} from "@/components/BusinessLanding";

export const metadata = businessMetadata("es");
export default function Page() {
  return <BusinessLanding locale="es" />;
}
