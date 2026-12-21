import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {getResearchAutomation,dailySelection,researchDay} from "@/lib/b2b-scheduled-research";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
async function auth(req:Request){const a=await requireAdminPermission(req,"owner");return a.ok&&a.context.source==="env-session";}
export async function GET(req:Request){
 if(!await auth(req))return reply({error:"Admin access required."},403);
 try{const settings=await getResearchAutomation(),next=dailySelection(researchDay(new Date(Date.now()+86400000)));return reply({...settings,cronConfigured:Boolean(process.env.CRON_SECRET&&process.env.CRON_SECRET.trim().length>=24),schedule:"09:00 Europe/Istanbul",next:{market:next.market.label,sector:next.sector.label},dailyLimit:next.limit,sendingEnabled:false});}catch{return reply({error:"Automation database unavailable."},503);}
}
export async function POST(req:Request){
 if(!await auth(req)||process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Owner access required."},403);
 let data:unknown;try{const raw=await req.text();if(raw.length>512)return reply({error:"Request too large."},413);data=JSON.parse(raw)}catch{return reply({error:"Invalid request."},400);}
 const b=data as {enabled?:unknown;confirmDailyProviderCost?:unknown}|null;
 if(!b||typeof b.enabled!=="boolean"||(b.enabled&&b.confirmDailyProviderCost!==true))return reply({error:"Explicit daily provider cost confirmation required."},400);
 if(b.enabled&&(!process.env.CRON_SECRET||process.env.CRON_SECRET.trim().length<24))return reply({error:"Cron authorization not configured."},503);
 try{const r=await supabaseAdmin().from("b2b_research_automation").update({enabled:b.enabled,updated_at:new Date().toISOString()}).eq("id",1).select("enabled").single();
 if(r.error||!r.data)return reply({error:"Automation settings not saved."},503);return reply({enabled:r.data.enabled});}catch{return reply({error:"Automation unavailable."},503);}
}
