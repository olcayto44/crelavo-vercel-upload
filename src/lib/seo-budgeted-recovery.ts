// One expressly authorized, immutable, non-recurring research batch. No customer data or wallet changes.
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {seoCompetitors} from "@/lib/seo-market-research";
import {parseMarketDemand} from "@/lib/seo-market-demand";
import {summarizeSerpItems} from "@/lib/seo-competitor-agent";
import {requireProviderEnv} from "@/lib/providers/env";
import {researchPlan as originalPlan, batchKey as originalKey, geoEvidence} from "@/lib/seo-budgeted-research";
export const recoveryKey="seo_paid_research_20261212_v2";
const batchKey=recoveryKey;
export const budgetMicroUsd=1028000;
type Task={id:string;kind:"volume"|"serp"|"geo";market:string;language:string;cap:number;location:string;locationCode?:number;providerLocation?:string;keywords?:string[];keyword?:string;device?:"mobile"|"desktop";engine?:"chat_gpt"|"gemini"};
export function researchPlan():Task[]{
 const selected=originalPlan().filter(t=>t.kind==="volume"?["TR","AE","QA","ES"].includes(t.market):t.market==="TR");
 if(selected.length!==16||selected.reduce((n,t)=>n+t.cap,0)!==644000)throw Error("SEO_RECOVERY_PLAN");
 return selected;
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
 const verified=r.status_code===20000&&task.status_code===20000&&id!==null&&Number.isSafeInteger(t.locationCode)&&data.location_code===t.locationCode&&(t.kind==="volume"||data.keyword===t.keyword&&data.language_code===t.language&&(t.kind!=="serp"||data.device===t.device));
 return {micro,id,verified:verified&&micro<=t.cap,task,overCap:micro>t.cap};
}
export function verifiedLocation(raw:unknown,market:string){
 const r=asObject(raw),task=Array.isArray(r.tasks)&&r.tasks.length===1?asObject(r.tasks[0]):{};
 if(r.status_code!==20000||task.status_code!==20000||r.cost!==0||task.cost!==0||!Array.isArray(task.result))throw Error("SEO_LOCATION_CATALOG");
 const matches=task.result.map(asObject).filter(x=>x.country_iso_code===market&&x.location_type==="Country"&&typeof x.location_name==="string"&&Number.isSafeInteger(x.location_code)&&Number(x.location_code)>0);
 if(matches.length!==1)throw Error("SEO_LOCATION_NOT_UNIQUE");
 return {locationCode:Number(matches[0].location_code),providerLocation:String(matches[0].location_name)};
}
async function catalog(t:Task){
 const login=requireProviderEnv("dataForSeoLogin"),password=requireProviderEnv("dataForSeoPassword");
 const path=t.kind==="volume"?"/keywords_data/google_ads/locations/"+t.market.toLowerCase():t.kind==="serp"?"/serp/google/locations/"+t.market.toLowerCase():"/ai_optimization/"+t.engine+"/llm_scraper/locations";
 const res=await fetch("https://api.dataforseo.com/v3"+path,{headers:{Authorization:"Basic "+Buffer.from(login+":"+password).toString("base64")},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error("SEO_CATALOG_HTTP_"+res.status);
 const reader=res.body?.getReader();if(!reader)throw Error("SEO_CATALOG_BODY");const chunks:Uint8Array[]=[];let n=0;
 try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>24000000)throw Error("SEO_CATALOG_SIZE");chunks.push(x.value)}}finally{await reader.cancel().catch(()=>{})}
 return verifiedLocation(JSON.parse(Buffer.concat(chunks).toString("utf8")),t.market);
}
async function provider(t:Task){
 const login=requireProviderEnv("dataForSeoLogin"),password=requireProviderEnv("dataForSeoPassword");
 const path=t.kind==="volume"?"/keywords_data/google_ads/search_volume/live":t.kind==="serp"?"/serp/google/organic/live/advanced":"/ai_optimization/"+t.engine+"/llm_scraper/live/advanced";
 const task=t.kind==="volume"?{keywords:t.keywords,location_code:t.locationCode,tag:batchKey+":"+t.id}:t.kind==="serp"?{keyword:t.keyword,location_code:t.locationCode,language_code:t.language,device:t.device,depth:10,resolve_goto_urls:true,tag:batchKey+":"+t.id}:{keyword:t.keyword,location_code:t.locationCode,language_code:t.language,...(t.engine==="chat_gpt"?{force_web_search:true}:{}),tag:batchKey+":"+t.id};
 const res=await fetch("https://api.dataforseo.com/v3"+path,{method:"POST",headers:{Authorization:"Basic "+Buffer.from(login+":"+password).toString("base64"),"Content-Type":"application/json"},body:JSON.stringify([task]),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(t.kind==="geo"?125000:t.kind==="serp"?265000:30000)});
 if(!res.ok)throw Error("SEO_HTTP_"+res.status);
 const reader=res.body?.getReader();if(!reader)throw Error("SEO_BODY");const chunks:Uint8Array[]=[];let n=0;
 try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>4000000)throw Error("SEO_SIZE");chunks.push(x.value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
const cacheKey=(market:string,language:string,cluster:string,location:string,keywords:string[])=>"seo_market_demand_v1:"+sha(JSON.stringify([market,language,cluster,location,keywords]));
export async function runRecoverySeo(){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co")return;
 const db=supabaseAdmin(),plan=researchPlan(),reserved=plan.reduce((n,t)=>n+t.cap,0)+6000;
 const config=await db.from("platform_configs").select("value").eq("key",batchKey).maybeSingle();const v=config.data?.value;
 if(config.error||!v||v.enabled!==true||v.policy!=="fixed-location-recovery-v2"||v.maxMicroUSD!==budgetMicroUsd||!(Date.parse(v.expiresAt)>Date.now()))return;
 const prior=await db.from("platform_configs").select("key,value").like("key",originalKey+":%").limit(100);
 if(prior.error||!prior.data)return;
 const old=prior.data.find(r=>r.key===originalKey+":dispatch")?.value;
 if(old?.state!=="partial"||old.actualKnownMicroUSD!==972000||old.unknownCostCount!==0||old.finished!==60||plan.some(t=>{const a=prior.data?.find(r=>r.key===originalKey+":"+t.id)?.value;return a?.state!=="provider_unverified"||a.actualMicroUSD!==0||typeof a.providerTaskId!=="string";}))return;
 // Never replay a successful, unknown-cost, or previously retried task.
 const lock=await db.from("platform_configs").insert({key:batchKey+":dispatch",value:{state:"claimed",reservedMicroUSD:reserved,taskCount:plan.length,claimedAt:new Date().toISOString()},description:"One authorized SEO research batch; no automatic retry"}).select("key").single();
 if(lock.error)return;
 const locations=new Map<string,Promise<{locationCode:number;providerLocation:string}>>();
 function locationFor(t:Task){const k=t.kind+":"+t.market+":"+(t.engine??"");let p=locations.get(k);if(!p){p=catalog(t);locations.set(k,p);}return p;}
 let stop=false;const receipts:{id:string;state:string;micro:number|null}[]=[];
 async function execute(t:Task){
  if(stop||Date.parse(v.expiresAt)<=Date.now())return;
  const key=batchKey+":"+t.id;
  const claim=await db.from("platform_configs").insert({key,value:{state:"claimed",kind:t.kind,market:t.market,language:t.language,device:t.device??null,capMicroUSD:t.cap,claimedAt:new Date().toISOString()},description:"Immutable one-use SEO provider task"}).select("key").single();
  if(claim.error){stop=true;return;}
  let raw:unknown,receipt:ReturnType<typeof parseReceipt>|undefined,result:unknown,state="unknown",reason:string|null=null;
  let resolved=false;
  try{
   Object.assign(t,await locationFor(t));if(stop||Date.parse(v.expiresAt)<=Date.now())throw Error("SEO_DISPATCH_STOPPED");resolved=true;
   raw=await provider(t);receipt=parseReceipt(raw,t);
   if(!receipt.verified){state="provider_unverified";reason="provider_status_"+String(receipt.task.status_code??"missing");if(receipt.overCap)stop=true;}
   else if(t.kind==="volume"){
    const keywords=t.keywords!,report={market:t.market,keywordLanguage:t.language,languageFilter:"all",...parseMarketDemand(raw,keywords,t.language),providerLocation:t.providerLocation,providerLocationCode:t.locationCode};
    const saved=await db.from("platform_configs").upsert({key:cacheKey(t.market,t.language,"all",t.location,keywords),value:report,description:"Owner-only verified SEO market measurement",updated_at:new Date().toISOString()},{onConflict:"key"});
    if(saved.error)throw Error("SEO_CACHE");
    result={requested:report.requested,measured:report.measured,top:report.rows.slice(0,10).map(r=>({keyword:r.keyword,monthlySearches:r.monthlySearches,cpcUsd:r.cpcUsd,target:r.target})),cacheSaved:true};state="complete";
   }else if(t.kind==="serp"){
    const rows=Array.isArray(receipt.task.result)?receipt.task.result:[];
    if(rows.length!==1||!Array.isArray(asObject(rows[0]).items))throw Error("SEO_SERP");
    const top=summarizeSerpItems(raw).map(r=>({domain:r.domain,rank:r.rank,url:r.url}));
    if(!top.length)throw Error("SEO_SERP_EMPTY");
    const unresolved=top.filter(r=>isGoto(r.url)).length;result={keyword:t.keyword,device:t.device,top:top.filter(r=>!isGoto(r.url)),depth:10,competitors:seoCompetitors,unresolved};state=unresolved?"redirects_unresolved":"complete";
   }else{
    const rows=Array.isArray(receipt.task.result)?receipt.task.result:[];
    if(rows.length!==1)throw Error("SEO_GEO");result={engine:t.engine,prompt:t.keyword,...geoEvidence(rows[0])};state="complete";
   }
  }catch(e){reason=e instanceof Error&&/^SEO_[A-Z0-9_]+$/.test(e.message)?e.message:"SEO_UNVERIFIED";state=resolved?"unverified":"catalog_unavailable";if(resolved&&(!receipt||receipt.overCap))stop=true;}
  const record={state,kind:t.kind,market:t.market,language:t.language,device:t.device??null,keyword:t.keyword??null,engine:t.engine??null,capMicroUSD:t.cap,actualMicroUSD:receipt?.micro??(resolved?null:0),providerStatus:receipt?.task.status_code??null,reason,providerLocation:t.providerLocation??null,providerLocationCode:t.locationCode??null,providerTaskId:receipt?.id??null,evidence:result??null,checkedAt:new Date().toISOString(),retryAllowed:false};
  const saved=await db.from("platform_configs").update({value:record,updated_at:new Date().toISOString()}).eq("key",key).select("key").single();
  if(saved.error){stop=true;return;}
  receipts.push({id:t.id,state,micro:receipt?.micro??(resolved?null:0)});
 }
 // A failed task stops new waves, but in-flight requests are accounted for.
 const lane=async(tasks:Task[],width:number)=>{for(let i=0;i<tasks.length&&!stop;i+=width)await Promise.all(tasks.slice(i,i+width).map(execute));};
 const repairs=repairStoredSerps(db,prior.data,v.expiresAt);
 await Promise.all([lane(plan.filter(t=>t.kind==="volume"),2),lane(plan.filter(t=>t.kind==="serp"),8),lane(plan.filter(t=>t.kind==="geo"),2)]);
 const converted=await repairs;
 const actualKnown=receipts.filter(r=>r.micro!==null).reduce((n,r)=>n+(r.micro??0),0);
 const state=receipts.length===plan.length&&receipts.every(r=>r.state==="complete")?"complete":"partial";
 await db.from("platform_configs").update({value:{state,reservedMicroUSD:reserved,taskCount:plan.length,finished:receipts.length,completed:receipts.filter(r=>r.state==="complete").length,actualKnownMicroUSD:actualKnown+converted.micro,unknownCostCount:receipts.filter(r=>r.micro===null).length+converted.unknown,redirectRepair:converted,checkedAt:new Date().toISOString(),retryAllowed:false}}).eq("key",batchKey+":dispatch");
 await db.from("platform_configs").update({value:{...v,enabled:false,closedAt:new Date().toISOString(),state}}).eq("key",batchKey);
}

export function isGoto(url:unknown){try{const u=new URL(String(url));return u.protocol==="https:"&&(u.hostname==="google.com"||u.hostname==="www.google.com")&&u.pathname==="/goto"&&!u.username&&!u.password;}catch{return false;}}
export function parseConversions(raw:unknown,urls:string[]){
 const r=asObject(raw),t=Array.isArray(r.tasks)&&r.tasks.length===1?asObject(r.tasks[0]):{};
 if(r.status_code!==20000||t.status_code!==20000||typeof t.id!=="string"||typeof r.cost!=="number"||r.cost!==t.cost||r.cost<0||r.cost>.002||!Array.isArray(t.result))throw Error("SEO_CONVERSION_RECEIPT");
 const map=new Map<string,string|null>();
 for(const item of t.result.map(asObject)){if(typeof item.goto!=="string"||!urls.includes(item.goto)||map.has(item.goto))throw Error("SEO_CONVERSION_ID");let url:string|null=null;if(typeof item.url==="string"){try{const u=new URL(item.url);if(["https:","http:"].includes(u.protocol)&&!u.username&&!u.password&&!isGoto(u.href))url=u.href;}catch{}}
 map.set(item.goto,url);}
 if(map.size!==urls.length)throw Error("SEO_CONVERSION_COUNT");
 return {map,micro:Math.round(r.cost*1000000),id:t.id};
}
async function repairStoredSerps(db:ReturnType<typeof supabaseAdmin>,prior:{key:string;value:any}[],expiresAt:string){
 const source=prior.filter(x=>x.key.startsWith(originalKey+":serp-")&&x.value.state==="complete"&&Array.isArray(x.value.evidence?.top));
 const urls=[...new Set<string>(source.flatMap(x=>x.value.evidence.top.map((r:{url:string})=>r.url).filter(isGoto)))];
 if(source.length!==32||urls.length!==265)return {micro:0,unknown:0,resolved:0,total:urls.length,state:"scope_unconfirmed"};
 let micro=0,unknown=0;const map=new Map<string,string|null>();
 for(let i=0;i<urls.length;i+=100){
  if(Date.parse(expiresAt)<=Date.now())break;
  const chunk=urls.slice(i,i+100),key=recoveryKey+":conversion:"+i;
  const lock=await db.from("platform_configs").insert({key,value:{state:"claimed",count:chunk.length,capMicroUSD:2000},description:"One-time conversion of archived Google redirects"}).select("key").single();if(lock.error)break;
  let rec:ReturnType<typeof parseConversions>|undefined;
  try{const login=requireProviderEnv("dataForSeoLogin"),password=requireProviderEnv("dataForSeoPassword");
  const res=await fetch("https://api.dataforseo.com/v3/appendix/goto_url_converter",{method:"POST",headers:{Authorization:"Basic "+Buffer.from(login+":"+password).toString("base64"),"Content-Type":"application/json"},body:JSON.stringify([{goto_urls:chunk,tag:recoveryKey+":conversion:"+i}]),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error("SEO_CONVERSION_HTTP");
  const raw=await res.json();rec=parseConversions(raw,chunk);micro+=rec.micro;for(const [k,v] of rec.map)map.set(k,v);
  }catch{unknown++;}
  const saved=await db.from("platform_configs").update({value:{state:rec?"complete":"unverified",count:chunk.length,actualMicroUSD:rec?.micro??null,providerTaskId:rec?.id??null,resolved:rec?[...rec.map.values()].filter(Boolean).length:0,retryAllowed:false}}).eq("key",key);if(saved.error||!rec)break;
 }
 for(const x of source){
 const old=x.value,e=old.evidence;const top=e.top.flatMap((row:{rank:number;url:string;domain:string})=>{if(!isGoto(row.url))return [row];const resolved=map.get(row.url);if(!resolved)return [];const u=new URL(resolved);return [{rank:row.rank,url:u.href,domain:u.hostname.replace(/^www\./,"")}];});
 const unresolved=e.top.length-top.length;
 const saved=await db.from("platform_configs").insert({key:recoveryKey+":"+x.key.slice(originalKey.length+1),value:{...old,state:unresolved?"redirects_unresolved":"complete",actualMicroUSD:0,evidence:{...e,top,unresolved,sourceTaskId:old.providerTaskId,sourceCheckedAt:old.checkedAt},checkedAt:new Date().toISOString(),repair:"archived_goto_conversion",retryAllowed:false},description:"Resolved actual domains from original ranked organic results"});if(saved.error)unknown++;
 }
 return {micro,unknown,resolved:[...map.values()].filter(Boolean).length,total:urls.length,state:map.size===urls.length?"observed":"partial"};
}
