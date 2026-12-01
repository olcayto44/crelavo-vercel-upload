import Link from "next/link";
import {BusinessHeldQueue} from "@/components/BusinessHeldQueue";
import {BusinessProductCatalog} from "@/components/BusinessProductCatalog";
import {BusinessImageQuoteCard} from "@/components/BusinessImageQuoteCard";
import {BusinessFreeAnalysis} from "@/components/BusinessFreeAnalysis";
import {BusinessCampaignStudio} from "@/components/BusinessCampaignStudio";
import {BusinessBrandWorkspace} from "@/components/BusinessBrandWorkspace";
import {BusinessVideoHistory} from "@/components/BusinessVideoHistory";
import {BusinessVideoQuoteCard} from "@/components/BusinessVideoQuoteCard";
import {BusinessAllowanceCard} from "@/components/BusinessAllowanceCard";
import {CustomerPage} from "@/components/CustomerDashboard";
import {publicBusinessConfig} from "@/lib/business-sales-config";
export default async function Page(){
 const config=await publicBusinessConfig();
 return <CustomerPage active="/dashboard/business" title="Business Creative Studio" description="Manage campaign briefs and compare creative service options separately from Studio credits.">
 <BusinessAllowanceCard/><BusinessVideoQuoteCard/><BusinessHeldQueue/><BusinessVideoHistory/><BusinessBrandWorkspace/><BusinessProductCatalog/><BusinessImageQuoteCard/><BusinessFreeAnalysis/><BusinessCampaignStudio/><section className="card"><h2>Campaign proposals</h2><div className="cr-customer-actions"><Link className="btn" href="/contact?business=1">Request a creative proposal</Link><Link className="btn secondary" href="/ecommerce-creative-packages">View Business services</Link></div></section>
 <section className="card"><h2>Proposed monthly creative allowances</h2><p>These are package descriptions, not an account balance or purchased entitlement.</p><div className="cr-customer-metrics">{config.packages.map(p=><div key={p.id}><h3>{p.name}</h3><strong>USD {p.price.toFixed(2)} / month</strong><p>{p.images} images · {p.videos} videos</p><p>{p.minSeconds}–{p.maxSeconds}s per video · up to {p.videos*p.maxSeconds}s total</p><p>{p.brands} brands · {p.ambassadors} characters · {p.revisions} revision rounds</p><Link className="btn secondary" href={"/contact?business=1&creativePackage="+p.id+"&billing=monthly"}>Request quote</Link></div>)}</div></section>
 <section className="card"><h2>Existing Studio tools</h2><p>These tools use their existing separate workflows. Opening them does not consume or activate a Creative subscription.</p><div className="cr-customer-actions"><Link className="btn secondary" href="/dashboard/studio/video">Video Studio</Link><Link className="btn secondary" href="/dashboard/studio/image">Image Studio</Link><Link className="btn secondary" href="/dashboard/studio-elements">Reference library</Link><Link className="btn secondary" href="/dashboard/productions">My productions</Link></div></section>
 </CustomerPage>
}
