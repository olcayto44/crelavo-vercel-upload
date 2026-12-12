import {parseLegacySeoMeasurement} from "@/lib/seo-legacy-measurement";
import {requireAdminPermission} from "@/lib/admin-guard";
import {seoMarketById,seoSeeds} from "@/lib/seo-market-research";
import {parseMarketDemand} from "@/lib/seo-market-demand";
import {getKeywordVolume} from "@/lib/providers/dataforseo";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const selection=z.strictObject({market:z.string().min(2).max(12),language:z.string().min(2).max(8),cluster:z.string().min(1).max(40)});
const schema=selection.extend({confirmProviderCost:z.literal(true)});
function cacheKey(market:string,language:string,cluster:string,location:string,keywords:string[]){
 return "seo_market_demand_v1:"+createHash("sha256").update(JSON.stringify([market,language,cluster,location,keywords])).digest("hex");
}
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com")return reply({error:"Production owner session required."},403);
 const access=await requireAdminPermission(req,"owner");if(!access.ok)return access.response;
 if(access.context.source!=="env-session")return reply({error:"Owner browser session required."},403);
 const limit=rateLimit({key:"seo-market-cache:"+access.context.email,limit:20,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const parsed=selection.safeParse(Object.fromEntries(new URL(req.url).searchParams));if(!parsed.success)return reply({error:"Invalid selection."},400);
 const {market,language,cluster}=parsed.data,m=seoMarketById(market);
 if(!m||!Array.from(m.languages as readonly string[]).includes(language)||m.engine!=="google"||m.locationNeedsVerification)return reply({error:"Unsupported market/language."},400);
 if(cluster==="legacy"){
  if(!((market==="TR"&&language==="tr")||(market==="US"&&language==="en")))return reply({ok:true,found:false});
  try{
   const r=await supabaseAdmin().from("admin_keyword_research").select("market,state,keywords,result").eq("market",market).eq("state","complete").order("updated_at",{ascending:false}).limit(1).maybeSingle();
   if(r.error)return reply({error:"Historical measurement unavailable."},503);
   if(!r.data)return reply({ok:true,found:false});
   return reply({ok:true,found:true,...parseLegacySeoMeasurement(r.data,market,language)});
  }catch{return reply({error:"Historical measurement unavailable."},503);}
 }
 const keywords=seoSeeds(language,cluster);if(!keywords.length||keywords.length>150)return reply({error:"No valid keywords."},400);
 try{
  const db=supabaseAdmin();let r=await db.from("platform_configs").select("value").eq("key",cacheKey(market,language,cluster,m.locationName,keywords)).maybeSingle();
  if(!r.error&&!r.data&&cluster!=="all"){
   const all=seoSeeds(language,"all"),parent=await db.from("platform_configs").select("value").eq("key",cacheKey(market,language,"all",m.locationName,all)).maybeSingle();
   if(parent.error)return reply({error:"Saved measurement unavailable."},503);
   const v=parent.data?.value;if(v&&v.market===market&&v.keywordLanguage===language&&v.requested===all.length&&Array.isArray(v.rows)&&v.rows.length===all.length&&all.every(k=>v.rows.filter((row:{keyword?:string})=>row?.keyword===k).length===1)){
    const rows=v.rows.filter((row:{keyword:string})=>keywords.includes(row.keyword));r={...r,data:{value:{...v,rows,requested:keywords.length,measured:rows.filter((row:{monthlySearches?:number|null})=>typeof row.monthlySearches==="number").length,providerCostUsd:null,derivedFromAll:true}}};
   }
  }
  if(r.error)return reply({error:"Saved measurement unavailable."},503);
  if(!r.data)return reply({ok:true,found:false});
  const v=r.data.value as Record<string,unknown>|null;
  if(!v||v.market!==market||v.keywordLanguage!==language||v.requested!==keywords.length||v.source!=="DataForSEO Google Ads search volume"||typeof v.checkedAt!=="string"||!Number.isFinite(Date.parse(v.checkedAt))||Date.parse(v.checkedAt)>Date.now()||!Array.isArray(v.rows)||v.rows.length!==keywords.length)return reply({error:"Saved measurement unavailable."},503);
  const actual=v.rows.map(x=>x?.keyword);
  if(new Set(actual).size!==keywords.length||keywords.some(k=>!actual.includes(k)))return reply({error:"Saved measurement unavailable."},503);
  return reply({...v,ok:true,found:true,fromCache:true,cacheSaved:true});
 }catch{return reply({error:"Saved measurement unavailable."},503);}
}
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
  const report={market:m.id,keywordLanguage:language,languageFilter:"all",...parseMarketDemand(data,keywords,language,m.locationName)};
  // A storage failure must not turn a successful paid provider response into a retryable error.
  let cacheSaved=false;try{const saved=await supabaseAdmin().from("platform_configs").upsert({key:cacheKey(market,language,cluster,m.locationName,keywords),value:report,description:"Owner-only verified SEO market measurement",updated_at:new Date().toISOString()},{onConflict:"key"});cacheSaved=!saved.error;}catch{/* report remains downloadable */}
  return reply({ok:true,...report,fromCache:false,cacheSaved});
 }catch{return reply({error:"Provider data unavailable or incomplete. Check balance/credentials before any retry."},502)}
}
