import {timingSafeEqual} from "node:crypto";
import {dailySelection,researchDay,runBusinessResearch,getResearchAutomation} from "@/lib/b2b-scheduled-research";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"",want="Bearer "+secret;
 if(!secret||secret.length<24||Buffer.byteLength(want)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(want),Buffer.from(actual)))return Response.json({ok:false},{status:401});
 const origins=new Set(["https://www.crelavo.com","https://crelavo.com"]);for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL])if(host&&/^[a-z0-9.-]+\.vercel\.app$/i.test(host))origins.add("https://"+host.toLowerCase());
 if(process.env.VERCEL_ENV!=="production"||!origins.has(new URL(req.url).origin))return Response.json({ok:false},{status:403});
 // One 250-record research request, no email dispatch. Existing manual run uses the same daily DB key.
 try{const settings=await getResearchAutomation();if(!settings.enabled)return Response.json({ok:true,skipped:"disabled"});
 const day=researchDay(),s=dailySelection(day),r=await runBusinessResearch({day,market:s.market.id,sector:s.sector.id,limit:s.limit});
 return Response.json(r.ok?{ok:true,records:r.result.rows.length}:r.status===409?{ok:true,skipped:"already_reserved"}:{ok:false},{status:r.ok||r.status===409?200:r.status,headers:{"Cache-Control":"private, no-store"}});
 }catch{return Response.json({ok:false},{status:503});}
}
