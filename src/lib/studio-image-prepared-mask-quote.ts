import {createHash} from "node:crypto";
import {z} from "zod";
import {StageTariff,StageCategory} from "./studio-agent/stage-plan";
const id=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
export const MaskedReferenceDraft=z.strictObject({category:StageCategory,operation:z.enum(["erase_object","inpaint"]),brief:z.string().trim().max(1000)}).superRefine((v,c)=>{if(v.operation==="inpaint"&&v.brief.length<3)c.addIssue({code:"custom",message:"prompt_required"});if(v.operation==="erase_object"&&v.brief!=="")c.addIssue({code:"custom",message:"erase_has_no_prompt"});});
const prepared=z.strictObject({owner:id,preparationId:id,itemId:id,version:z.number().int().positive(),mediaId:id,sourceSha256:sha,preparedSha256:sha,maskSha256:sha,width:z.number().int().min(1).max(4096),height:z.number().int().min(1).max(4096),selectedPixels:z.number().int().positive()}).refine(v=>v.selectedPixels<v.width*v.height);
export function buildPreparedMaskDraftQuote(rawPreparation:unknown,rawDraft:unknown,rawTariff:unknown){
 const p=prepared.parse(rawPreparation),draft=MaskedReferenceDraft.parse(rawDraft),tariff=StageTariff.parse(rawTariff);
 if(!tariff.editCredits||!tariff.editMaxMicroUSD)throw Error("edit_tariff_unavailable");
 const plan={contract:"prepared-mask-draft-v1",...p,...draft,provider:"stability",model:draft.operation==="erase_object"?"edit/erase":"edit/inpaint",tariffVersion:tariff.version,credits:tariff.editCredits,maximumProviderMicroUSD:tariff.editMaxMicroUSD};
 const quoteHash=createHash("sha256").update(JSON.stringify(plan)).digest("hex");
 // Draft estimate only; no verified provider input limits or operation-specific actual billing evidence.
 return {quoteHash,preparationId:p.preparationId,category:draft.category,operation:draft.operation,provider:plan.provider,model:plan.model,tariffVersion:plan.tariffVersion,credits:plan.credits,maximumProviderMicroUSD:plan.maximumProviderMicroUSD,width:p.width,height:p.height,draftTariffOnly:true,providerCompatible:false,approvalEnabled:false,dispatchEnabled:false,settlementReady:false};
}
