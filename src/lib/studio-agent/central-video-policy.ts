import {createHash} from "node:crypto";
import {z} from "zod";
import {categoryCreditQuote} from "./production-credit-policy";
// Configuration alone is not provider availability. Prices are not inferred.
// This quote-only catalogue is the first central media boundary; dispatch remains disabled.
export const videoModels=[
 {id:"hailuo-2.3",label:"Hailuo 2.3",provider:"minimax",model:"MiniMax-Hailuo-2.3",keys:["MINIMAX_API_KEY","MINIMAX_KEY"],resolution:null,durations:[],aspects:[],quoteReady:false,audioVerified:false},
 {id:"runway-gen4.5",label:"Runway Gen-4.5",provider:"runway",model:"gen4.5",keys:["RUNWAY_API_KEY","RUNWAYML_API_SECRET"],resolution:"720p",durations:[2,3,4,5,6,7,8,9,10],aspects:["16:9","9:16"],quoteReady:true,audioVerified:false},
 {id:"wan-2.2",label:"Wan 2.2",provider:"fal",model:"fal-ai/wan/v2.2-a14b/text-to-video/turbo",keys:["FAL_KEY","FAL_API_KEY"],resolution:"720p",durations:[],aspects:["16:9","9:16","1:1"],quoteReady:false,audioVerified:false},
 {id:"magi-2",label:"MAGI-2",provider:"poyo",model:"magi-2",keys:["POYO_API_KEY"],resolution:"1080p",durations:Array.from({length:27},(_,i)=>i+4),aspects:["16:9","9:16","1:1"],quoteReady:true,audioVerified:true}
] as const;
const request=z.strictObject({modelId:z.enum(["hailuo-2.3","runway-gen4.5","wan-2.2","magi-2"]),packId:z.enum(["controlled_1080p_video_test","premium_video"]),prompt:z.string().trim().min(1).max(1500),duration:z.number().int().min(2).max(30),aspect:z.enum(["16:9","9:16","1:1"])});
export type VideoQuoteInput=z.input<typeof request>;
export function centralVideoQuote(raw:unknown,owner:string,available:number,env:Record<string,string|undefined>=process.env){
 const input=request.parse(raw);
 if(!z.string().uuid().safeParse(owner).success)throw Error("invalid_owner");
 const route=videoModels.find(m=>m.id===input.modelId)!;
 if(!route.quoteReady||!(route.durations as readonly number[]).includes(input.duration)||!(route.aspects as readonly string[]).includes(input.aspect)||route.id==="runway-gen4.5"&&input.prompt.length>1000)throw Error("video_model_contract_review");
 const pack=categoryCreditQuote("video",input.packId,available);
 if(!pack)throw Error("video_tariff_unavailable");
 const configured=route.keys.some(k=>!!env[k]?.trim());
 const hash=createHash("sha256").update(JSON.stringify({version:"video-plan-v1",owner,input,route:route.id,credits:pack.credits})).digest("hex");
 return {modelId:route.id,model:route.model,provider:route.provider,planHash:hash,packId:pack.packId,packageCredits:pack.credits,creditCheck:pack.creditCheck,providerConfigured:configured,providerCostMicroUSD:route.id==="magi-2"?input.duration*80000:route.id==="runway-gen4.5"?input.duration*120000:null,providerCostBasis:route.id==="magi-2"?"poyo_support_confirmed_1080p_per_second":route.id==="runway-gen4.5"?"runway_public_list_price_720p_20261206":"unverified",nativeResolution:route.resolution,audioVerified:route.audioVerified,commercialTariffApproved:false as const,executionReady:false as const,dispatchEnabled:false as const,reason:"provider_price_capability_and_atomic_delivery_not_verified",fallbackAllowed:false as const};
}

