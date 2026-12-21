import {analyzeCompany} from "@/lib/b2b-run-analysis";
import {supabaseAdmin} from "@/lib/supabase";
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

 console.info('crm_analysis_started'); const db=supabaseAdmin();
 const next=await db.rpc("b2b_next_company");
 if(next.error)throw next.error;
 if(!next.data)return Response.json({empty:true});
 const r=await analyzeCompany({company:next.data});
 console.info("crm_analysis_status",r.status);return Response.json({analyzed:r.ok,status:r.status},{status:r.status===429?200:r.status});
 }catch{console.error("crm_analysis_error");return Response.json({ok:false},{status:503})}
}