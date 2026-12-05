import {createHash} from "node:crypto";
import {z} from "zod";
import {ImageRequestSchema,websiteImageProviderModels} from "./studio-agent/image-provider";
const inputSchema=z.strictObject({request:ImageRequestSchema,brandId:z.string().uuid(),purpose:z.enum(["product_packshot","lifestyle","social_ad","marketplace_listing"])});
const tariffSchema=z.strictObject({version:z.string().regex(/^business-image-01-[A-Za-z0-9._-]{1,46}$/),maxMicroUSD:z.number().int().min(1).max(1000000),enabled:z.literal(true),evidenceRef:z.string().trim().min(10).max(160)});
export function businessImagePlan(raw:unknown,owner:string,remainingImages:number,tariff:unknown){
 const input=inputSchema.parse(raw);
 if(!z.string().uuid().safeParse(owner).success||!Number.isSafeInteger(remainingImages)||remainingImages<0)throw Error("invalid_image_account");
 const cost=tariffSchema.safeParse(tariff);
 const blockers=[...(remainingImages<1?["insufficient_allowance"]:[]),...(!cost.success?["business_image_tariff_unapproved"]:[])];
 return {planHash:createHash("sha256").update(JSON.stringify({version:"business-image-v1",owner,input,provider:"minimax",model:websiteImageProviderModels.minimax,tariff:cost.success?cost.data:null})).digest("hex"),provider:"minimax",model:websiteImageProviderModels.minimax,purpose:input.purpose,aspect:input.request.aspect,imagesRequired:1,maximumProviderMicroUSD:cost.success?cost.data.maxMicroUSD:null,blockers,eligibleForReview:blockers.length===0,dispatchEnabled:false as const,deliveryEnabled:false as const};
}
