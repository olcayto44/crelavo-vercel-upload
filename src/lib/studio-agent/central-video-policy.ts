import {createHash} from "node:crypto";
import {z} from "zod";
import {getCategory} from "@/lib/crelavo/categoryCatalog";
import {compareVideoProviderEvidence,suggestVideoRoute} from "./video-provider-evidence";
import {centralMediaTariffReview} from "./central-media-tariff";
import {productionCreditCheck} from "./production-credit-policy";
// Configuration alone is not provider availability. Prices are not inferred.
// This quote-only catalogue is the first central media boundary; dispatch remains disabled.
export const videoModels=[
 {id:"hailuo-2.3",label:"Hailuo 2.3",provider:"minimax",model:"MiniMax-Hailuo-2.3",keys:["MINIMAX_API_KEY"]},
 {id:"runway-gen4.5",label:"Runway Gen-4.5",provider:"runway",model:"gen4.5",keys:["RUNWAY_API_KEY","RUNWAYML_API_SECRET"]},
 {id:"wan-2.2",label:"Wan 2.2",provider:"fal",model:"fal-ai/wan/v2.2-a14b/text-to-video/turbo",keys:["FAL_KEY","FAL_API_KEY"]},
 {id:"magi-2",label:"MAGI-2",provider:"poyo",model:"magi-2",keys:["POYO_API_KEY"]}
] as const;
const request=z.strictObject({modelId:z.enum(["hailuo-2.3","runway-gen4.5","wan-2.2","magi-2"]),packId:z.enum(["controlled_1080p_video_test","premium_video"]),prompt:z.string().trim().min(1).max(1500),duration:z.number().int().min(4).max(30),aspect:z.enum(["16:9","9:16","1:1"])});
export type VideoQuoteInput=z.input<typeof request>;
export function centralVideoQuote(raw:unknown,owner:string,available:number,env:Record<string,string|undefined>=process.env){
 const input=request.parse(raw);
 if(!z.string().uuid().safeParse(owner).success)throw Error("invalid_owner");
 const route=videoModels.find(m=>m.id===input.modelId)!;
 const pack=getCategory("video")?.packs.find(p=>p.id===input.packId);
 if(!pack||typeof pack.credits!=="number"||!Number.isSafeInteger(pack.credits)||pack.credits<=0)throw Error("video_tariff_unavailable");
 const configured=route.keys.some(k=>!!env[k]?.trim());
 const hash=createHash("sha256").update(JSON.stringify({version:"video-plan-v1",owner,input,route:route.id,credits:pack.credits})).digest("hex");
 const priceComparison=compareVideoProviderEvidence(input,env);const recommendation=suggestVideoRoute(input,env);
 const candidateTariff=centralMediaTariffReview(recommendation?.listEstimateMicroUSD??null,available);
 return {priceComparison,recommendation,candidateTariff,tariffState:"package_reference_not_final_provider_quote" as const,modelId:route.id,model:route.model,provider:route.provider,planHash:hash,packId:pack.id,packageCredits:pack.credits,creditCheck:productionCreditCheck(pack.credits,available),providerConfigured:configured,providerCostMicroUSD:null,executionReady:false as const,dispatchEnabled:false as const,reason:"provider_price_capability_and_atomic_delivery_not_verified",fallbackAllowed:false as const};
}
