import {timingSafeEqual} from "node:crypto";
import {researchDay} from "@/lib/b2b-calendar";
import {runSpaceResearch} from "@/lib/b2b-space-research-worker";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"",want="Bearer "+secret;
 if(!secret||secret.length<24||Buffer.byteLength(want)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(want),Buffer.from(actual)))return Response.json({ok:false},{status:401});
 const origins=new Set(["https://www.crelavo.com","https://crelavo.com"]);for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL])if(host&&/^[a-z0-9.-]+\.vercel\.app$/i.test(host))origins.add("https://"+host.toLowerCase());
 if(process.env.VERCEL_ENV!=="production"||!origins.has(new URL(req.url).origin))return Response.json({ok:false},{status:403});
 try{
  const r=await runSpaceResearch(researchDay());
  return Response.json(r,{status:r.ok?200:r.status,headers:{"Cache-Control":"private, no-store"}});
 }catch{return Response.json({ok:false},{status:503});}
}
