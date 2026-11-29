import Link from "next/link";
import {CustomerPage,CustomerText} from "@/components/CustomerDashboard";
import {CreditBalanceCard} from "@/components/CreditBalanceCard";
export default function DashboardCreditsPage(){return <CustomerPage active="/dashboard/credits" title="Your credits" description="Review your balance before buying more credits."><CreditBalanceCard/><div className="cr-customer-actions" style={{marginTop:20}}><Link className="btn secondary" href="/dashboard/studio"><CustomerText text="Return to Studio"/></Link></div></CustomerPage>}
