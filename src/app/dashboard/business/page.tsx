import {BusinessManagedOrders} from "@/components/BusinessManagedOrders";
import {BusinessManagedCheckout} from "@/components/BusinessManagedCheckout";
import {businessWhopPlans, type BusinessWhopKey} from "@/lib/business-whop-plans";
import {creativePackages,creativeBudget} from "@/lib/ecommerce-creative-packages";
import {manualServiceEnabled} from "@/lib/business-manual-service";
import {redirect} from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata = {robots:{index:false,follow:false}};

export default function BusinessOrders() {
  if (!manualServiceEnabled()) redirect("/business");
  const plans = creativePackages.flatMap(pack=>
    (["monthly","annual"] as const).map(billing=>({
      id:businessWhopPlans[(pack.id+"_"+billing) as BusinessWhopKey].planId,
      name:pack.name, billing, totalUSD:creativeBudget(pack,billing).totalUSD
    })));
  return <main className="container section">
    <h1>Crelavo Business</h1>
    <BusinessManagedCheckout plans={plans}/>
    <BusinessManagedOrders/>
  </main>;
}
