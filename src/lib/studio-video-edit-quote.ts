import {createHash} from "node:crypto";
import {z} from "zod";
import {planVideoEdit,VIDEO_EDIT_MODELS,upscaleGeometryEligible} from "./studio-video-edit-provider-plan";
import {productionCreditCheck} from "./studio-agent/production-credit-policy";
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
const operation=z.enum(["enhance","upscale","subtitles","background","object"]);
const target=z.enum(["1080p","2k","4k"]);
export const videoEditRequestSchema=z.strictObject({projectId:uuid,assetId:uuid,operation,target:target.optional(),objectPrompt:z.string().trim().min(1).max(500).optional(),backgroundPrompt:z.string().trim().min(1).max(500).optional()});
export const videoEditProofSchema=z.strictObject({owner:uuid,projectId:uuid,assetId:uuid,sha256:hash,kind:z.literal("video"),mime:z.literal("video/mp4"),durationMs:z.number().int().min(1).max(7200000),width:z.number().int().positive().max(7680),height:z.number().int().positive().max(7680),bytes:z.number().int().positive().max(90000000),verification:z.literal("worker_verified"),proofVersion:z.literal(1)});
export const videoEditTariffSchema=z.strictObject({version:z.string().regex(/^[a-zA-Z0-9._-]{1,100}$/),operation,model:z.string().min(1).max(200),target:target.nullable(),microUsdPerSecond:z.number().int().positive().max(100000000),creditsPerSecond:z.number().int().positive().max(100000),minBillableSeconds:z.number().int().min(1).max(60),maxSeconds:z.number().int().min(1).max(7200),enabled:z.literal(true)});
const stableHash=(o:unknown)=>createHash("sha256").update(JSON.stringify(o)).digest("hex");
export function quoteVerifiedVideoEdit(raw:unknown,proofRaw:unknown,owner:string,available:number,tariffRaw:unknown=null){
 const input=videoEditRequestSchema.parse(raw),proof=videoEditProofSchema.parse(proofRaw);
 if(proof.owner!==owner||input.projectId!==proof.projectId||input.assetId!==proof.assetId)throw Error("video_edit_source_scope");
 if((input.operation!=="upscale"&&input.operation!=="enhance")&&input.target)throw Error("unexpected_target");
 if(input.operation!=="object"&&(input.objectPrompt||input.backgroundPrompt))throw Error("unexpected_object_prompt");
 const plan=planVideoEdit({owner,projectId:proof.projectId,duration:proof.durationMs/1000,width:proof.width,height:proof.height,bytes:proof.bytes},input);
 const selectedTarget=input.operation==="enhance"||input.operation==="upscale"?input.target||"1080p":null;
 const key={version:"studio-video-edit-quote-v1",owner,projectId:proof.projectId,assetId:proof.assetId,sha256:proof.sha256,proofVersion:proof.proofVersion,durationMs:proof.durationMs,width:proof.width,height:proof.height,bytes:proof.bytes,operation:input.operation,model:plan.model,settings:plan.settings};
 // Keep distinct restoration/enhancement disabled until a same-resolution provider is validated.
 if(input.operation==="enhance")return {...plan,planHash:stableHash(key),quoteAvailable:false as const,packageCredits:null,creditCheck:null,dispatchEnabled:false as const,reason:"enhance_provider_validation_required"};
 if(input.operation==="upscale"&&!upscaleGeometryEligible(proof.width,proof.height,input.target||"1080p"))return {...plan,planHash:stableHash(key),quoteAvailable:false as const,packageCredits:null,creditCheck:null,dispatchEnabled:false as const,reason:"upscale_requires_higher_resolution"};
 // Per-video and legacy transcription rates cannot use this per-second contract.
 if(input.operation==="object"||input.operation==="subtitles")return {...plan,planHash:stableHash(key),quoteAvailable:false as const,packageCredits:null,creditCheck:null,dispatchEnabled:false as const,reason:"operation_billing_contract_unverified"};
 const tariff=videoEditTariffSchema.safeParse(tariffRaw);
 if(!tariff.success||tariff.data.operation!==input.operation||tariff.data.model!==VIDEO_EDIT_MODELS[input.operation]||tariff.data.target!==selectedTarget||proof.durationMs>tariff.data.maxSeconds*1000)
  return {...plan,planHash:stableHash(key),quoteAvailable:false as const,packageCredits:null,creditCheck:null,dispatchEnabled:false as const,reason:"verified_tariff_unavailable"};
 const t=tariff.data,seconds=Math.max(t.minBillableSeconds,Math.ceil(proof.durationMs/1000));
 const credits=seconds*t.creditsPerSecond,cost=seconds*t.microUsdPerSecond;
 if(!Number.isSafeInteger(credits)||!Number.isSafeInteger(cost))throw Error("invalid_video_edit_cost");
 return {...plan,planHash:stableHash({...key,tariff:t,seconds,credits,cost}),quoteAvailable:true as const,packageCredits:credits,estimatedCostMicroUSD:cost,billableSeconds:seconds,tariffVersion:t.version,creditCheck:productionCreditCheck(credits,available),dispatchEnabled:false as const,reason:"reservation_and_verified_dispatch_required"};
}
