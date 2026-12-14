import {B2bInboxPanel} from "@/components/B2bInboxPanel";
import {AdminShell} from "@/components/AdminShell";
import {B2bSalesPanel} from "@/components/B2bSalesPanel";
import {B2bAutomationPanel} from "@/components/B2bAutomationPanel";
import {B2bResearchPanel} from "@/components/B2bResearchPanel";
export const dynamic="force-dynamic";
export default function B2bGrowth(){return <AdminShell title="B2B Marketing & Growth" description="Firma araştırması, kurumsal teklifler ve izinli müşteri kazanımı"><B2bAutomationPanel/><B2bResearchPanel/><B2bSalesPanel/><B2bInboxPanel/></AdminShell>;}
