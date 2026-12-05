import {requireAdminPermission} from "@/lib/admin-guard";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {noStoreJson} from "@/lib/security";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
const markets:Record<string,{location_code:number;language_code:string}>={TR:{location_code:2792,language_code:"tr"},US:{location_code:2840,language_code:"en"},GB:{location_code:2826,language_code:"en"},DE:{location_code:2276,language_code:"de"},ES:{location_code:2724,language_code:"es"}};
const credentials=()=>({login:process.env.DATAFORSEO_LOGIN,password:process.env.DATAFORSEO_PASSWORD??process.env.DATAFORSEO_API_PASSWORD});

export async function GET(request:Request){
 const a=await requireAdminPermission(request,"owner");if(!a.ok)return a.response;
 const c=credentials();try{const db=supabaseAdmin();const r=await db.from("admin_keyword_research").select("request_key,market,keywords,state,result,created_at,updated_at").order("updated_at",{ascending:false}).limit(50);if(r.error)throw Error();return noStoreJson({configured:!!(c.login&&c.password),paid:true,markets:Object.keys(markets),history:r.data??[]})}catch{return noStoreJson({error:"history_unavailable"},{status:503})}
}
export async function POST(request:Request){
 const a=await requireAdminPermission(request,"owner");if(!a.ok)return a.response;
 const origin=request.headers.get("origin");if(!origin||origin!==new URL(request.url).origin)return noStoreJson({error:"origin_denied"},{status:403});
 if(Number(request.headers.get("content-length")??0)>16000)return noStoreJson({error:"invalid_request"},{status:400});
 let b:any;try{const raw=await request.text();if(raw.length>16000)throw Error();b=JSON.parse(raw)}catch{return noStoreJson({error:"invalid_request"},{status:400})}
 if(!b||typeof b!=="object"||Array.isArray(b))return noStoreJson({error:"invalid_request"},{status:400});
 const market=typeof b.market==="string"&&Object.hasOwn(markets,b.market)?markets[b.market]:null;
 if(!market||!Array.isArray(b.keywords)||b.keywords.length<1||b.keywords.length>50||b.keywords.some((v:unknown)=>typeof v!=="string"||!v.trim()||v.length>80||v.trim().split(/\s+/).length>10))return noStoreJson({error:"invalid_request"},{status:400});
 const keywords=Array.from(new Set<string>(b.keywords.map((v:string)=>v.trim().toLowerCase()))).sort(),key=createHash("sha256").update("v1:"+b.market+":"+JSON.stringify(keywords)).digest("hex");
 const c=credentials();let db:ReturnType<typeof supabaseAdmin>;
 try{
 db=supabaseAdmin();
 const existing=await db.from("admin_keyword_research").select("state,result").eq("request_key",key).maybeSingle();
 if(existing.error)throw Error();
 if(existing.data?.state==="complete")return noStoreJson({...existing.data.result as object,cached:true});
 if(existing.data)return noStoreJson({error:"previous_request_unresolved"},{status:409});
 if(b.confirmPaid!==true)return noStoreJson({error:"paid_confirmation_required"},{status:409});
 if(!c.login||!c.password)return noStoreJson({error:"not_configured"},{status:503});
 const claim=await db.from("admin_keyword_research").insert({request_key:key,market:b.market,keywords,state:"pending"});
 if(claim.error){if(claim.error.code==="23505")return noStoreJson({error:"request_in_progress"},{status:409});throw Error();}
 }catch{return noStoreJson({error:"history_unavailable_no_charge"},{status:503})}
 const uncertain=async()=>{try{await db.from("admin_keyword_research").update({state:"uncertain",updated_at:new Date().toISOString()}).eq("request_key",key).eq("state","pending")}catch{}return noStoreJson({error:"provider_unavailable_no_retry"},{status:503})};
 try{
 const r=await fetch("https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live",{method:"POST",headers:{Authorization:"Basic "+Buffer.from(c.login+":"+c.password).toString("base64"),"Content-Type":"application/json"},body:JSON.stringify([{...market,keywords,search_partners:false}]),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(30000)});
 if(!r.ok)return await uncertain();
 const d=await r.json(),task=d.tasks?.[0];if(d.status_code!==20000||task?.status_code!==20000||!Array.isArray(task.result))return await uncertain();
 const num=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
 const data={market:b.market,currency:"USD",cost:num(d.cost),updatedAt:new Date().toISOString(),rows:task.result.filter((v:any)=>typeof v.keyword==="string").map((v:any)=>({keyword:v.keyword,volume:num(v.search_volume),cpc:num(v.cpc),competition:typeof v.competition==="string"?v.competition:null,competitionIndex:num(v.competition_index),lowBid:num(v.low_top_of_page_bid),highBid:num(v.high_top_of_page_bid)}))};
 const saved=await db.from("admin_keyword_research").update({state:"complete",result:data,updated_at:data.updatedAt}).eq("request_key",key).eq("state","pending").select("request_key").single();if(saved.error)return await uncertain();return noStoreJson(data);
 }catch{return await uncertain()}
}
