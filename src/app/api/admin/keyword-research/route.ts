import {requireAdminPermission} from "@/lib/admin-guard";
import {noStoreJson} from "@/lib/security";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
const markets:Record<string,{location_code:number;language_code:string}>={TR:{location_code:2792,language_code:"tr"},US:{location_code:2840,language_code:"en"},GB:{location_code:2826,language_code:"en"},DE:{location_code:2276,language_code:"de"},ES:{location_code:2724,language_code:"es"}};
const credentials=()=>({login:process.env.DATAFORSEO_LOGIN,password:process.env.DATAFORSEO_PASSWORD??process.env.DATAFORSEO_API_PASSWORD});
let inFlight=false;
const cache=new Map<string,{until:number;data:unknown}>();
export async function GET(request:Request){
 const a=await requireAdminPermission(request,"owner");if(!a.ok)return a.response;
 const c=credentials();return noStoreJson({configured:!!(c.login&&c.password),paid:true,markets:Object.keys(markets)});
}
export async function POST(request:Request){
 const a=await requireAdminPermission(request,"owner");if(!a.ok)return a.response;
 const origin=request.headers.get("origin");if(!origin||origin!==new URL(request.url).origin)return noStoreJson({error:"origin_denied"},{status:403});
 if(Number(request.headers.get("content-length")??0)>16000)return noStoreJson({error:"invalid_request"},{status:400});
 let b:any;try{const raw=await request.text();if(raw.length>16000)throw Error();b=JSON.parse(raw)}catch{return noStoreJson({error:"invalid_request"},{status:400})}
 if(!b||typeof b!=="object"||Array.isArray(b))return noStoreJson({error:"invalid_request"},{status:400});
 const market=typeof b.market==="string"&&Object.hasOwn(markets,b.market)?markets[b.market]:null;
 if(!market||b.confirmPaid!==true||!Array.isArray(b.keywords)||b.keywords.length<1||b.keywords.length>50||b.keywords.some((v:unknown)=>typeof v!=="string"||!v.trim()||v.length>80||v.trim().split(/\s+/).length>10))return noStoreJson({error:"invalid_request"},{status:400});
 const keywords=Array.from(new Set<string>(b.keywords.map((v:string)=>v.trim().toLowerCase()))).sort(),key=b.market+":"+JSON.stringify(keywords);
 const hit=cache.get(key);if(hit&&hit.until>Date.now())return noStoreJson({...hit.data as object,cached:true});
 const c=credentials();if(!c.login||!c.password)return noStoreJson({error:"not_configured"},{status:503});
 if(inFlight)return noStoreJson({error:"request_in_progress"},{status:429});
 inFlight=true;
 try{
 const r=await fetch("https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live",{method:"POST",headers:{Authorization:"Basic "+Buffer.from(c.login+":"+c.password).toString("base64"),"Content-Type":"application/json"},body:JSON.stringify([{...market,keywords,search_partners:false}]),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(30000)});
 if(!r.ok)return noStoreJson({error:"provider_unavailable_no_retry"},{status:503});
 const d=await r.json(),task=d.tasks?.[0];if(d.status_code!==20000||task?.status_code!==20000||!Array.isArray(task.result))return noStoreJson({error:"provider_unavailable_no_retry"},{status:503});
 const num=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
 const data={market:b.market,currency:"USD",cost:num(d.cost),updatedAt:new Date().toISOString(),rows:task.result.filter((v:any)=>typeof v.keyword==="string").map((v:any)=>({keyword:v.keyword,volume:num(v.search_volume),cpc:num(v.cpc),competition:typeof v.competition==="string"?v.competition:null,competitionIndex:num(v.competition_index),lowBid:num(v.low_top_of_page_bid),highBid:num(v.high_top_of_page_bid)}))};
 if(cache.size>=32)cache.clear();cache.set(key,{until:Date.now()+86400000,data});return noStoreJson(data);
 }catch{return noStoreJson({error:"provider_unavailable_no_retry"},{status:503})}finally{inFlight=false}
}
