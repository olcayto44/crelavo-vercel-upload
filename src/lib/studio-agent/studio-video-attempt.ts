import {z} from "zod";
import {createHash} from "node:crypto";
import {centralVideoQuote} from "./central-video-policy";
import {magiAudioQuoteHash,magiAudioReferenceSchema,magiAudioSignedURL,type MagiAudioReference} from "./magi-audio-reference";
import {preparePoyoMagi} from "../model-poyo-task-contract";
const schema=z.strictObject({id:z.string().uuid(),user_id:z.string().uuid(),quote_hash:z.string().regex(/^[a-f0-9]{64}$/),pack_id:z.enum(["controlled_1080p_video_test","premium_video"]),credits:z.number().int().positive(),duration:z.number().int().min(4).max(30),aspect:z.enum(["16:9","9:16","1:1"]),prompt:z.string().trim().min(1).max(1500),estimated_micro_usd:z.number().int().positive(),state:z.literal("reserved")});
export function prepareStudioVideoAttempt(raw:unknown,audio?:MagiAudioReference){
 const r=schema.parse(raw);
 const quote=centralVideoQuote({modelId:"magi-2",packId:r.pack_id,prompt:r.prompt,duration:r.duration,aspect:r.aspect},r.user_id,0,{});
 const ref=audio===undefined?undefined:magiAudioReferenceSchema.parse(audio);
 if((ref?magiAudioQuoteHash(quote.planHash,ref):quote.planHash)!==r.quote_hash||quote.packageCredits!==r.credits||quote.providerCostMicroUSD!==r.duration*70000||r.estimated_micro_usd!==r.duration*80000)throw Error("studio_video_quote_changed");
 const payload=preparePoyoMagi({mode:"text",prompt:r.prompt,duration:r.duration,ratio:r.aspect,audio:true,assets:[]},"https://crelavo.com");
 const requestHash=createHash("sha256").update(JSON.stringify({version:"studio-video-poyo-v1",owner:r.user_id,reservation:r.id,quoteHash:r.quote_hash,payload,...(ref?{audioReference:ref}:{})})).digest("hex");
 return {reservationId:r.id,owner:r.user_id,quoteHash:r.quote_hash,requestHash,payload,estimateMicroUSD:r.estimated_micro_usd,audioReference:ref,dispatchEnabled:false as const};
}

export function prepareStudioAudioSubmission(raw:unknown,ref:MagiAudioReference,url:string){const a=prepareStudioVideoAttempt(raw,ref);const signed=magiAudioSignedURL(url,a.owner,a.reservationId,ref);return {...a,payload:{...a.payload,body:{...a.payload.body,input:{...a.payload.body.input,reference_audio_urls:[signed]}}}}}
