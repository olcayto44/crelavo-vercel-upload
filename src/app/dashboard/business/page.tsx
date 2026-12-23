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
    <section aria-label="Compare creative plans" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,240px),1fr))",gap:16}}>
    {creativePackages.map(p=><article className="card" key={p.id}><h2>{p.name}</h2>
    <p>{p.images} images · {p.videos} videos ({p.minSeconds}–{p.maxSeconds}s) per month</p>
    <p>Brands: {p.brands} · AI characters: {p.ambassadors} · Revision rounds: {p.revisions}</p>
    {plans.filter(x=>x.name===p.name).map(x=><p key={x.id}><a href={"/dashboard/business?plan="+x.id+"#checkout"}>{x.billing} · USD {x.totalUSD.toFixed(2)}</a></p>)}</article>)}
    </section><p>Prices before applicable tax. Select a price to review the subscription.</p>
    <div id="checkout" style={{scrollMarginTop:100}}><BusinessManagedCheckout plans={plans}/></div>
    <BusinessManagedOrders/>
  </main>;
}
