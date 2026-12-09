import {requireAdminPermission} from "@/lib/admin-guard";
import {readSearchConsole} from "@/lib/seo-search-console";
import {seoMarkets} from "@/lib/seo-market-research";
import {rateLimit,rateLimitResponse} from "@/lib/security";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Production owner session required."},403);
 const access=await requireAdminPermission(req,"owner");if(!access.ok)return access.response;if(access.context.source!=="env-session")return reply({error:"Owner browser session required."},403);
 const limit=rateLimit({key:"seo-gsc:"+access.context.email,limit:3,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const reader=req.body?.getReader();if(!reader)return reply({error:"Invalid request."},400);let n=0;const chunks:Uint8Array[]=[];try{for(;;){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>256){await reader.cancel();return reply({error:"Request too large."},413)}chunks.push(x.value)}}finally{reader.releaseLock()}
 let data:unknown;try{data=JSON.parse(Buffer.concat(chunks).toString("utf8"))}catch{return reply({error:"Invalid request."},400)}if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).length!==1||!("market" in data)||typeof data.market!=="string")return reply({error:"Invalid market."},400);
 const market=seoMarkets.find(m=>m.id===data.market&&m.scope==="country");if(data.market!=="all"&&!market)return reply({error:"Country scope only; Dubai requires separate city data."},400);
 try{return reply({ok:true,...await readSearchConsole(market?.gscCountry??null)})}catch(e){const code=e instanceof Error&&/^(?:gsc_http_\d{3}|oauth_http_\d{3}|crelavo_property_not_authorized|not_configured|invalid_configuration)$/.test(e.message)?e.message:"gsc_unavailable";return reply({error:code},502)}
}
