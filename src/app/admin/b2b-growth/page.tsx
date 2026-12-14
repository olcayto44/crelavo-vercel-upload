import {B2bInboxPanel} from "@/components/B2bInboxPanel";
import {AdminShell} from "@/components/AdminShell";
import {B2bSalesPanel} from "@/components/B2bSalesPanel";
import {B2bAutomationPanel} from "@/components/B2bAutomationPanel";
import {B2bResearchPanel} from "@/components/B2bResearchPanel";
export const dynamic="force-dynamic";
export default function B2bGrowth(){return <AdminShell title="B2B Marketing & Growth" description="Firma araştırması, kurumsal teklifler ve izinli müşteri kazanımı"><nav aria-label="B2B hızlı erişim" style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:16}}><a className="btn" href="#business-inbox">Kurumsal e-postalar</a><a className="btn secondary" href="#sales-workspace">Firmalar ve satış</a><a className="btn secondary" href="#business-research">Firma araştırması</a></nav><B2bInboxPanel/><B2bSalesPanel/><div id="business-research"><B2bAutomationPanel/><B2bResearchPanel/></div></AdminShell>;}
