import Link from "next/link";
import {CustomerPage,CustomerText} from "@/components/CustomerDashboard";
import {CreditBalanceCard} from "@/components/CreditBalanceCard";
export default function DashboardCreditsPage(){return <CustomerPage active="/dashboard/credits" title="Your credits" description="Review your balance before buying more credits."><CreditBalanceCard/><div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:20}}><Link className="btn" href="/pricing"><CustomerText text="Buy credits or choose a plan"/></Link><Link className="btn secondary" href="/dashboard/billing"><CustomerText text="Manage billing"/></Link><Link className="btn secondary" href="/dashboard/studio"><CustomerText text="Return to Studio"/></Link></div></CustomerPage>}
