import {createHash} from "node:crypto";
import {z} from "zod";
import {buildImageStagePlan,StageDraft,StageTariff} from "./studio-agent/stage-plan";
import {verifiedEditorLibraryImage} from "./studio-image-library-contract";
import {stageReferenceJpeg} from "./studio-agent/stage-execution";
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
const selection=z.strictObject({itemId:uuid,version:z.number().int().positive(),mediaId:uuid});
const request=z.strictObject({owner:uuid,draft:z.unknown(),provider:z.enum(["minimax","stability"]),reference:selection,operation:z.enum(["character_reference","product_reference","remove_background","replace_background","replace_object","upscale"]).default("character_reference"),search:z.string().trim().min(1).max(160).optional()});
type Rows={item:unknown;link:unknown;asset:unknown;permission:unknown};
type Resolve=(owner:string,selected:z.infer<typeof selection>)=>Promise<Rows>;
const digest=(bytes:Buffer|string)=>createHash("sha256").update(bytes).digest("hex");
// Quote-only, server-owned reference. Never serialize raw media in the public quote.
export async function prepareLibraryImageStage(raw:unknown,rawTariff:unknown,resolve:Resolve,read:(owner:string,key:string)=>Promise<Buffer>){
 const r=request.parse(raw),tariff=StageTariff.parse(rawTariff);
 const character=r.operation==="character_reference";if(character&&r.provider!=="minimax"||!character&&r.provider!=="stability")throw Error("reference_provider_required");
 const base=z.object({category:z.enum(["image","brand_kit","visual_clone","virtual_model_studio"])}).parse(r.draft);
 // MiniMax subject_reference is a character route, not verified product identity transfer.
 const verify=async()=>{const rows=await resolve(r.owner,r.reference);const ref=verifiedEditorLibraryImage(r.owner,rows.item,rows.link,rows.asset,rows.permission);
 if(ref.itemId!==r.reference.itemId||ref.mediaId!==r.reference.mediaId||ref.version!==r.reference.version||(character?ref.kind!=="character":r.operation==="product_reference"?ref.kind!=="object":false))throw Error("character_reference_mismatch");return ref;};
 const ref=await verify(),bytes=await read(r.owner,ref.objectKey);
 if(bytes.length!==ref.bytes||digest(bytes)!==ref.sha256)throw Error("library_reference_integrity");
 const jpeg=await stageReferenceJpeg(bytes.toString("base64"),30000);
 const fresh=await verify();if(JSON.stringify(fresh)!==JSON.stringify(ref))throw Error("library_reference_changed");
 // Accept only a fresh text draft. A client cannot insert a source, mask, consent or arbitrary base64.
 const draft=z.strictObject({jobId:uuid,category:z.literal(base.category),title:z.string().trim().min(1).max(160),brief:z.string().trim().min(3).max(1000),aspect:z.enum(["1:1","16:9","4:3","3:2","2:3","3:4","9:16","21:9"]),count:z.number().int().min(1).max(4),autoResume:z.literal(false)}).parse(r.draft);
 if(!character&&draft.count!==1)throw Error("single_edit_required");
 if(r.operation==="replace_object"&&!r.search)throw Error("object_search_required");
 const plan=buildImageStagePlan(StageDraft.parse({...draft,referenceConsent:true,referenceJpeg:jpeg.toString("base64"),...(!character?{operation:r.operation,...(r.search?{search:r.search}:{})}:{})}),tariff,r.provider);
 const binding={owner:r.owner,jobId:draft.jobId,category:draft.category,operation:r.operation,itemId:ref.itemId,version:ref.version,mediaId:ref.mediaId,sourceSha256:ref.sha256,preparedSha256:digest(jpeg),stagePlanHash:plan.planHash};
 const quoteHash=digest(JSON.stringify({contract:"library-image-stage-v1",...binding}));
 return {binding,quoteHash,provider:plan.provider,model:plan.model,credits:plan.totalCredits,maximumProviderMicroUSD:plan.maximumProviderMicroUSD,stagePlan:plan,dispatchEnabled:false as const,settlementReady:false as const};
}
export function publicLibraryImageQuote(plan:Awaited<ReturnType<typeof prepareLibraryImageStage>>){
 hash.parse(plan.quoteHash);return {quoteHash:plan.quoteHash,jobId:plan.binding.jobId,category:plan.binding.category,operation:plan.binding.operation,reference:{itemId:plan.binding.itemId,version:plan.binding.version,mediaId:plan.binding.mediaId},provider:plan.provider,model:plan.model,credits:plan.credits,maximumProviderMicroUSD:plan.maximumProviderMicroUSD,dispatchEnabled:false as const,settlementReady:false as const};
}
