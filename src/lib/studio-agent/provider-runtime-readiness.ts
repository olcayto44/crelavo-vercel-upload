import {supabaseAdmin} from "@/lib/supabase";
import {providerEnvAliases} from "@/lib/providers/aliases";
type State="missing_configuration"|"verified_read"|"catalog_read"|"auth_or_permission"|"insufficient"|"rate_limited"|"unconfirmed"|"configuration_only";
type Probe={id:string;state:State;httpStatus?:number;permissionHint?:"sending_only_key";modelVerified?:boolean;actualMicroUsd?:number};
type Env=Record<string,string|undefined>;
const key="studio_runtime_provider_readiness_v1";
const credential=(env:Env,names:readonly string[])=>names.map(n=>env[n]?.trim().replace(/^['"]|['"]$/g,"")).find(v=>v&&!/TODO|your_|change_me/i.test(v))||"";
const bearer=(k:string)=>({Authorization:"Bearer "+k});
type Spec={id:string;secret:readonly string[];url?:string|((env:Env)=>string);headers?:(k:string)=>Record<string,string>;inspect?:(v:any)=>State;modelCheck?:(v:any,env:Env)=>boolean;verifiedCost?:(v:any,env:Env)=>number|undefined;catalog?:boolean};
function musicTestReceipt(v:any,env:Env){
 const id=env.CRELAVO_MUSIC_ACCEPTANCE_REQUEST_ID?.trim();
 if(!id||!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||v.has_more!==false||v.next_cursor!==null||!Array.isArray(v.billing_events)||v.billing_events.length!==1)return undefined;
 const e=v.billing_events[0],start=parseInt(id.replace(/-/g,"").slice(0,12),16),when=Date.parse(e.timestamp);
 if(e.request_id!==id||e.endpoint_id!=="fal-ai/minimax-music/v2"||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||!Number.isSafeInteger(e.cost_estimate_nano_usd)||e.cost_estimate_nano_usd<=0||e.cost_estimate_nano_usd>50000000||typeof e.cost_total!=="number"||Math.abs(e.cost_total*1e9-e.cost_estimate_nano_usd)>1)return undefined;
 return Math.ceil(e.cost_estimate_nano_usd/1000);
}
const specs:Spec[]=[
 {id:"openai",secret:providerEnvAliases.openai,url:"https://api.openai.com/v1/models",headers:bearer,inspect:v=>Array.isArray(v.data)?"verified_read":"unconfirmed",modelCheck:(v,env)=>Array.isArray(v.data)&&v.data.some((m:any)=>m?.id===(env.OPENAI_ASSISTANT_MODEL||"gpt-4o-mini"))},
 {id:"gemini",secret:["GOOGLE_GENERATIVE_AI_API_KEY","GEMINI_API_KEY"],url:"https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",headers:k=>({"x-goog-api-key":k}),inspect:v=>Array.isArray(v.models)?"verified_read":"unconfirmed"},
 {id:"minimax",secret:providerEnvAliases.minimax,url:"https://api.minimax.io/v2/query/video_generation?page_num=1&page_size=1&filter.model=MiniMax-H3",headers:bearer,inspect:v=>Number(v.base_resp?.status_code)===1008?"insufficient":Number(v.base_resp?.status_code)===0||Array.isArray(v.items)?"verified_read":"unconfirmed"},
 {id:"heygen",secret:providerEnvAliases.heygen,url:"https://api.heygen.com/v3/avatars/looks?ownership=public&limit=1",headers:k=>({"X-Api-Key":k}),inspect:v=>Array.isArray(v.data)?"verified_read":"unconfirmed"},
 {id:"runway",secret:providerEnvAliases.runway,url:"https://api.dev.runwayml.com/v1/organization",headers:k=>({...bearer(k),"X-Runway-Version":"2024-11-06"}),inspect:v=>Number.isFinite(v.creditBalance)?v.creditBalance<60?"insufficient":"verified_read":"unconfirmed",modelCheck:v=>!!v.tier?.models?.["gen4.5"]},
 {id:"fal",secret:providerEnvAliases.fal,url:"https://api.fal.ai/v1/models/pricing?endpoint_id=fal-ai%2Fwan%2Fv2.2-a14b%2Ftext-to-video%2Fturbo",headers:k=>({Authorization:"Key "+k}),catalog:true,inspect:v=>Array.isArray(v.prices)&&v.prices.length>0?"catalog_read":"unconfirmed"},
 {id:"fal_billing",secret:["FAL_BILLING_KEY"],url:()=>{const u=new URL("https://api.fal.ai/v1/models/billing-events");const now=Date.now();u.searchParams.set("endpoint_id","fal-ai/wan/v2.2-a14b/text-to-video/turbo");u.searchParams.set("start",new Date(now-86400000).toISOString());u.searchParams.set("end",new Date(now).toISOString());u.searchParams.set("limit","1");return u.href},headers:k=>({Authorization:"Key "+k}),inspect:v=>Array.isArray(v.billing_events)&&typeof v.has_more==="boolean"?"verified_read":"unconfirmed"},
 {id:"fal_music",secret:providerEnvAliases.fal,url:"https://api.fal.ai/v1/models/pricing?endpoint_id=fal-ai%2Fminimax-music%2Fv2",headers:k=>({Authorization:"Key "+k}),catalog:true,inspect:v=>v.prices?.length===1&&v.prices[0].endpoint_id==="fal-ai/minimax-music/v2"&&v.prices[0].currency==="USD"&&v.prices[0].unit==="generations"&&Number.isFinite(v.prices[0].unit_price)&&v.prices[0].unit_price>0?"catalog_read":"unconfirmed"},
 {id:"fal_music_receipt",secret:["FAL_BILLING_KEY"],url:env=>{const id=env.CRELAVO_MUSIC_ACCEPTANCE_REQUEST_ID?.trim();if(!id||!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))throw Error("missing_music_test");const start=parseInt(id.replace(/-/g,"").slice(0,12),16),now=Date.now();if(start>now||now-start>604800000)throw Error("music_test_window");const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",id);u.searchParams.set("endpoint_id","fal-ai/minimax-music/v2");u.searchParams.set("start",new Date(start-300000).toISOString());u.searchParams.set("end",new Date(now).toISOString());u.searchParams.set("limit","1");return u.href},headers:k=>({Authorization:"Key "+k}),verifiedCost:musicTestReceipt},
 {id:"elevenlabs_model",secret:providerEnvAliases.elevenlabs,url:"https://api.elevenlabs.io/v1/models",headers:k=>({"xi-api-key":k}),inspect:v=>Array.isArray(v)&&v.some(m=>m.model_id==="eleven_multilingual_v2"&&m.can_do_text_to_speech===true)?"verified_read":"unconfirmed"},
 {id:"heygen_voice",secret:providerEnvAliases.heygen,url:"https://api.heygen.com/v3/voices?limit=1",headers:k=>({"X-Api-Key":k}),inspect:v=>Array.isArray(v.data)&&v.data.length>0?"verified_read":"unconfirmed"},
 {id:"elevenlabs",secret:providerEnvAliases.elevenlabs,url:"https://api.elevenlabs.io/v1/user/subscription",headers:k=>({"xi-api-key":k}),inspect:v=>typeof v.tier==="string"?"verified_read":"unconfirmed"},
 {id:"replicate",secret:providerEnvAliases.replicate,url:"https://api.replicate.com/v1/account",headers:bearer,inspect:v=>typeof v.username==="string"?"verified_read":"unconfirmed"},
 {id:"stability",secret:providerEnvAliases.stability,url:"https://api.stability.ai/v1/user/balance",headers:bearer,inspect:v=>typeof v.credits==="number"?v.credits<=0?"insufficient":"verified_read":"unconfirmed"},
 {id:"poyo",secret:["POYO_API_KEY"],url:"https://api.poyo.ai/api/user/balance",headers:bearer,inspect:v=>v.code===200&&typeof v.data?.credits_amount==="number"?v.data.credits_amount<64?"insufficient":"verified_read":"unconfirmed"},
 {id:"shotstack",secret:providerEnvAliases.shotstack,url:env=>"https://api.shotstack.io/edit/"+(["stage","sandbox"].includes((env.SHOTSTACK_STAGE||"").toLowerCase())?"stage":"v1")+"/templates",headers:k=>({"x-api-key":k}),inspect:v=>v.success===true&&Array.isArray(v.response?.templates)?"verified_read":"unconfirmed"},
 {id:"resend",secret:providerEnvAliases.resend,url:"https://api.resend.com/domains?limit=1",headers:bearer,inspect:v=>Array.isArray(v.data)?"verified_read":"unconfirmed"},
 {id:"music",secret:[...providerEnvAliases.stableAudio,...providerEnvAliases.mubert,...providerEnvAliases.stability]}
];
async function boundedJson(response:Response){
 const reader=response.body?.getReader();if(!reader)throw Error("missing_body");
 const parts:Uint8Array[]=[];let size=0;
 try{for(;;){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>2_000_000)throw Error("body_limit");parts.push(p.value)}return JSON.parse(Buffer.concat(parts).toString("utf8"))}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
export async function probeStudioProviders(env:Env=process.env,transport:typeof fetch=fetch):Promise<Probe[]>{
 // Fixed read-only endpoints. Never POST, submit generation, return raw responses,
 // persist account identifiers, or expose credentials. Catalog reads are weaker evidence.
 return Promise.all(specs.map(async(s):Promise<Probe>=>{
  const secret=credential(env,s.secret);if(!secret)return {id:s.id,state:"missing_configuration"};
  if(!s.url||!s.headers)return {id:s.id,state:"configuration_only"};
  try{
   const res=await transport(typeof s.url==="function"?s.url(env):s.url,{method:"GET",headers:{Accept:"application/json",...s.headers(secret)},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
   if(!res.ok){
    let permissionHint:Probe["permissionHint"];
    if(s.id==="resend"&&res.status===401){try{const error=await boundedJson(res);if(error?.name==="restricted_api_key")permissionHint="sending_only_key";}catch{/* no evidence of scope */}}
    else await res.body?.cancel().catch(()=>{});
    return {id:s.id,state:res.status===401||res.status===403?"auth_or_permission":res.status===402?"insufficient":res.status===429?"rate_limited":"unconfirmed",httpStatus:res.status,...(permissionHint?{permissionHint}:{})};
   }
   const data=await boundedJson(res),cost=s.verifiedCost?.(data,env),state=cost!==undefined?"verified_read":s.inspect?.(data)??"unconfirmed";
   return {id:s.id,state,httpStatus:res.status,...(s.modelCheck?{modelVerified:s.modelCheck(data,env)}:{}),...(cost!==undefined?{actualMicroUsd:cost}:{})};
  }catch{return {id:s.id,state:"unconfirmed"}}
 }));
}
export async function recordStudioProviderReadiness(db:ReturnType<typeof supabaseAdmin>=supabaseAdmin()){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true"||!process.env.VERCEL_GIT_COMMIT_SHA)return;
 const previous=await db.from("platform_configs").select("value").eq("key",key).maybeSingle();
 if(previous.error)throw Error("provider_readiness_unavailable");
 const old=previous.data?.value,age=Date.now()-Date.parse(old?.checkedAt??"");
 if(old?.deployment===process.env.VERCEL_GIT_COMMIT_SHA&&Number.isFinite(age)&&age>=0&&age<30*60_000)return;
 const checkedAt=new Date().toISOString(),providers=await probeStudioProviders();
 const result=await db.from("platform_configs").upsert({key,value:{checkedAt,deployment:process.env.VERCEL_GIT_COMMIT_SHA,providers,verification:"read_only_no_generation"},description:"Studio provider runtime read-only evidence, not commercial production acceptance",updated_at:checkedAt},{onConflict:"key"});
 if(result.error)throw Error("provider_readiness_write_unconfirmed");
}