// Automatic recommendation is a quote-only operation. Readiness is supplied by
// a trusted server-side preflight; configured keys are not evidence of readiness.
const autoRequest=z.strictObject({packId:z.enum(["controlled_1080p_video_test","premium_video"]),prompt:z.string().trim().min(1).max(1500),duration:z.number().int().min(2).max(30),aspect:z.enum(["16:9","9:16","1:1"]),minimumResolution:z.enum(["720p","1080p"]),requireNativeAudio:z.boolean(),maxProviderCostMicroUSD:z.number().int().positive().max(100000000)});
const readEvidence=z.array(z.strictObject({modelId:request.shape.modelId,verifiedRead:z.literal(true),checkedAtMs:z.number().int().nonnegative()})).max(4);
export function recommendCentralVideoQuote(raw:unknown,owner:string,available:number,evidenceRaw:unknown,env:Record<string,string|undefined>=process.env,nowMs=Date.now()){
 const input=autoRequest.parse(raw),evidence=readEvidence.parse(evidenceRaw);
 if(!Number.isSafeInteger(nowMs)||nowMs<0||!z.string().uuid().safeParse(owner).success)throw Error("invalid_quote_context");
 const ids=new Set(evidence.filter(e=>e.checkedAtMs<=nowMs&&nowMs-e.checkedAtMs<=300000).map(e=>e.modelId));
 const candidates=videoModels.filter(m=>m.quoteReady&&ids.has(m.id)&&m.keys.some(k=>!!env[k]?.trim())&&(!input.requireNativeAudio||m.audioVerified)&&(input.minimumResolution==="720p"||m.resolution==="1080p")&&(m.durations as readonly number[]).includes(input.duration)&&(m.aspects as readonly string[]).includes(input.aspect)&&!(m.id==="runway-gen4.5"&&input.prompt.length>1000))
 .map(m=>centralVideoQuote({modelId:m.id,packId:input.packId,prompt:input.prompt,duration:input.duration,aspect:input.aspect},owner,available,env))
 .filter(q=>q.providerCostMicroUSD!==null&&q.providerCostMicroUSD<=input.maxProviderCostMicroUSD)
 .sort((a,b)=>a.providerCostMicroUSD!-b.providerCostMicroUSD!||a.modelId.localeCompare(b.modelId));
 return {selected:candidates[0]??null,eligibleModelIds:candidates.map(c=>c.modelId),requiresExplicitModelApproval:true as const,dispatchEnabled:false as const,fallbackAllowed:false as const};
}

 // Convert persisted, server-only read preflight results into bounded evidence.
 // No assumption of provider availability for longer jobs beyond the probed capacity.
export function videoRecommendationEvidence(raw:unknown,duration:number,nowMs=Date.now()){
 const parsed=z.object({state:z.literal("complete"),completed_at:z.string(),result:z.array(z.object({name:z.string(),state:z.string(),detail:z.record(z.string(),z.unknown()).optional()})).max(20)}).safeParse(raw);
 if(!parsed.success||!Number.isInteger(duration)||duration<2||duration>30)return [];
 const checkedAtMs=Date.parse(parsed.data.completed_at);
 if(!Number.isSafeInteger(checkedAtMs)||checkedAtMs>nowMs||nowMs-checkedAtMs>300000)return [];
 const rows=parsed.data.result;
 const unique=(name:string)=>rows.filter(x=>x.name===name).length===1?rows.find(x=>x.name===name):undefined;
 const p=unique("poyo-magi-2"),r=unique("runway-gen4.5");
 const evidence:{modelId:"magi-2"|"runway-gen4.5";verifiedRead:true;checkedAtMs:number}[]=[];
 if(p?.state==="verified_read"&&(duration<=4&&p.detail?.balanceSufficientForOne===true||duration<=8&&p.detail?.balanceSufficientForTwo===true))evidence.push({modelId:"magi-2",verifiedRead:true,checkedAtMs});
 if(r?.state==="verified_read"&&r.detail?.modelListed===true&&r.detail?.capacityListed===true)evidence.push({modelId:"runway-gen4.5",verifiedRead:true,checkedAtMs});
 return evidence;
}
export const videoRecommendationRequest=z.strictObject({action:z.literal("recommend"),input:autoRequest});
