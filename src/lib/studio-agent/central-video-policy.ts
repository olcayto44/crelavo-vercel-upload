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
