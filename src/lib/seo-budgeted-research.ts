// One expressly authorized, immutable, non-recurring research batch. No customer data or wallet changes.
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {seoMarkets,seoSeeds,seoCompetitors} from "@/lib/seo-market-research";
import {parseMarketDemand} from "@/lib/seo-market-demand";
import {summarizeSerpItems} from "@/lib/seo-competitor-agent";
import {requireProviderEnv} from "@/lib/providers/env";
export const batchKey="seo_paid_research_20261212_v1";
export const budgetMicroUsd=2000000;
type Task={id:string;kind:"volume"|"serp"|"geo";market:string;language:string;cap:number;location:string;keywords?:string[];keyword?:string;device?:"mobile"|"desktop";engine?:"chat_gpt"|"gemini"};
const priority=["TR","US","SG","AE","QA"];
export function researchPlan():Task[]{
 const out:Task[]=[];
 for(const m of seoMarkets.filter(m=>m.scope==="country"&&m.engine==="google")){
  const langs=["SG","AE","QA"].includes(m.id)?m.languages:[m.languages[0]];
  for(const language of langs)out.push({id:"volume-"+m.id+"-"+language,kind:"volume",market:m.id,language,location:m.locationName,cap:100000,keywords:seoSeeds(language)});
 }
 for(const market of priority){
  const m=seoMarkets.find(x=>x.id===market)!;
  const language=market==="TR"?"tr":"en";
  const keywords=market==="TR"?["yapay zeka video oluşturma","çöp adam animasyon yapma","yapay zeka ürün fotoğrafı","yapay zeka reklam videosu"]:["ai video generator","ai product video generator","ai product photography","ai ad video generator"];
  keywords.forEach((keyword,i)=>{for(const device of ["mobile","desktop"] as const)out.push({id:"serp-"+market+"-"+i+"-"+device,kind:"serp",market,language,location:m.locationName,cap:3000,keyword,device});});
 }
 for(const market of ["US","TR"]){
  const m=seoMarkets.find(x=>x.id===market)!;
  for(const engine of ["chat_gpt","gemini"] as const)out.push({id:"geo-"+market+"-"+engine,kind:"geo",market,language:market==="TR"?"tr":"en",location:m.locationName,cap:10000,engine,keyword:market==="TR"?"E-ticaret ürün videoları oluşturmak için hangi yapay zeka araçları kullanılır?":"Which AI tools help ecommerce sellers create product videos from product images or links?"});
 }
 if(out.reduce((n,t)=>n+t.cap,0)>budgetMicroUsd||new Set(out.map(t=>t.id)).size!==out.length||out.some(t=>t.kind==="volume"&&(!t.keywords?.length||t.keywords.length>150)))throw Error("SEO_PLAN");
 return out;
}
const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
const asObject=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
export function parseReceipt(raw:unknown,t:Task){
 const r=asObject(raw),task=Array.isArray(r.tasks)&&r.tasks.length===1?asObject(r.tasks[0]):{};
 const cost=task.cost,top=r.cost;
 if(typeof cost!=="number"||!Number.isFinite(cost)||cost<0||typeof top!=="number"||!Number.isFinite(top)||Math.abs(top-cost)>0.0000001)throw Error("SEO_COST_UNVERIFIED");
 const micro=Math.round(cost*1000000);
 const id=typeof task.id==="string"&&/^[a-zA-Z0-9-]{1,100}$/.test(task.id)?task.id:null;
 const data=asObject(task.data);
 const verified=r.status_code===20000&&task.status_code===20000&&id!==null&&data.location_name===t.location&&(t.kind==="volume"||data.keyword===t.keyword&&data.language_code===t.language&&(t.kind!=="serp"||data.device===t.device));
 return {micro,id,verified:verified&&micro<=t.cap,task,overCap:micro>t.cap};
}
export function geoEvidence(result:unknown){
 const r=asObject(result);
 if(typeof r.markdown!=="string"||!r.markdown.trim())throw Error("SEO_GEO_EMPTY");
 const sources=Array.isArray(r.sources)?r.sources:[];
 const ownUrls=[...new Set(sources.flatMap(s=>{const url=asObject(s).url;if(typeof url!=="string"||url.length>2048)return [];try{const u=new URL(url);return u.protocol==="https:"&&["crelavo.com","www.crelavo.com"].includes(u.hostname)&&!u.username&&!u.password?[u.href]:[];}catch{return [];}}))];
 return {mentioned:/\bcrelavo\b/i.test(r.markdown),cited:ownUrls.length>0,ownUrls,sourceCount:sources.length,sourceFieldPresent:Array.isArray(r.sources),model:typeof r.model==="string"?r.model.slice(0,100):null,datetime:typeof r.datetime==="string"?r.datetime.slice(0,60):null,answerSha:sha(r.markdown),sample:"one_unbranded_prompt_not_market_share"};
}
async function provider(t:Task){
 const login=requireProviderEnv("dataForSeoLogin"),password=requireProviderEnv("dataForSeoPassword");
 const path=t.kind==="volume"?"/keywords_data/google_ads/search_volume/live":t.kind==="serp"?"/serp/google/organic/live/advanced":"/ai_optimization/"+t.engine+"/llm_scraper/live/advanced";
 const task=t.kind==="volume"?{keywords:t.keywords,location_name:t.location,tag:batchKey+":"+t.id}:t.kind==="serp"?{keyword:t.keyword,location_name:t.location,language_code:t.language,device:t.device,depth:10,tag:batchKey+":"+t.id}:{keyword:t.keyword,location_name:t.location,language_code:t.language,...(t.engine==="chat_gpt"?{force_web_search:true}:{}),tag:batchKey+":"+t.id};
 const res=await fetch("https://api.dataforseo.com/v3"+path,{method:"POST",headers:{Authorization:"Basic "+Buffer.from(login+":"+password).toString("base64"),"Content-Type":"application/json"},body:JSON.stringify([task]),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(t.kind==="geo"?100000:30000)});
 if(!res.ok)throw Error("SEO_HTTP_"+res.status);
 const reader=res.body?.getReader();if(!reader)throw Error("SEO_BODY");const chunks:Uint8Array[]=[];let n=0;
 try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>4000000)throw Error("SEO_SIZE");chunks.push(x.value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
const cacheKey=(market:string,language:string,cluster:string,location:string,keywords:string[])=>"seo_market_demand_v1:"+sha(JSON.stringify([market,language,cluster,location,keywords]));
export async function runBudgetedSeo(){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co")return;
 const db=supabaseAdmin(),plan=researchPlan(),reserved=plan.reduce((n,t)=>n+t.cap,0);
 const config=await db.from("platform_configs").select("value").eq("key",batchKey).maybeSingle();const v=config.data?.value;
 if(config.error||!v||v.enabled!==true||v.policy!=="fixed-one-shot-seo-v1"||v.maxMicroUSD!==budgetMicroUsd||!(Date.parse(v.expiresAt)>Date.now()))return;
 // Never replay a paid attempt, even after timeout; one immutable batch lock.
 const lock=await db.from("platform_configs").insert({key:batchKey+":dispatch",value:{state:"claimed",reservedMicroUSD:reserved,taskCount:plan.length,claimedAt:new Date().toISOString()},description:"One authorized SEO research batch; no automatic retry"}).select("key").single();
 if(lock.error)return;
 let stop=false;const receipts:{id:string;state:string;micro:number|null}[]=[];
 async function execute(t:Task){
  if(stop||Date.parse(v.expiresAt)<=Date.now())return;
  const key=batchKey+":"+t.id;
  const claim=await db.from("platform_configs").insert({key,value:{state:"claimed",kind:t.kind,market:t.market,language:t.language,device:t.device??null,capMicroUSD:t.cap,claimedAt:new Date().toISOString()},description:"Immutable one-use SEO provider task"}).select("key").single();
  if(claim.error){stop=true;return;}
  let raw:unknown,receipt:ReturnType<typeof parseReceipt>|undefined,result:unknown,state="unknown";
  try{
   raw=await provider(t);receipt=parseReceipt(raw,t);
   if(!receipt.verified){state="provider_unverified";if(receipt.overCap)stop=true;}
   else if(t.kind==="volume"){
    const keywords=t.keywords!,report={market:t.market,keywordLanguage:t.language,languageFilter:"all",...parseMarketDemand(raw,keywords,t.language,t.location)};
    const saved=await db.from("platform_configs").upsert({key:cacheKey(t.market,t.language,"all",t.location,keywords),value:report,description:"Owner-only verified SEO market measurement",updated_at:new Date().toISOString()},{onConflict:"key"});
    if(saved.error)throw Error("SEO_CACHE");
    result={requested:report.requested,measured:report.measured,top:report.rows.slice(0,10).map(r=>({keyword:r.keyword,monthlySearches:r.monthlySearches,cpcUsd:r.cpcUsd,target:r.target})),cacheSaved:true};state="complete";
   }else if(t.kind==="serp"){
    const rows=Array.isArray(receipt.task.result)?receipt.task.result:[];
    if(rows.length!==1||!Array.isArray(asObject(rows[0]).items))throw Error("SEO_SERP");
    const top=summarizeSerpItems(raw).map(r=>({domain:r.domain,rank:r.rank,url:r.url}));
    if(!top.length)throw Error("SEO_SERP_EMPTY");
    result={keyword:t.keyword,device:t.device,top,depth:10,competitors:seoCompetitors};state="complete";
   }else{
    const rows=Array.isArray(receipt.task.result)?receipt.task.result:[];
    if(rows.length!==1)throw Error("SEO_GEO");result={engine:t.engine,prompt:t.keyword,...geoEvidence(rows[0])};state="complete";
   }
  }catch{state="unverified";if(!receipt||receipt.overCap)stop=true;}
  const record={state,kind:t.kind,market:t.market,language:t.language,device:t.device??null,keyword:t.keyword??null,engine:t.engine??null,capMicroUSD:t.cap,actualMicroUSD:receipt?.micro??null,providerTaskId:receipt?.id??null,evidence:result??null,checkedAt:new Date().toISOString(),retryAllowed:false};
  const saved=await db.from("platform_configs").update({value:record,updated_at:new Date().toISOString()}).eq("key",key).select("key").single();
  if(saved.error){stop=true;return;}
  receipts.push({id:t.id,state,micro:receipt?.micro??null});
 }
 // A failed task stops new waves, but in-flight requests are accounted for.
 const lane=async(tasks:Task[],width:number)=>{for(let i=0;i<tasks.length&&!stop;i+=width)await Promise.all(tasks.slice(i,i+width).map(execute));};
 await Promise.all([lane(plan.filter(t=>t.kind==="volume"),4),lane(plan.filter(t=>t.kind==="serp"),8),lane(plan.filter(t=>t.kind==="geo"),2)]);
 const actualKnown=receipts.filter(r=>r.micro!==null).reduce((n,r)=>n+(r.micro??0),0);
 const state=receipts.length===plan.length&&receipts.every(r=>r.state==="complete")?"complete":"partial";
 await db.from("platform_configs").update({value:{state,reservedMicroUSD:reserved,taskCount:plan.length,finished:receipts.length,completed:receipts.filter(r=>r.state==="complete").length,actualKnownMicroUSD:actualKnown,unknownCostCount:receipts.filter(r=>r.micro===null).length,checkedAt:new Date().toISOString(),retryAllowed:false}}).eq("key",batchKey+":dispatch");
 await db.from("platform_configs").update({value:{...v,enabled:false,closedAt:new Date().toISOString(),state}}).eq("key",batchKey);
}
