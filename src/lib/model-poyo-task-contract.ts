// PoYo MAGI-2 catalog contract observed 2026-12-26.
// Pure request preparation only. No network dispatch, credit reservation or settlement.
import {z} from "zod";
import {publicProviderRates,publicRateObservedAt,estimateMagiListPrice} from "./provider-public-rates";
import {buildMagiPayload,type MagiRequest} from "./model-production-contract";
const origin="https://api.poyo.ai";
const taskId=z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);
export const poyoMagiRate={creditsPerSecond:publicProviderRates.poyoMagi.providerCreditsPerSecond,observedAt:publicRateObservedAt,commercialApproval:"unverified",accountEntitlement:"unverified",productionEnabled:false} as const;
export function estimatePoyoMagi(seconds:number){
 return estimateMagiListPrice(seconds);
}
export function preparePoyoMagi(input:MagiRequest,approvedMediaOrigin:string){
 // First/last frames have a provider-specific maximum of two.
 if(input.mode==="image"&&(input.assets.length<1||input.assets.length>2||input.assets.some(a=>a.kind!=="image")))throw Error("invalid_frame_count");
 buildMagiPayload("higgsfield",input.mode==="image"?{...input,mode:"reference"}:input,approvedMediaOrigin);
 const byKind=(k:"image"|"video"|"audio")=>input.assets.filter(a=>a.kind===k).map(a=>new URL(a.url).href);
 const images=byKind("image"),videos=byKind("video"),audio=byKind("audio");
 const fields={prompt:input.prompt.trim(),duration:input.duration,resolution:"1080p",generate_audio:input.audio,aspect_ratio:input.mode==="image"?"auto":input.ratio};
 return {provider:"poyo" as const,url:origin+"/api/generate/submit",body:{model:"magi-2",input:{...fields,...(input.mode==="image"?{image_urls:images}:input.mode==="reference"?{...(images.length?{reference_image_urls:images}:{}),...(videos.length?{reference_video_urls:videos}:{}),...(audio.length?{reference_audio_urls:audio}:{})}:{})}}};
}
export function poyoStatusUrl(id:string){return origin+"/api/generate/status/"+encodeURIComponent(taskId.parse(id))}
export function readPoyoCreated(raw:unknown){
 const d=z.object({code:z.literal(200),data:z.object({task_id:taskId,status:z.literal("not_started"),created_time:z.string().min(1).max(80)})}).parse(raw).data;
 return d.task_id;
}
function validatedPoyoStatus(raw:unknown,expectedId:string){
 const d=z.object({code:z.literal(200),data:z.object({task_id:taskId,status:z.enum(["not_started","running","finished","failed"]),credits_amount:z.number().finite().min(0).max(100000000).nullable().optional(),files:z.array(z.object({file_url:z.string().max(4096),file_type:z.string().max(40)})).max(20).optional()})}).parse(raw).data;
 if(d.task_id!==taskId.parse(expectedId))throw Error("provider_task_mismatch");
 return d;
}
export function readPoyoStatus(raw:unknown,expectedId:string){
 const d=validatedPoyoStatus(raw,expectedId);
 const terminal=d.status==="finished"||d.status==="failed";
 const videoCandidates=(d.files??[]).filter(f=>f.file_type==="video");
 for(const f of videoCandidates){const u=new URL(f.file_url);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash)throw Error("untrusted_result_url")}
 // Candidate URLs are never returned to the client or fetched here.
 return {state:terminal?"reconcile_required":"pending",providerState:d.status,reportedCredits:terminal?d.credits_amount??null:null,videoCandidateCount:videoCandidates.length,settlement:"not_verified"} as const;
}
export function requirePoyoCommercialActivation():never{throw Error("account_model_entitlement_commercial_approval_and_settlement_unverified")}

 // Worker-only candidate extraction. No authorization, download or settlement.
export function readPoyoVideoCandidate(raw:unknown,expectedId:string){
 const d=validatedPoyoStatus(raw,expectedId),s=readPoyoStatus(raw,expectedId);
 if(d.status!=="finished"||s.videoCandidateCount!==1)return null;
 return {url:d.files!.find(f=>f.file_type==="video")!.file_url,reportedCredits:s.reportedCredits,taskId:expectedId};
}
