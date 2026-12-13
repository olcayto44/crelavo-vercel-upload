// Fixed one-shot Etsy keyword measurement requested for the TR/EN acquisition plan.
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {etsyResearchSeeds} from "@/lib/etsy-seller-campaign";
import {parseMarketDemand} from "@/lib/seo-market-demand";
import {requireProviderEnv} from "@/lib/providers/env";
export const etsyDemandBatch="seo_etsy_demand_20261213_v1";
export const etsyTaskCap=100000,etsyTotalCap=400000;
export const etsyDemandPlan=[
 {market:"TR",language:"tr",location:"Turkey"},
 {market:"US",language:"en",location:"United States"},
 {market:"GB",language:"en",location:"United Kingdom"},
 {market:"WORLD",language:"en",location:null}
] as const;
type Task=typeof etsyDemandPlan[number];
const sha=(v:string)=>createHash("sha256").update(v).digest("hex");
function object(x:unknown):Record<string,unknown>{return x&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:{}}
export function etsyProviderInput(t:Task){return {keywords:Array.from(etsyResearchSeeds[t.language]),...(t.location?{location_name:t.location}:{}),tag:etsyDemandBatch+":"+t.market}}
export function etsyProviderReceipt(raw:unknown,t:Task){
 const r=object(raw),a=Array.isArray(r.tasks)&&r.tasks.length===1?object(r.tasks[0]):{},d=object(a.data),cost=a.cost,top=r.cost;
 if(typeof cost!=="number"||!Number.isFinite(cost)||cost<0||typeof top!=="number"||Math.abs(top-cost)>1e-7)throw Error("etsy_cost_unverified");
 const actualMicroUsd=Math.round(cost*1000000);
 const location=t.location?d.location_name===t.location:!d.location_name&&!d.location_code&&!d.location_coordinate;
 const keys=Array.from(etsyResearchSeeds[t.language]);
 if(r.status_code!==20000||a.status_code!==20000||!location||d.tag!==etsyDemandBatch+":"+t.market||d.language_name||d.language_code||!Array.isArray(d.keywords)||d.keywords.length!==keys.length||!keys.every(k=>Array.isArray(d.keywords)&&d.keywords.includes(k))||typeof a.id!=="string"||actualMicroUsd>etsyTaskCap)throw Error("etsy_receipt_review");
 return {actualMicroUsd,taskId:a.id,report:{market:t.market,keywordLanguage:t.language,languageFilter:"all",...parseMarketDemand(raw,keys,t.language,t.location??undefined)}};
}
export async function runEtsyDemand(){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co")return;
 const db=supabaseAdmin(),cfg=await db.from("platform_configs").select("value").eq("key",etsyDemandBatch).maybeSingle(),v=cfg.data?.value;
 if(cfg.error||!v||v.enabled!==true||v.policy!=="etsy-fixed-four-market-v1"||v.maxMicroUSD!==etsyTotalCap||!(Date.parse(v.expiresAt)>Date.now()))return;
 const lock=await db.from("platform_configs").insert({key:etsyDemandBatch+":dispatch",value:{state:"claimed",maxMicroUSD:etsyTotalCap,claimedAt:new Date().toISOString()},description:"One requested Etsy keyword research batch, at most four calls, no retries"}).select("key").single();if(lock.error)return;
 let known=0,completed=0,attempted=0,unknown=0;
 for(const t of etsyDemandPlan){
  if(Date.parse(v.expiresAt)<=Date.now())break;
  const key=etsyDemandBatch+":"+t.market,claim=await db.from("platform_configs").insert({key,value:{state:"claimed",market:t.market,claimedAt:new Date().toISOString(),capMicroUSD:etsyTaskCap},description:"One Etsy market request; never automatically replay"}).select("key").single();if(claim.error)break;
  attempted++;
  let result:Record<string,unknown>={state:"unverified",market:t.market},stop=false,billed:number|null=null;
  try{
   const login=requireProviderEnv("dataForSeoLogin"),password=requireProviderEnv("dataForSeoPassword");
   const response=await fetch("https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live",{method:"POST",headers:{Authorization:"Basic "+Buffer.from(login+":"+password).toString("base64"),"Content-Type":"application/json"},body:JSON.stringify([etsyProviderInput(t)]),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(30000)});if(!response.ok||!response.body)throw Error("etsy_http");
   const reader=response.body.getReader(),parts:Uint8Array[]=[];let size=0;try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>2000000)throw Error("etsy_body_limit");parts.push(x.value)}}finally{await reader.cancel().catch(()=>{})}
   const raw=JSON.parse(Buffer.concat(parts).toString("utf8")),a=object(Array.isArray(raw?.tasks)&&raw.tasks.length===1?raw.tasks[0]:{});if(typeof a.cost==="number"&&Number.isFinite(a.cost)&&a.cost>=0&&typeof raw.cost==="number"&&Math.abs(raw.cost-a.cost)<1e-7)billed=Math.round(a.cost*1000000);
   const receipt=etsyProviderReceipt(raw,t);billed=receipt.actualMicroUsd;
   const cacheKey="seo_market_demand_v1:"+sha(JSON.stringify([t.market,t.language,"etsy",t.location??"Worldwide",Array.from(etsyResearchSeeds[t.language])]));
   const saved=await db.from("platform_configs").upsert({key:cacheKey,value:receipt.report,description:"Verified Etsy market keyword measurement",updated_at:new Date().toISOString()},{onConflict:"key"});if(saved.error)throw Error("etsy_cache");
   result={state:"complete",market:t.market,taskId:receipt.taskId,report:receipt.report};completed++;
  }catch{stop=true;}
  if(billed===null)unknown++;else known+=billed;
  const saved=await db.from("platform_configs").update({value:{...result,actualMicroUSD:billed,checkedAt:new Date().toISOString(),retryAllowed:false},updated_at:new Date().toISOString()}).eq("key",key).select("key").single();if(saved.error||stop||known>etsyTotalCap)break;
 }
 const state=completed===etsyDemandPlan.length?"complete":"partial";
 await db.from("platform_configs").update({value:{state,attempted,completed,actualKnownMicroUSD:known,unknownCostCount:unknown,checkedAt:new Date().toISOString(),retryAllowed:false}}).eq("key",etsyDemandBatch+":dispatch");
 await db.from("platform_configs").update({value:{...v,enabled:false,state,closedAt:new Date().toISOString()}}).eq("key",etsyDemandBatch);
}
