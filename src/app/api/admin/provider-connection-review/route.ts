import {reviewWebsiteModelAccess,websiteReleaseFlags} from "@/lib/website-release-review";
import {requireAdminPermission} from "@/lib/admin-guard";
import {checkOrdinaryProviders} from "@/lib/provider-readonly-audit";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
let running=false,lastRun=0;
export async function POST(request:Request){
 const access=await requireAdminPermission(request,"owner");if(!access.ok)return access.response;
 if(request.headers.get("origin")!==new URL(request.url).origin)return reply({error:"INVALID_ORIGIN"},403);
 if(running||Date.now()-lastRun<15000)return reply({error:"REVIEW_RATE_LIMIT"},429);
 running=true;lastRun=Date.now();
 try{return reply({environment:process.env.VERCEL_ENV??"unknown",rows:await checkOrdinaryProviders(process.env),website:{flags:websiteReleaseFlags(process.env),models:await reviewWebsiteModelAccess(process.env)},generationStarted:false,customerCreditsChanged:false});}
 catch{return reply({error:"REVIEW_UNAVAILABLE"},503)}
 finally{running=false;}
}
