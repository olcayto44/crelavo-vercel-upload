import {timingSafeEqual} from "node:crypto";
import {runBudgetedSeo} from "@/lib/seo-budgeted-research";
import {runEtsyDemand} from "@/lib/seo-etsy-demand";
import {runRecoverySeo} from "@/lib/seo-budgeted-recovery";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=300;
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"";
 const want="Bearer "+secret;
 if(!secret||secret.length<24||Buffer.byteLength(want)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(want),Buffer.from(actual)))return Response.json({ok:false},{status:401});
 const origins=new Set(["https://www.crelavo.com","https://crelavo.com"]);for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL])if(host&&/^[a-z0-9.-]+\.vercel\.app$/i.test(host))origins.add("https://"+host.toLowerCase());
 if(process.env.VERCEL_ENV!=="production"||!origins.has(new URL(req.url).origin))return Response.json({ok:false},{status:403});
 try{await runBudgetedSeo();await runRecoverySeo();await runEtsyDemand();return Response.json({ok:true},{headers:{"Cache-Control":"private, no-store"}});}catch{console.warn("budgeted_seo_unconfirmed");return Response.json({ok:false},{status:503});}
}
