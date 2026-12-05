import {optionalProviderEnv} from "../providers/env";
import type {StageEnvironment} from "./stage-environment";
import {z} from "zod";
const suite="video-provider-readiness-v2";
type Check={name:string;state:"verified_read"|"key_missing"|"configured_only"|"read_unconfirmed";httpStatus?:number;detail?:Record<string,boolean|number|string>};
const priceSchema=z.object({prices:z.array(z.object({endpoint_id:z.string(),unit_price:z.number().finite().positive(),unit:z.string().min(1).max(80),currency:z.literal("USD")})).length(1),has_more:z.literal(false),next_cursor:z.null()});
async function read(url:URL|string,key:string,scheme:string,transport:typeof fetch,extra:Record<string,string>={}){
 const r=await transport(url,{method:"GET",headers:{Authorization:scheme+" "+key,Accept:"application/json",...extra},redirect:"error",signal:AbortSignal.timeout(8000),cache:"no-store"});
 if(!r.ok){await r.body?.cancel().catch(()=>{});return {httpStatus:r.status,data:null};}
 const rd=r.body?.getReader();if(!rd)throw Error("missing_body");
 let n=0;const chunks:Uint8Array[]=[];try{for(;;){const p=await rd.read();if(p.done)break;n+=p.value.length;if(n>262144)throw Error("response_limit");chunks.push(p.value)}}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}
 return {httpStatus:r.status,data:JSON.parse(Buffer.concat(chunks).toString("utf8"))};
}
async function probe(name:string,key:string,run:()=>Promise<{httpStatus:number;detail:Record<string,boolean|number|string>|null}>):Promise<Check>{
 if(!key.trim())return {name,state:"key_missing"};
 try{const r=await run();return {name,state:r.detail?"verified_read":"read_unconfirmed",httpStatus:r.httpStatus,...(r.detail?{detail:r.detail}:{})}}catch{return {name,state:"read_unconfirmed"}}
}
export async function readVideoProviderReadiness(keys:{poyo:string;runway:string;fal:string;falBilling:string;minimax:string},transport:typeof fetch=fetch):Promise<Check[]>{
 const poyo=probe("poyo-magi-2",keys.poyo,async()=>{const r=await read("https://api.poyo.ai/api/user/balance",keys.poyo,"Bearer",transport);const v=z.object({code:z.literal(200),data:z.object({credits_amount:z.number().finite().nonnegative()})}).safeParse(r.data);return {httpStatus:r.httpStatus,detail:v.success?{balanceSufficientForOne:v.data.data.credits_amount>=64,balanceSufficientForTwo:v.data.data.credits_amount>=128}:null}});
 const runway=probe("runway-gen4.5",keys.runway,async()=>{const r=await read("https://api.dev.runwayml.com/v1/organization",keys.runway,"Bearer",transport,{"X-Runway-Version":"2024-11-06"});const v=z.object({creditBalance:z.number().finite().nonnegative(),tier:z.object({models:z.record(z.string(),z.object({maxConcurrentGenerations:z.number().nonnegative(),maxDailyGenerations:z.number().nonnegative()}))})}).safeParse(r.data);const m=v.success?v.data.tier.models["gen4.5"]:null;return {httpStatus:r.httpStatus,detail:v.success?{modelListed:!!m,capacityListed:!!m&&m.maxConcurrentGenerations>0&&m.maxDailyGenerations>0}:null}});
 const fal=(name:string,endpoint:string)=>probe(name,keys.fal,async()=>{const u=new URL("https://api.fal.ai/v1/models/pricing");u.searchParams.set("endpoint_id",endpoint);const r=await read(u,keys.fal,"Key",transport);const v=priceSchema.safeParse(r.data);return {httpStatus:r.httpStatus,detail:v.success&&v.data.prices[0].endpoint_id===endpoint?{unitPriceUSD:v.data.prices[0].unit_price,unit:v.data.prices[0].unit}:null}});
 const billing=probe("fal-billing",keys.falBilling,async()=>{const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id","00000000-0000-4000-8000-000000000000");u.searchParams.set("endpoint_id","fal-ai/bytedance-upscaler/upscale/video");u.searchParams.set("start",new Date(Date.now()-3600000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","1");const r=await read(u,keys.falBilling,"Key",transport);const v=z.object({billing_events:z.array(z.unknown()).length(0),has_more:z.literal(false),next_cursor:z.null()}).safeParse(r.data);return {httpStatus:r.httpStatus,detail:v.success?{billingRead:true}:null}});
 return [...await Promise.all([poyo,runway,fal("fal-wan-2.2","fal-ai/wan/v2.2-a14b/text-to-video/turbo"),fal("fal-enhance-upscale","fal-ai/bytedance-upscaler/upscale/video"),fal("fal-background","bria/video/background-removal"),fal("fal-object","fal-ai/void-video-inpainting"),fal("fal-subtitles","fal-ai/elevenlabs/speech-to-text/scribe-v2"),billing]),{name:"minimax-hailuo-2.3",state:keys.minimax.trim()?"configured_only":"key_missing"}];
}
export async function videoProviderPreflight(e:StageEnvironment){
 if(e.scope!=="production"||process.env.CRELAVO_VIDEO_PROVIDER_READ_PREFLIGHT!=="1")return {processed:0};
 const claim=await e.db.from("studio_video_provider_preflight").update({state:"claimed",claimed_at:new Date().toISOString()}).eq("suite",suite).eq("state","pending").select("suite").maybeSingle();
 if(claim.error)throw Error("video_read_claim_unconfirmed");if(!claim.data)return {processed:0};
 const result=await readVideoProviderReadiness({poyo:process.env.POYO_API_KEY?.trim()??"",runway:optionalProviderEnv("runway"),fal:optionalProviderEnv("fal"),falBilling:process.env.FAL_BILLING_KEY?.trim()??"",minimax:optionalProviderEnv("minimax")});
 const saved=await e.db.from("studio_video_provider_preflight").update({state:"complete",completed_at:new Date().toISOString(),result}).eq("suite",suite).eq("state","claimed").select("suite").maybeSingle();
 if(saved.error||!saved.data)throw Error("video_read_save_unconfirmed");
 return {processed:1,paidRequests:0};
}
