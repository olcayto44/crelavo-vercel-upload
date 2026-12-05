import Link from "next/link";
import {CustomerPage} from "@/components/CustomerDashboard";
import {BusinessAllowanceCard} from "@/components/BusinessAllowanceCard";
import {BusinessManagedCheckout} from "@/components/BusinessManagedCheckout";
import {BusinessManagedOrders} from "@/components/BusinessManagedOrders";
import {businessWhopPlans,type BusinessWhopKey} from "@/lib/business-whop-plans";
import {publicBusinessConfig,businessBudget} from "@/lib/business-sales-config";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{creativePackage?:string;billing?:string}>}){
 const query=await searchParams;const selected=businessWhopPlans[(query.creativePackage+"_"+query.billing) as BusinessWhopKey]?.planId??"";
 const config=await publicBusinessConfig();
 return <CustomerPage active="/dashboard/business" title="Business creative services" description="Our team produces your creative content and delivers it privately. Separate from Studio credits.">
 <BusinessAllowanceCard/><BusinessManagedCheckout preferredPlanId={selected} plans={config.packages.flatMap(p=>(["monthly","annual"] as const).map(b=>({id:businessWhopPlans[(p.id+"_"+b) as BusinessWhopKey].planId,name:p.name,billing:b,totalUSD:businessBudget(p,b,config.annualDiscount).totalUSD})))}/><BusinessManagedOrders/>
 <section className="card"><h2>Creative service packages</h2><Link className="btn" href="/ecommerce-creative-packages">Compare packages</Link> <Link className="btn secondary" href="/contact?business=1">Contact our team</Link></section></CustomerPage>
}
