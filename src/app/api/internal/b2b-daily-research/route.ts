import {timingSafeEqual} from "node:crypto";
import {importBusinessResearchReport} from "@/lib/b2b-sales-import";
import {dailySelection,researchDay,runBusinessResearch,getResearchAutomation} from "@/lib/b2b-scheduled-research";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"",want="Bearer "+secret;
 if(!secret||secret.length<24||Buffer.byteLength(want)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(want),Buffer.from(actual)))return Response.json({ok:false},{status:401});
 const origins=new Set(["https://www.crelavo.com","https://crelavo.com"]);for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL])if(host&&/^[a-z0-9.-]+\.vercel\.app$/i.test(host))origins.add("https://"+host.toLowerCase());
 if(process.env.VERCEL_ENV!=="production"||!origins.has(new URL(req.url).origin))return Response.json({ok:false},{status:403});
 // One 1000-record research request, no email dispatch. Existing manual run uses the same daily DB key.
 try{const settings=await getResearchAutomation();if(!settings.enabled)return Response.json({ok:true,skipped:"disabled"});
 const day=researchDay(),s=dailySelection(day),r=await runBusinessResearch({day,market:s.market.id,sector:s.sector.id,limit:s.limit});
 if(r.ok||r.status===409){
 // Import only saved, completed research. Duplicate reservations do not repeat provider calls or overwrite CRM records.
 const crm=await importBusinessResearchReport(day);
 if(!crm.ok&&crm.status!==404)return Response.json({ok:false,researchSaved:r.ok,crmImported:false},{status:503});
 return Response.json({ok:true,...(r.ok?{records:r.result.rows.length,requested:r.result.requested}:{skipped:"already_reserved"}),crmImported:crm.ok,added:crm.ok?crm.added:0},{headers:{"Cache-Control":"private, no-store"}});
 }
 return Response.json({ok:false},{status:r.status,headers:{"Cache-Control":"private, no-store"}});
 }catch{return Response.json({ok:false},{status:503});}
}
