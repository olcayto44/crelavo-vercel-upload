import {requireAdminPermission} from "@/lib/admin-guard";
import {seoMarketById,seoSeeds} from "@/lib/seo-market-research";
import {parseMarketDemand} from "@/lib/seo-market-demand";
import {getKeywordVolume} from "@/lib/providers/dataforseo";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const schema=z.strictObject({market:z.string().min(2).max(12),language:z.string().min(2).max(8),cluster:z.string().min(1).max(40),confirmProviderCost:z.literal(true)});
export async function POST(req:Request){
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Production owner session required."},403);
 const access=await requireAdminPermission(req,"owner");if(!access.ok)return access.response;
 if(access.context.source!=="env-session")return reply({error:"Owner browser session required."},403);
 const limit=rateLimit({key:"seo-market-demand:"+access.context.email,limit:3,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const reader=req.body?.getReader();if(!reader)return reply({error:"Invalid request."},400);let n=0;const chunks:Uint8Array[]=[];
 try{for(;;){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>2048){await reader.cancel();return reply({error:"Request too large."},413)}chunks.push(x.value)}}finally{reader.releaseLock()}
 let raw:unknown;try{raw=JSON.parse(Buffer.concat(chunks).toString("utf8"))}catch{return reply({error:"Invalid request."},400)}
 const parsed=schema.safeParse(raw);if(!parsed.success)return reply({error:"Market and explicit provider cost confirmation required."},400);
 const {market,language,cluster}=parsed.data,m=seoMarketById(market);
 if(!m||!Array.from(m.languages as readonly string[]).includes(language))return reply({error:"Unsupported market/language."},400);
 if(m.engine!=="google"||m.locationNeedsVerification)return reply({error:"This market requires separate engine/location verification; no request sent."},409);
 if(!["tr","en","de","fr","es","pt","ar","hi","zh"].includes(language))return reply({error:"Unsupported language."},400);
 // Use known Google Ads location names. Omit language filter because it can suppress real demand;
 // the keyword text is still selected in the requested language. Don't combine overlapping geographies.
 const keywords=seoSeeds(language,cluster);if(!keywords.length||keywords.length>150)return reply({error:"No valid keywords."},400);
 try{
  const data=await getKeywordVolume({keywords,locationName:m.locationName,allLanguages:true});
  return reply({ok:true,market:m.id,keywordLanguage:language,languageFilter:"all",...parseMarketDemand(data,keywords,language,m.locationName)});
 }catch{return reply({error:"Provider data unavailable or incomplete. Check balance/credentials before any retry."},502)}
}
