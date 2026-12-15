import {importBusinessResearchReport} from "@/lib/b2b-sales-import";
import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {qualifyBusinessResearch,b2bMarkets,b2bSectors} from "@/lib/b2b-research";
import {runBusinessResearch,researchDay} from "@/lib/b2b-scheduled-research";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function owner(req:Request){const access=await requireAdminPermission(req,"owner");if(!access.ok)return access.response;if(access.context.source!=="env-session")return reply({error:"Owner browser session required"},403);return null;}
const day=researchDay;
export async function GET(req:Request){
 const denied=await owner(req);if(denied)return denied;
 try{
 const selected=new URL(req.url).searchParams.get("day");
 const db=supabaseAdmin();
 const {data,error}=await db.from("b2b_research_runs").select("research_day,market,sector,requested,status,created_at").order("research_day",{ascending:false}).limit(30);
 if(error)return reply({error:"Research database not ready."},503);
 // Keep 30 report dates, but only transfer one full report per request.
 const target=data.find(row=>row.research_day===selected)??data[0];
 const runs=[...data];
 let previous:string[]=[];
 if(target){
   const report=await db.from("b2b_research_runs").select("result").eq("research_day",target.research_day).single();
   if(report.error)throw report.error;
   Object.assign(target,report.data);
   if(new URL(req.url).searchParams.has("history")){
     const older=data.filter(row=>row.research_day<target.research_day&&row.status==="completed");
     const keys=new Set<string>();
     for(let i=0;i<older.length;i+=4){
       const batch=await db.from("b2b_research_runs").select("sector,result").in("research_day",older.slice(i,i+4).map(row=>row.research_day));
       if(batch.error)throw batch.error;
       for(const row of batch.data)for(const c of qualifyBusinessResearch(row.result?.rows??[],row.sector).companies)keys.add(c.key);
     }
     previous=qualifyBusinessResearch(report.data.result?.rows??[],target.sector).companies.map(c=>c.key).filter(k=>keys.has(k));
   }
 }
 return reply({runs,previous,dailyLimit:1000,day:day(),sendingEnabled:false});
 }catch{return reply({error:"Research database unavailable."},503);}
}
export async function POST(req:Request){
 const denied=await owner(req);if(denied)return denied;
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Production owner session required."},403);
 const raw=await req.text();if(raw.length>2048)return reply({error:"Request too large"},413);
 let input:Record<string,unknown>;try{input=JSON.parse(raw)}catch{return reply({error:"Invalid request"},400)}
 if(!input||input.confirmProviderCost!==true)return reply({error:"Explicit provider cost confirmation required."},400);
 const market=b2bMarkets.find(m=>m.id===input.market),sector=b2bSectors.find(s=>s.id===input.sector),limit=input.limit;
 if(!market||!sector||(limit!==25&&limit!==250&&limit!==1000))return reply({error:"Unsupported research selection."},400);
 try{const today=day(),r=await runBusinessResearch({market:market.id,sector:sector.id,limit,day:today});
 if(!r.ok)return reply({error:r.error},r.status);
 const crm=await importBusinessResearchReport(today).catch(()=>({ok:false}));
 return reply({result:r.result,crmImported:crm.ok,sendingEnabled:false});}catch{return reply({error:"Research unavailable."},503);}
}
